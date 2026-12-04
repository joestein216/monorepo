"use client";

import { useState } from "react";

export function SectionLink({ anchorId, heading }: { anchorId: string; heading: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  async function copyLink() {
    try {
      const url = new URL(window.location.pathname, window.location.origin);
      url.hash = anchorId;
      await navigator.clipboard.writeText(url.href);
      setStatus("copied");
    } catch { setStatus("failed"); }
  }
  return <span data-slot="section-link-control">
    <button type="button" data-slot="section-copy-link" data-copy-state={status}
      aria-label={`Copy link to ${heading}`} onClick={() => void copyLink()}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" data-slot="section-link-icon">
        <path d={status === "copied" ? "m5 12 4 4L19 6" : "m10 13 4-4m-6 6-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m2 3 1-1a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0"} />
      </svg>
    </button>
    <span role="status" aria-live="polite" data-slot="visually-hidden">{status === "copied" ? "Section link copied." : status === "failed" ? "Could not copy the section link. Use the section link instead." : ""}</span>
    {status === "failed" && <a href={`#${anchorId}`} data-slot="section-link-fallback">Section link</a>}
  </span>;
}
