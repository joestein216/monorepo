"use client";

import { useRef, useState } from "react";

function ArticleAction({ action, title }: { action: "copy" | "share"; title: string }) {
  const [result, setResult] = useState<"copied" | "shared" | null>(null);
  const [failed, setFailed] = useState(false);
  const pending = useRef(false);

  async function activate() {
    if (pending.current || result) return;
    pending.current = true;
    setFailed(false);
    const url = new URL("/colophon", window.location.origin).href;
    try {
      if (action === "share" && typeof navigator.share === "function") {
        try {
          await navigator.share({ title, url });
          setResult("shared");
          return;
        } catch (error) {
          // Cancellation is intentional: do not copy or change the visible UI.
          if (error instanceof Error && error.name === "AbortError") return;
        }
      }
      await navigator.clipboard.writeText(url);
      setResult("copied");
    } catch {
      setFailed(true);
    } finally {
      pending.current = false;
    }
  }

  return <span data-slot="article-action">
    <span aria-hidden="true"> · </span>
    <button type="button" data-slot="article-action-button" disabled={result !== null} onClick={() => void activate()}>
      {result ? <><span aria-hidden="true">✓ </span>{result === "shared" ? "Article Shared" : "Link Copied"}</> : action === "share" ? "Share Article" : "Copy Article Link"}
    </button>
    <span role="status" aria-live="polite" data-slot="visually-hidden">{result === "shared" ? "Article shared." : result === "copied" ? "Article link copied." : failed ? "Could not copy the article link. Use the article link instead." : ""}</span>
    {failed && <> <a href="/colophon" data-slot="article-action-fallback">Article link</a></>}
  </span>;
}

export function ArticleActions({ title }: { title: string }) {
  return <><ArticleAction action="copy" title={title} /><ArticleAction action="share" title={title} /></>;
}
