// Deliberately browser-visible application facts, not hidden model reasoning.
// Never pass requests, headers, credentials, stacks, or raw provider objects here.
export type TurnDiagnostic = {
  id: string; sequence: number; event: string; label: string;
  state: "running" | "complete" | "notice";
  at: string; elapsedMs: number; details: unknown;
};
export type DiagnosticRecorder = (event: string, label: string, details: unknown, state?: TurnDiagnostic["state"]) => void;

export function diagnosticError(error: unknown): unknown {
  const item = error && typeof error === "object" ? error as Record<string, unknown> : {};
  const redact = (value: string) => value.replace(/(Bearer\s+|[?&](?:key|api_key)=)[^\s&"']+/gi, "$1[redacted]")
    .replace(/AIza[\w-]+|sb_secret_[\w-]+/g, "[redacted]");
  return {
    name: typeof item.name === "string" ? item.name : "UnknownError",
    message: redact(typeof item.message === "string" ? item.message : String(error)),
    statusCode: typeof item.statusCode === "number" ? item.statusCode : undefined,
    // Validation causes explain rejected fields, without serializing SDK requests.
    cause: item.cause && item.cause !== error ? validationCause(item.cause) : undefined,
  };
  function validationCause(cause: unknown) {
    if (!cause || typeof cause !== "object") return undefined;
    const value = cause as Record<string, unknown>;
    return { name: value.name, message: typeof value.message === "string" ? redact(value.message) : undefined,
      issues: Array.isArray(value.issues) ? value.issues : undefined };
  }
}

export function createTurnDiagnostics(emit: (event: TurnDiagnostic) => void, turnId = crypto.randomUUID()) {
  const start = Date.now();
  let sequence = 0;
  const record: DiagnosticRecorder = (event, label, details, state = "complete") => {
    const index = sequence++;
    // Snapshot now: later object mutations cannot rewrite the observed decision.
    const snapshot = JSON.parse(JSON.stringify(details, (_key, value) => value instanceof Error ? diagnosticError(value) : typeof value === "bigint" ? String(value) : value) ?? "null");
    emit({ id: `${turnId}:${index}`, sequence: index, event, label, state,
      at: new Date().toISOString(), elapsedMs: Date.now() - start, details: snapshot });
  };
  return { id: turnId, record };
}
