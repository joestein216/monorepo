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
    <h3 data-slot="visually-hidden">Under the hood</h3>
    <div data-slot="processing-scroll" role="group" aria-label="Scrollable processing steps" tabIndex={0}>
      <ol data-slot="processing-steps" aria-label="Processing steps" reversed>
        {ordered.map((event, index) => <li key={event.id} data-slot="processing-step" data-step-state={event.state} data-latest={index === 0}>
          <details data-slot="processing-disclosure">
            <summary data-slot="processing-label"><time dateTime={event.at}>{(event.elapsedMs / 1000).toFixed(1)}s</time> · {event.label}</summary>
            <pre data-slot="processing-json"><code>{JSON.stringify(event, null, 2)}</code></pre>
          </details>
          {index === 0 && (streaming
            ? <span data-slot="processing-activity" aria-hidden="true"><span>...</span></span>
            : <button type="button" data-slot="copy-diagnostics" data-copy-status={copyStatus} aria-label={copyLabel} title={copyLabel} onClick={copy}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {copyStatus === "copied" ? <path d="m5 12 4 4L19 6" /> : copyStatus === "failed" ? <path d="m6 6 12 12M18 6 6 18" /> : <>
                  <rect x="8" y="8" width="12" height="12" rx="2" />
                  <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
                </>}
              </svg>
            </button>)}
        </li>)}
      </ol>
    </div>
    <p data-slot="visually-hidden" role="status" aria-live="polite">{streaming ? ordered[0].label : "Processing finished."}</p>
    <p data-slot="visually-hidden" role="status" aria-live="polite">{feedback}</p>
  </section>;
}
