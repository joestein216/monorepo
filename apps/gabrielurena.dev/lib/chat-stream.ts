import type { UIMessageChunk } from "ai";
import type { DiagnosticRecorder, TurnDiagnostic } from "./turn-diagnostics";
import { createAssistantProseFilter } from "./assistant-prose";

type PortfolioChunk = UIMessageChunk<unknown, { trace: TurnDiagnostic; answerAttempt: { attempt: number }; receiptPolicy: { maximum: number } }>;

export const recoveryMessage = "Gabriel’s portfolio assistant couldn’t complete this response. You can ask another question, or explore the complete document view for Gabriel’s career highlights, projects, and contact information.";
export const rateLimitMessage = "The portfolio assistant is at capacity across its available models.";
const partialMessage = "This response may be incomplete. You can ask another question, or explore the complete document view for Gabriel’s career highlights, projects, and contact information.";
export function hasSummary(steps: readonly { text?: string }[]) { return steps.some(step => Boolean(step.text?.trim())); }
export type PortfolioStreamDiagnostic = { reason: string; hasSummary: boolean; tools: string[]; completedTools: string[]; finishReason?: string };
export type DeliveredTurn = { summary: string; status: "answered" | "partial" | "unavailable" | "cancelled"; completedTools: string[]; receipts: unknown[]; suggestions: unknown[] };

