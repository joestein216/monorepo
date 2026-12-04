const slots = new Set(["exhibit-frame", "exhibit-panel", "exhibit-label", "exhibit-line-soft", "exhibit-line-strong"]);

export async function renderSvgExhibit(source: string): Promise<SVGSVGElement> {
  if (source.length > 100_000 || /<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error("Unsupported SVG source.");
  const document = new DOMParser().parseFromString(source, "image/svg+xml");
  if (document.querySelector("parsererror") || document.documentElement.localName !== "svg") throw new Error("Invalid SVG document.");
  const { default: purify } = await import("dompurify");
  const fragment = purify.sanitize(document.documentElement, {
    ALLOWED_TAGS: ["#text", "svg", "g", "rect", "path", "line", "polyline", "polygon", "circle", "ellipse", "text", "tspan"],
    ALLOWED_ATTR: ["xmlns", "viewBox", "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "width", "height", "d", "points", "transform", "dx", "dy", "data-slot"],
    ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false, KEEP_CONTENT: false, RETURN_DOM_FRAGMENT: true,
  });
  const svg = fragment.querySelector("svg");
  if (!svg) throw new Error("The SVG could not be rendered.");
  const bounds = svg.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  if (!bounds || bounds.length !== 4 || !bounds.every(Number.isFinite) || bounds[2] <= 0 || bounds[3] <= 0) throw new Error("The SVG needs a valid viewBox.");
  // Only drawing roles can cross into the theme. Arbitrary application slots,
  // source IDs, presentation attributes, and URL-bearing attributes cannot.
  for (const node of [svg, ...svg.querySelectorAll("*")]) {
    if (!slots.has(node.getAttribute("data-slot") ?? "")) node.removeAttribute("data-slot");
  }
  svg.setAttribute("width", String(bounds[2]));
  svg.setAttribute("height", String(bounds[3]));
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  return svg as unknown as SVGSVGElement;
}
