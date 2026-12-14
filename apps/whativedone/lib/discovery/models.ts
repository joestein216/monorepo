import { portfolioModelIds, classifyModelFailure, isRetiredModelError } from "../model-fallback";
import type { Report } from "./types";

export const discoveryModel = () => process.env.DISCOVERY_MODEL || process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
export async function withDiscoveryModel<T>(
  task: (model: string) => Promise<T>, report: Report, signal: AbortSignal, stage: string,
) {
  const candidates = portfolioModelIds(discoveryModel());
  for (const [index, model] of candidates.entries()) {
    signal.throwIfAborted();
    report(`${stage}.model`, `Using ${model}.`, { model, attempt: index + 1 });
    try { return await task(model); }
    catch (error) {
      const failure = classifyModelFailure(error, signal.aborted);
      const retry = failure.retry === "next-model" || isRetiredModelError(error);
      if (!retry || index === candidates.length - 1) throw error;
      report(`${stage}.fallback`, "Trying another model after a provider availability or quota failure.", { previousModel: model, nextModel: candidates[index + 1], reason: failure.kind });
    }
  }
  throw new Error("No discovery models configured.");
}