// Prose completes a turn. Withhold tool parts until their result is valid so
// failed/incomplete supplementary output cannot poison this or later turns.
export function guardPortfolioStream(signal: AbortSignal, onFailure?: (diagnostic: PortfolioStreamDiagnostic) => void,
  options: { record?: DiagnosticRecorder; onComplete?: (result: DeliveredTurn) => void } = {}) {
  const calls = new Map<string, string>();
  const buffers = new Map<string, PortfolioChunk[]>();
  const completed = new Set<string>();
  const openText = new Set<string>();
  const text: string[] = [];
  let proseFilter = createAssistantProseFilter();
  let lastTextId: string | undefined;
  const receipts: unknown[] = [], suggestions: unknown[] = [];
  let fault: string | undefined, finished = false;
  const record = options.record ?? (() => {});
  function emitText(controller: TransformStreamDefaultController<PortfolioChunk>, id: string, delta: string) {
    if (!delta) return;
    text.push(delta);
    controller.enqueue({ type: "text-delta", id, delta });
  }
  function report(reason: string, finishReason?: string) {
    onFailure?.({ reason, hasSummary: Boolean(text.join("").trim()), tools: [...calls.values()], completedTools: [...completed].map(id => calls.get(id) ?? "unknown"), finishReason });
  }
  function finish(controller: TransformStreamDefaultController<PortfolioChunk>, finishReason?: string) {
    if (finished) return;
    finished = true;
    if (lastTextId) emitText(controller, lastTextId, proseFilter.flush());
    for (const id of openText) controller.enqueue({ type: "text-end", id });
    if (proseFilter.discarded !== undefined) record("summary.filtered", "Discarded simulated tool-call text", {
      classification: "simulated-tool-call-in-prose", rule: "native-tool-calls-only",
      action: "preserve-preceding-prose-discard-suffix-without-execution", discardedText: proseFilter.discarded,
    }, "notice");
    for (const [id] of buffers) record("tool.withheld", "Withheld unfinished supporting output", { toolCallId: id, toolName: calls.get(id), classification: "no-completed-output", rule: "only-completed-tools-reach-ui", action: "discard-tool-parts" }, "notice");
    buffers.clear();
    const hasText = Boolean(text.join("").trim());
    let status: DeliveredTurn["status"] = "answered";
    if (!signal.aborted && (!hasText || fault)) {
      const notice = hasText ? partialMessage : recoveryMessage;
      controller.enqueue({ type: "text-start", id: "operational-status" });
      controller.enqueue({ type: "text-delta", id: "operational-status", delta: notice });
      controller.enqueue({ type: "text-end", id: "operational-status" });
      text.push(`${hasText ? "\n\n" : ""}${notice}`);
      status = hasText ? "partial" : "unavailable";
      record("summary.status", "Explained the interruption in the summary", { classification: fault ?? "missing-summary", rule: "honest-operational-prose", action: hasText ? "preserve-prose-and-append-notice" : "deliver-operational-notice", output: notice }, "notice");
    } else if (signal.aborted) status = "cancelled";
    const result = { summary: text.join(""), status, completedTools: [...completed].map(id => calls.get(id) ?? "unknown"), receipts, suggestions };
    const receiptCalls = [...calls].filter(([, name]) => name === "showReceipts");
    const receiptFlow = receiptCalls.length === 0 ? "not-called" : receiptCalls.every(([id]) => !completed.has(id)) ? "invalid-or-unfinished" : receipts.length ? "completed-with-receipts" : "completed-empty";
    record("delivery.completed", "Completed response", { providerFinishReason: finishReason, receiptFlow, rule: "summary-required-supporting-tools-optional", output: result }, status === "answered" ? "complete" : "notice");
    options.onComplete?.(result);
    controller.enqueue({ type: "finish", finishReason: "stop" });
  }
  return new TransformStream<PortfolioChunk, PortfolioChunk>({
    transform(chunk, controller) {
      if (finished) return;
      if (chunk.type === "data-answerAttempt") {
        // Close SDK text parts before starting a replacement, but do not flush
        // discarded prose or retain any tool state from the superseded attempt.
        for (const id of openText) controller.enqueue({ type: "text-end", id });
        openText.clear(); calls.clear(); buffers.clear(); completed.clear();
        text.length = 0; receipts.length = 0; suggestions.length = 0;
        proseFilter = createAssistantProseFilter(); lastTextId = undefined; fault = undefined;
        controller.enqueue(chunk); return;
      }
      if (chunk.type.startsWith("tool-") && "toolCallId" in chunk) {
        const id = chunk.toolCallId;
        if ("toolName" in chunk && typeof chunk.toolName === "string") calls.set(id, chunk.toolName);
        if (["tool-input-error", "tool-output-error", "tool-output-denied"].includes(chunk.type)) {
          buffers.delete(id);
          record("tool.withheld", "Excluded invalid supporting output", { input: chunk, classification: chunk.type, rule: "invalid-tools-do-not-invalidate-prose", action: "withhold-tool-parts", toolName: calls.get(id) }, "notice"); return;
        }
        if (chunk.type === "tool-output-available" && !chunk.preliminary) {
          for (const buffered of buffers.get(id) ?? []) controller.enqueue(buffered);
          buffers.delete(id); completed.add(id);
          if (Array.isArray(chunk.output)) {
            if (calls.get(id) === "showReceipts") receipts.push(...chunk.output);
            if (calls.get(id) === "suggestFollowUps") suggestions.push(...chunk.output);
          }
          controller.enqueue(chunk); return;
        }
        buffers.set(id, [...(buffers.get(id) ?? []), chunk]); return;
      }
      if (chunk.type === "text-start") openText.add(chunk.id);
      if (chunk.type === "text-delta") {
        lastTextId = chunk.id;
        emitText(controller, chunk.id, proseFilter.push(chunk.delta));
        return;
      }
      if (chunk.type === "text-end") {
        emitText(controller, chunk.id, proseFilter.flush());
        openText.delete(chunk.id);
      }
      if (chunk.type === "error" || chunk.type === "abort") {
        fault = chunk.type === "error" ? "provider-error" : "provider-abort";
        report(fault); record("stream.interrupted", "Generation was interrupted", { classification: fault, action: "preserve-useful-output" }, "notice"); return;
      }
      if (chunk.type === "finish") {
        if (["error", "content-filter", "interrupted"].includes(chunk.finishReason ?? "") ||
          (chunk.finishReason === "length" && (openText.size > 0 || buffers.size === 0))) { fault = "generation-incomplete"; report(fault, chunk.finishReason); }
        finish(controller, chunk.finishReason); return;
      }
      controller.enqueue(chunk);
    },
    flush(controller) { if (!finished) { fault ??= "unexpected-stream-end"; report(fault); finish(controller); } },
  });
}
