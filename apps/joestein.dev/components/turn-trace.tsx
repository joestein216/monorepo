"use client";

import { useState } from "react";
import type { TurnDiagnostic } from "@/lib/turn-diagnostics";

export function TurnTrace({ events, delivered, streaming }: { events: TurnDiagnostic[]; delivered: unknown; streaming: boolean }) {
  const [copyStatus, setCopyStatus] = useState("");
  if (!events.length) return null;
  const bundle = JSON.stringify({ formatVersion: 1, events, rendered: delivered,
    note: "Application execution trace, not hidden model reasoning. This conversation is held in browser memory only." }, null, 2);
  async function copy() {
    try { await navigator.clipboard.writeText(bundle); setCopyStatus("Diagnostics copied."); }
    catch { setCopyStatus("Copy unavailable. Open Full turn diagnostics to copy the text manually."); }
  }
  return <section data-slot="processing-trail" aria-label="Under the hood">
    <h3 data-slot="visually-hidden">Under the hood</h3>
    <ol data-slot="processing-steps">
      {events.map(event => <li key={event.id} data-slot="processing-step" data-step-state={event.state}>
        <details data-slot="processing-disclosure">
          <summary data-slot="processing-label"><time dateTime={event.at}>{(event.elapsedMs / 1000).toFixed(1)}s</time> · {event.label}</summary>
          <pre data-slot="processing-json"><code>{JSON.stringify(event, null, 2)}</code></pre>
        </details>
      </li>)}
    </ol>
    <p data-slot="visually-hidden" role="status" aria-live="polite">{streaming ? events.at(-1)?.label : "Processing finished."}</p>
    <footer data-slot="processing-actions">
      <button type="button" data-slot="copy-diagnostics" onClick={copy}>Copy turn diagnostics</button>
      <span role="status" aria-live="polite">{copyStatus}</span>
    </footer>
    <details data-slot="processing-export"><summary>Full turn diagnostics</summary><pre data-slot="processing-json"><code>{bundle}</code></pre></details>
  </section>;
}
