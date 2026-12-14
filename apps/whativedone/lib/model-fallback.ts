import { wrapLanguageModel } from "ai";
import { diagnosticError, type DiagnosticRecorder } from "./turn-diagnostics";

type Model = ReturnType<typeof wrapLanguageModel>;
type StreamPart = Awaited<ReturnType<Model["doStream"]>>["stream"] extends ReadableStream<infer Part> ? Part : never;
type Candidate = { id: string; model: Model };

export function portfolioModelIds(primary = "gemini-3.5-flash-lite") {
  return [...new Set([primary, "gemini-3.1-flash-lite", "gemini-3.8-flash", "gemini-3.6-flash"])];
}

function matchesError(error: unknown, matches: (item: Record<string, unknown>) => boolean): boolean {
  const seen = new Set<unknown>();
  function inspect(value: unknown): boolean {
    if (!value || typeof value !== "object" || seen.has(value)) return false;
    seen.add(value);
    const item = value as Record<string, unknown>;
    if (matches(item)) return true;
    if (typeof item.responseBody === "string") {
      try { if (inspect(JSON.parse(item.responseBody))) return true; } catch { /* Not every provider response is JSON. */ }
    }
    return inspect(item.error) || inspect(item.cause) || inspect(item.lastError) ||
      (Array.isArray(item.errors) && item.errors.some(inspect));
  }
  return inspect(error);
}

export function isRateLimitError(error: unknown): boolean {
  return matchesError(error, item => item.statusCode === 429 || item.status === 429 || item.code === 429 ||
    item.status === "RESOURCE_EXHAUSTED" || item.code === "RESOURCE_EXHAUSTED" ||
    (typeof item.message === "string" && /RESOURCE_EXHAUSTED|rate[\s_-]*limit|too many requests|\bquota\b/i.test(item.message)));
}

export function isServiceUnavailableError(error: unknown): boolean {
  return matchesError(error, item => item.statusCode === 503 || item.status === 503 || item.code === 503 ||
    item.status === "UNAVAILABLE" || item.code === "UNAVAILABLE" ||
    (typeof item.message === "string" && /\bservice[\s_-]+unavailable\b|^UNAVAILABLE\b/i.test(item.message)));
}

export function isRetiredModelError(error: unknown): boolean {
  return matchesError(error, item => (item.statusCode === 404 || item.code === 404) && typeof item.message === "string" &&
    /model.+(?:no longer available|retired|not found|not supported)/i.test(item.message));
}

export class ModelsUnavailableError extends Error {
  constructor() {
    super("All configured portfolio models are rate limited or temporarily unavailable.");
    this.name = "ModelsUnavailableError";
  }
}

export function classifyModelFailure(error: unknown, aborted = false) {
  if (aborted || matchesError(error, item => item.name === "AbortError" || item.name === "TimeoutError")) return { kind: "cancelled", retry: "none" } as const;
  if (error instanceof ModelsUnavailableError) return { kind: "exhausted", retry: "none" } as const;
  if (isRetiredModelError(error)) return { kind: "model-unavailable", retry: "next-model" } as const;
  if (matchesError(error, item => [item.statusCode, item.status, item.code].some(code => typeof code === "number" && code >= 400 && code < 500 && code !== 408 && code !== 429) ||
    [item.status, item.code].some(code => ["INVALID_ARGUMENT", "UNAUTHENTICATED", "PERMISSION_DENIED", "NOT_FOUND"].includes(String(code))))) return { kind: "permanent", retry: "none" } as const;
  if (isRateLimitError(error)) return { kind: "rate-limit", retry: "next-model" } as const;
  if (isServiceUnavailableError(error)) return { kind: "service-unavailable", retry: "next-model" } as const;
  if (matchesError(error, item => [408, 500, 502, 504].includes(Number(item.statusCode ?? item.status ?? item.code)) ||
    ["ECONNRESET", "ETIMEDOUT", "EPIPE", "UND_ERR_SOCKET", "UND_ERR_CONNECT_TIMEOUT"].includes(String(item.code)))) return { kind: "transient", retry: "same-model" } as const;
  return { kind: "unknown", retry: "none" } as const;
}

