let engine: Promise<typeof import("mermaid")["default"]> | undefined;

function getEngine() {
  return engine ??= import("mermaid").then(({ default: mermaid }) => {
    mermaid.initialize({
      startOnLoad: false, securityLevel: "strict", htmlLabels: false,
      fontFamily: "var(--font-sans), sans-serif",
      themeVariables: { fontSize: "var(--font-size-small)" },
      suppressErrorRendering: true, maxTextSize: 20_000, maxEdges: 200,
      secure: ["secure", "securityLevel", "startOnLoad", "htmlLabels", "maxTextSize", "maxEdges", "suppressErrorRendering"],
    });
    return mermaid;
  });
}

export async function renderPortfolioDiagram(id: string, code: string): Promise<SVGSVGElement> {
  // Editorial diagrams cannot override the security or presentation contract.
  if (/%%\s*\{|^\s*---/m.test(code)) throw new Error("Diagram configuration directives are not supported.");
  const [mermaid, { default: purify }] = await Promise.all([getEngine(), import("dompurify")]);
  const { svg } = await mermaid.render(id, code);
  const fragment = purify.sanitize(svg, {
    USE_PROFILES: { svg: true, svgFilters: true }, RETURN_DOM_FRAGMENT: true,
    FORBID_TAGS: ["style", "script", "foreignObject", "image", "a", "use"], FORBID_ATTR: ["style"],
  });
  const result = fragment.querySelector("svg");
  if (!result) throw new Error("The diagram could not be rendered.");
  // Intrinsic dimensions are computed diagram geometry, not fixed design widths.
  // Preserve them so CSS can shrink to fit without enlarging small diagrams.
  const bounds = result.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  if (!bounds || bounds.length !== 4 || !bounds.every(Number.isFinite) || bounds[2] <= 0 || bounds[3] <= 0) {
    throw new Error("The diagram has no valid intrinsic bounds.");
  }
  result.setAttribute("width", String(bounds[2]));
  result.setAttribute("height", String(bounds[3]));
  result.setAttribute("aria-hidden", "true");
  result.setAttribute("focusable", "false");
  return result as unknown as SVGSVGElement;
}
