// A narrow boundary for the observed simulated-call format, not a code parser
// or injection detector. Never interpret discarded text as executable tool input.
const simulatedCallMarker = "<function=";

export function assistantProse(text: string) {
  const start = text.toLowerCase().indexOf(simulatedCallMarker);
  return start < 0 ? text : text.slice(0, start);
}

export function createAssistantProseFilter() {
  let pending = "";
  let discarded: string | undefined;
  return {
    push(delta: string) {
      if (discarded !== undefined) { discarded += delta; return ""; }
      pending += delta;
      const start = pending.toLowerCase().indexOf(simulatedCallMarker);
      if (start >= 0) {
        const prose = pending.slice(0, start);
        discarded = pending.slice(start);
        pending = "";
        return prose;
      }
      // Hold only a possible marker prefix so no partial tag flashes onscreen
      // when the provider splits the marker across arbitrary text deltas.
      let held = Math.min(pending.length, simulatedCallMarker.length - 1);
      while (held > 0 && !simulatedCallMarker.startsWith(pending.slice(-held).toLowerCase())) held--;
      const prose = pending.slice(0, pending.length - held);
      pending = pending.slice(pending.length - held);
      return prose;
    },
    flush() { const prose = pending; pending = ""; return prose; },
    get discarded() { return discarded; },
  };
}
