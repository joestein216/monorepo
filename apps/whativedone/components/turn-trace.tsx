"use client";

import { useState } from "react";
import type { TurnDiagnostic } from "@/lib/turn-diagnostics";

export function TurnTrace({ events, delivered, streaming }: { events: TurnDiagnostic[]; delivered: unknown; streaming: boolean }) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  if (!events.length) return null;
  const ordered = [...events].sort((a, b) => b.sequence - a.sequence);
  const feedback = copyStatus === "copied" ? "Diagnostics copied." : copyStatus === "failed" ? "Couldn't copy diagnostics." : "";
  const copyLabel = feedback ? `${feedback} Copy again` : "Copy turn diagnostics";
  async function copy() {
    try {
      const bundle = JSON.stringify({ formatVersion: 1, events, rendered: delivered,
        note: "Application execution trace, not hidden model reasoning. This conversation is held in browser memory only." }, null, 2);
      await navigator.clipboard.writeText(bundle);
      setCopyStatus("copied");
    } catch { setCopyStatus("failed"); }
  }
  return <section data-slot="processing-trail" aria-label="Under the hood">
    <details data-slot="turn-diagnostics">
    <summary>Under the hood</summary>
    <ol data-slot="processing-steps" aria-label="Processing steps" tabIndex={0} reversed>
      {ordered.map((event, index) => <li key={event.id} data-slot="processing-step" data-step-state={event.state} data-latest={index === 0}>
        <details data-slot="processing-disclosure">
          <summary data-slot="processing-label"><time dateTime={event.at}>{(event.elapsedMs / 1000).toFixed(1)}s</time> · {event.label}</summary>
          <pre data-slot="processing-json"><code>{JSON.stringify(event, null, 2)}</code></pre>
        </details>
        {index === 0 && (streaming
          ? <span data-slot="processing-activity" aria-hidden="true"><span>...</span></span>
          : <button type="button" data-slot="copy-diagnostics" data-copy-status={copyStatus} aria-label={copyLabel} title={copyLabel} onClick={copy}>
            {copyStatus === "copied" ? "Copied" : copyStatus === "failed" ? "Copy again" : "Copy diagnostics"}
          </button>)}
      </li>)}
    </ol>
    </details>
    <p data-slot="visually-hidden" role="status" aria-live="polite">{streaming ? ordered[0].label : "Processing finished."}</p>
    <p data-slot="visually-hidden" role="status" aria-live="polite">{feedback}</p>
  </section>;
}
