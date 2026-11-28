// Diagnostic parts and hydrated cards remain in browser memory, never in the
// next request/model history. The server independently applies the same boundary.
export function textOnlyHistory<T extends { id: string; role: string; parts: readonly { type: string }[] }>(messages: readonly T[]) {
  return messages.map(message => ({ id: message.id, role: message.role,
    parts: message.parts.flatMap(part => part.type === "text" && "text" in part && typeof part.text === "string"
      ? [{ type: "text" as const, text: part.text }] : []),
  })).filter(message => message.parts.length > 0);
}