// A provider stream cannot switch models mid-attempt. The orchestrator may
// explicitly release affinity when it discards an unconfirmed answer; a
// confirmed answer and its optional enrichment retain the selected model.
export function portfolioFallbackModel(candidates: Candidate[], record: DiagnosticRecorder = () => {}) {
  if (!candidates.length) throw new Error("At least one portfolio model is required.");
  let selected = 0;
  let committed = false;
  let exhausted = false;
  const model = wrapLanguageModel({
    model: candidates[0].model,
    middleware: {
      wrapStream: async ({ params }) => {
        for (; selected < candidates.length; selected++) {
          params.abortSignal?.throwIfAborted();
          const candidate = candidates[selected];
          const started = Date.now();
          record("model.attempt", `Trying ${candidate.id}`, { model: candidate.id, attemptIndex: selected, maxRetries: 0 }, "running");
          let reader: ReadableStreamDefaultReader<StreamPart> | undefined;
          try {
            const result = await candidate.model.doStream(params);
            reader = result.stream.getReader();
            const prefix: StreamPart[] = [];
            const returned: unknown[] = [];
            let recorded = false;
            function capture(part: StreamPart) {
              // Explicit fields only: no provider metadata, reasoning, headers,
              // request bodies, or credential-bearing SDK objects.
              if (part.type === "text-delta") returned.push({ type: part.type, id: part.id, delta: part.delta });
              if (part.type === "tool-call") returned.push({ type: part.type, toolCallId: part.toolCallId, toolName: part.toolName, input: part.input });
              if (part.type === "error") returned.push({ type: part.type, error: diagnosticError(part.error) });
              if (part.type === "finish") returned.push({ type: part.type, finishReason: part.finishReason, usage: part.usage });
            }
            function complete(reason: string) {
              if (recorded) return; recorded = true;
              record("model.returned", "Inspected the provider response", { model: candidate.id, elapsedMs: Date.now() - started,
                reason, output: returned, note: "Text and original tool-call JSON before application validation. Hidden reasoning and transport metadata excluded." });
            }
            while (true) {
              const chunk = await reader.read();
              if (chunk.done) break;
              if (chunk.value.type === "error") throw chunk.value.error;
              capture(chunk.value);
              prefix.push(chunk.value);
              if (chunk.value.type !== "stream-start" && chunk.value.type !== "response-metadata") break;
            }
            committed = true;
            record("model.selected", `Receiving output from ${candidate.id}`, { model: candidate.id, elapsedMs: Date.now() - started, action: "commit-stream-no-later-model-switch" });
            const source = reader;
            return { ...result, stream: new ReadableStream({
              start(controller) { for (const chunk of prefix) controller.enqueue(chunk); },
              async pull(controller) {
                try {
                  const chunk = await source.read();
                  if (chunk.done) { complete("provider-stream-ended"); source.releaseLock(); controller.close(); }
                  else { capture(chunk.value); controller.enqueue(chunk.value); }
                } catch (error) {
                  record("model.stream-error", "Provider stream stopped unexpectedly", { model: candidate.id, error: diagnosticError(error), action: "preserve-partial-output-no-model-switch" }, "notice");
                  complete("stream-read-error"); source.releaseLock(); controller.error(error);
                }
              },
              async cancel(reason) { complete("stream-cancelled"); await source.cancel(reason); source.releaseLock(); },
            }) };
          } catch (error) {
            const rateLimited = isRateLimitError(error);
            const serviceUnavailable = isServiceUnavailableError(error);
            const failure = classifyModelFailure(error, params.abortSignal?.aborted);
            const reason = failure.retry === "next-model" ? failure.kind : undefined;
            const stopped = params.abortSignal?.aborted || committed || !reason;
            record("model.failure", "Classified a model failure", { model: candidate.id, error: diagnosticError(error), classification: { ...failure, rateLimited, serviceUnavailable, outputCommitted: committed, aborted: params.abortSignal?.aborted ?? false }, rule: "fallback-only-on-quota-or-unavailability-before-output", action: stopped ? failure.retry === "none" ? "stop-model-attempts" : "defer-recovery-to-answer-orchestrator" : selected === candidates.length - 1 ? "all-models-exhausted" : "try-next-model" }, "notice");
            await reader?.cancel().catch(() => {});
            reader?.releaseLock();
            if (params.abortSignal?.aborted || committed || !reason) throw error;
            record("model.fallback", candidates[selected + 1] ? rateLimited ? "Switched model after rate limiting" : "Switched model after service unavailability" : "All available models were rate limited or unavailable", { previousModel: candidate.id, nextModel: candidates[selected + 1]?.id ?? null, rule: "availability-fallback-before-output", reason }, "notice");
            console.warn("[Portfolio Model Fallback]:", { model: candidate.id, nextModel: candidates[selected + 1]?.id ?? null, reason });
            if (selected === candidates.length - 1) { exhausted = true; throw new ModelsUnavailableError(); }
          }
        }
        exhausted = true;
        throw new ModelsUnavailableError();
      },
    },
  });
  return { model, getModelId: () => candidates[selected]?.id,
    // Only a discarded answer releases model affinity. Its failure classification
    // determines whether the fresh attempt keeps this model or advances the chain.
    restart: (mode: "same-model" | "next-model" = "same-model") => {
      if (exhausted || selected >= candidates.length) return false;
      if (mode === "next-model") {
        const previousModel = candidates[selected].id;
        if (selected + 1 >= candidates.length) { exhausted = true; return false; }
        selected++;
        record("model.retry-selection", "Selected the next model for a fresh answer", { previousModel, nextModel: candidates[selected].id, action: "discarded-answer-retry-next-model" }, "notice");
      }
      committed = false;
      return true;
    },
  };
}
