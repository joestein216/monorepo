// Diagnostic parts and hydrated cards remain in browser memory, never in the
// next request/model history. The server independently applies the same boundary.
import { assistantProse } from "./assistant-prose";

// SDK messages are append-only while streaming. An explicit answer boundary
// supersedes earlier response content, not the turn's diagnostics or policy.
export function activeAttemptParts<T extends { type: string }>(parts: readonly T[]): T[] {
  const boundary = parts.findLastIndex(part => part.type === "data-answerAttempt");
  return parts.filter((part, index) => index >= boundary || part.type === "data-trace" || part.type === "data-receiptPolicy");
}

export function textOnlyHistory<T extends { id: string; role: string; parts: readonly { type: string }[] }>(messages: readonly T[]) {
  return messages.map(message => {
    const parts = activeAttemptParts(message.parts).flatMap(part => part.type === "text" && "text" in part && typeof part.text === "string"
      ? [{ type: "text" as const, text: part.text }] : []);
    // Also clean older turns already in browser memory. Visitor text stays intact.
    const prose = message.role === "assistant" ? assistantProse(parts.map(part => part.text).join("")) : undefined;
    return { id: message.id, role: message.role,
      parts: prose === undefined ? parts : prose.trim() ? [{ type: "text" as const, text: prose }] : [],
    };
  }).filter(message => message.parts.length > 0);
}
