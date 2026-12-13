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
      {status === "copied" ? "Copied" : "Copy section link"}
    </button>
    <span role="status" aria-live="polite" data-slot="visually-hidden">{status === "copied" ? "Section link copied." : status === "failed" ? "Could not copy the section link. Use the section link instead." : ""}</span>
    {status === "failed" && <a href={`#${anchorId}`} data-slot="section-link-fallback">Section link</a>}
  </span>;
}
