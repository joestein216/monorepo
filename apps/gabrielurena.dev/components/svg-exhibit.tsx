"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { SvgExhibit as SvgExhibitValue } from "@/sanity.types";
import { renderSvgExhibit } from "@/lib/svg-exhibit-renderer";

export function SvgExhibit({ value }: { value: SvgExhibitValue }) {
  const target = useRef<HTMLSpanElement>(null);
  const id = useId();
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const failed = failedSource === value.svg;
  useEffect(() => {
    let disposed = false;
    target.current?.replaceChildren();
    void renderSvgExhibit(value.svg ?? "").then(svg => {
      if (!disposed) { target.current?.replaceChildren(svg); setFailedSource(null); }
    }).catch(() => { if (!disposed) setFailedSource(value.svg ?? ""); });
    return () => { disposed = true; };
  }, [value.svg]);
  return <figure data-slot="svg-exhibit" data-render-state={failed ? "failed" : undefined}>
    <span ref={target} data-slot="svg-exhibit-render" role="img" aria-label={value.title || "Illustration"} aria-describedby={value.accessibleDescription ? `${id}-description` : `${id}-caption`} />
    {value.accessibleDescription && <p id={`${id}-description`} data-slot="visually-hidden">{value.accessibleDescription}</p>}
    <figcaption id={`${id}-caption`} data-slot="svg-exhibit-caption">{value.caption}</figcaption>
    {failed && <p data-slot="svg-exhibit-status" role="status">The illustration could not be drawn. Its description and source remain available.</p>}
    <details data-slot="svg-exhibit-source"><summary>Exhibit source</summary><pre data-slot="code-block"><code>{value.svg}</code></pre></details>
  </figure>;
}
