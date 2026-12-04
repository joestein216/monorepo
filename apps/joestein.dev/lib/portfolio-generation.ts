import { InvalidToolInputError, asSchema, createUIMessageStream, isStepCount, streamText, type ModelMessage } from "ai";
import type { createPortfolioTools, PortfolioMessage } from "./portfolio-tools";
import { assistantProse } from "./assistant-prose";
import { diagnosticError, type DiagnosticRecorder } from "./turn-diagnostics";

type Tools = ReturnType<typeof createPortfolioTools>;
type Options = Omit<Parameters<typeof streamText<Tools>>[0], "prompt" | "messages" | "stopWhen" | "prepareStep"> & { messages: ModelMessage[] };
type Purpose = "answer" | "answer-retry" | "receipt-enrichment";

export function streamPortfolioTurn(options: Options, { onError, getModelId, restartModel, record = () => {}, sendStart = true }: {
  onError: (error: unknown) => string; getModelId?: () => string | undefined;
  restartModel?: () => boolean; record?: DiagnosticRecorder; sendStart?: boolean;
}) {
  return createUIMessageStream<PortfolioMessage>({ onError, execute: async ({ writer }) => {
    let attempt = 1;
    const discard = () => writer.write({ type: "data-answerAttempt", data: { attempt: ++attempt } });
    if (sendStart) writer.write({ type: "start" });
    try {
      const toolSchemas = await Promise.all(Object.entries(options.tools ?? {}).map(async ([name, definition]) => ({
        name, description: definition.description, inputSchema: await asSchema<unknown>(definition.inputSchema).jsonSchema,
      })));
      async function run(purpose: Purpose, messages: ModelMessage[], includeSuggestions = true) {
        const enriching = purpose === "receipt-enrichment";
        const activeTools: (keyof Tools)[] | undefined = enriching
          ? ["showReceipts", ...(includeSuggestions ? ["suggestFollowUps" as const] : [])] : undefined;
        record("generation.request", enriching ? "Seeking supporting receipts" : purpose === "answer-retry" ? "Retrying the answer" : "Asked Gemini to answer", {
          purpose, attempt, model: getModelId?.(), input: { system: options.system, messages, tools: toolSchemas.filter(tool => !activeTools || activeTools.some(name => name === tool.name)) },
          settings: { maxOutputTokens: options.maxOutputTokens, maxRetries: options.maxRetries, providerOptions: options.providerOptions, toolChoice: "auto", activeTools },
        }, "running");
        type Chunk = Parameters<typeof writer.write>[0];
        const pendingTools: Chunk[] = [];
        const calls = new Map<string, string>();
        const openText = new Set<string>();
        let rawProse = "", summaryComplete = false, interrupted = false, receipts = false, suggestions = false, sectionRequested = false;
        let finishReason: string | undefined;
        function confirmSummary() {
          if (summaryComplete || !assistantProse(rawProse).trim() || openText.size > 0) return;
          summaryComplete = true;
          record("summary.confirmed", "Confirmed the summary", { purpose, attempt, rule: "nonempty-prose-closed-before-native-tool-or-clean-finish", action: "commit-answer-and-model" });
          for (const chunk of pendingTools.splice(0)) writer.write(chunk);
        }
        try {
          const result = streamText({ ...options, messages, stopWhen: isStepCount(1),
            ...(activeTools ? { activeTools, toolChoice: "auto" as const } : {}),
            onStepEnd: async step => {
              record("generation.output", "Received Gemini’s output", {
                purpose, attempt, model: getModelId?.(), text: step.text,
                toolCalls: step.toolCalls.map(call => ({ toolCallId: call.toolCallId, toolName: call.toolName, input: call.input, invalid: call.invalid, error: call.invalid ? diagnosticError(call.error) : undefined })),
                toolResults: step.toolResults.map(result => ({ toolCallId: result.toolCallId, toolName: result.toolName, output: result.output })),
                finishReason: step.finishReason, usage: step.usage,
                response: { id: step.response.id, modelId: step.response.modelId },
              });
              await options.onStepEnd?.(step);
            },
          });
          for await (const chunk of result.toUIMessageStream<PortfolioMessage>({ sendReasoning: false, sendStart: false, sendFinish: false, onError: error => {
            const invalidTool = InvalidToolInputError.isInstance(error);
            record(invalidTool ? "tool.validation-error" : "generation.error", invalidTool ? "Checked invalid tool arguments" : "Received a generation error", {
              purpose, attempt, classification: invalidTool ? "tool-input-validation" : "generation-failure", error: diagnosticError(error),
              action: invalidTool ? "withhold-invalid-tool" : "evaluate-summary-completion",
            }, "notice"); return onError(error);
          } })) {
            if (chunk.type === "error" || chunk.type === "abort") { interrupted = true; continue; }
            if (chunk.type === "text-start" || chunk.type === "text-delta" || chunk.type === "text-end") {
              // The accepted summary is immutable. Enrichment produces tools only.
              if (enriching || summaryComplete) continue;
              if (chunk.type === "text-start") openText.add(chunk.id);
              if (chunk.type === "text-delta") rawProse += chunk.delta;
              if (chunk.type === "text-end") openText.delete(chunk.id);
              writer.write(chunk);
              continue;
            }
            if (chunk.type.startsWith("tool-") && "toolCallId" in chunk) {
              if ("toolName" in chunk && typeof chunk.toolName === "string") {
                calls.set(chunk.toolCallId, chunk.toolName);
                if (chunk.toolName === "showDownloads" || chunk.toolName === "showOverview") sectionRequested = true;
              }
              // A native tool invocation after a closed text block is a positive
              // phase boundary; an error/abort or synthetic text closure alone is not.
              if (!enriching && !interrupted && (chunk.type === "tool-input-start" || chunk.type === "tool-input-available")) confirmSummary();
              if (chunk.type === "tool-output-available" && !chunk.preliminary && Array.isArray(chunk.output) && chunk.output.length > 0) {
                if (calls.get(chunk.toolCallId) === "showReceipts") receipts = true;
                if (calls.get(chunk.toolCallId) === "suggestFollowUps") suggestions = true;
              }
              if (enriching || summaryComplete) writer.write(chunk);
              else pendingTools.push(chunk);
              continue;
            }
            if (chunk.type !== "start" && chunk.type !== "finish") writer.write(chunk);
          }
          if (!interrupted) finishReason = await result.finishReason;
          if (!enriching && !interrupted && (finishReason === "stop" || finishReason === "tool-calls")) confirmSummary();
        } catch (error) {
          interrupted = true;
          record("generation.error", "Generation could not complete", { purpose, attempt, error: diagnosticError(error), action: "evaluate-summary-completion" }, "notice");
        }
        const summary = assistantProse(rawProse).trim();
        return { summaryComplete, summary, interrupted, finishReason, receipts, suggestions, sectionRequested };
      }

      let answer = await run("answer", options.messages);
      if (!answer.summaryComplete) {
        const retry = !options.abortSignal?.aborted && (restartModel?.() ?? false);
        record("generation.decision", retry ? "Retrying without the incomplete answer" : "No complete summary available", {
          classification: { ...answer, summaryPresent: Boolean(answer.summary) },
          rule: "one-fresh-answer-retry-if-summary-not-confirmed",
          action: retry ? "discard-attempt-and-retry-answer" : "discard-incomplete-answer",
        }, "notice");
        discard();
        if (retry) {
          answer = await run("answer-retry", options.messages);
          if (!answer.summaryComplete) discard();
        }
      }
      if (!answer.summaryComplete) {
        writer.write({ type: "finish", finishReason: "error" });
        return;
      }

      const enrich = !answer.receipts && !answer.sectionRequested && !options.abortSignal?.aborted;
      record("generation.decision", enrich ? "Seeking optional supporting receipts" : "No additional receipt call needed", {
        classification: { summaryComplete: true, receiptsPresent: answer.receipts, suggestionsPresent: answer.suggestions, sectionRequested: answer.sectionRequested },
        rule: "one-contextual-receipt-enrichment-after-confirmed-summary",
        action: enrich ? "request-receipt-enrichment-on-same-model" : "deliver-confirmed-answer",
      });
      if (enrich) {
        await run("receipt-enrichment", [...options.messages, { role: "assistant", content: answer.summary }, { role: "user", content:
          "The preceding answer is complete and must not be rewritten. If genuinely relevant documented evidence supports that answer, call showReceipts once; otherwise omit receipts. Do not write prose. " +
          (answer.suggestions ? "Existing exploration questions are sufficient; do not repeat them." : "You may also suggest contextual exploration questions in the same generation step.") }], !answer.suggestions);
      }
      // Supplementary failure does not invalidate a confirmed answer.
      writer.write({ type: "finish", finishReason: "stop" });
    } catch (error) {
      record("generation.error", "Generation could not complete", { error: diagnosticError(error), action: "deliver-honest-summary-status" }, "notice");
      discard();
      writer.write({ type: "finish", finishReason: "error" });
    }
  } });
}
