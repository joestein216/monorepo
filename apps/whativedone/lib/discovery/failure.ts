// Public operational categories only. Never serialize provider request/response
// objects, headers, raw messages, or credentials into discovery diagnostics.
export function discoveryFailure(error: unknown, aborted = false) {
  const seen = new Set<unknown>();
  const items: Record<string, unknown>[] = [];
  function visit(value: unknown) {
    if (!value || typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    const item = value as Record<string, unknown>;
    items.push(item);
    visit(item.cause);
    visit(item.lastError);
  }
  visit(error);
  const status = items.map(item => item.statusCode).find((value): value is number => typeof value === "number");
  const names = items.map(item => String(item.name ?? ""));
  if (aborted || names.some(name => /Abort|Timeout/.test(name))) return { reason: "timeout-or-cancelled", status, action: "Try again or increase the discovery deadline." };
  if (status === 429) return { reason: "provider-quota", status, action: "Check Google AI billing and the selected model's request, token, and grounding quotas." };
  if (status === 401 || status === 403) return { reason: "provider-access", status, action: "Check the application's API key permissions and model access." };
  if (status === 404) return { reason: "model-unavailable", status, action: "Choose an available DISCOVERY_MODEL or GEMINI_MODEL in the application's environment." };
  if (status === 400 || names.some(name => name.includes("Unsupported"))) return { reason: "unsupported-configuration", status, action: "Check the model's support for the requested tools and output format." };
  if (names.some(name => /NoObject|TypeValidation|JSONParse/.test(name))) return { reason: "invalid-structured-output", status, fields: items.flatMap(item => Array.isArray(item.issues) ? item.issues.map(issue => ({ path: issue.path, code: issue.code })) : []).slice(0, 20), action: "The model did not produce a complete portfolio. Try discovery again." };
  return { reason: "provider-unavailable", status, action: "The provider could not complete this step. Try again." };
}
