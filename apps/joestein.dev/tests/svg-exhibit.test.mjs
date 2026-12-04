import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { renderSvgExhibit } from "../lib/svg-exhibit-renderer.ts";
import { markdownToPortableText } from "../scripts/markdown-to-portable-text.mjs";
import { PORTFOLIO_CONTEXT_QUERY } from "../sanity/lib/queries.ts";
import { ColophonContent } from "../components/colophon-content.tsx";

const svg = readFileSync(new URL("../content/exhibits/receipt-layout.svg", import.meta.url), "utf8");
const exhibit = { _type: "svgExhibit", _key: "receipt-layout", title: "Receipt layout illustration", svg,
  caption: "Each receipt occupies the space its content requires.",
  accessibleDescription: "Six receipt cards of different heights are arranged in three columns, supporting scanning and discovery." };

test("SVG exhibits retain geometry, remove active content and arbitrary styling, and recover from invalid source", async () => {
  const dom = new JSDOM("<main id='root'></main>", { pretendToBeVisual: true });
  const names = ["window", "document", "DOMParser", "HTMLElement", "Node", "IS_REACT_ACT_ENVIRONMENT"];
  const previous = names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  for (const [name, value] of Object.entries({ window: dom.window, document: dom.window.document, DOMParser: dom.window.DOMParser, HTMLElement: dom.window.HTMLElement, Node: dom.window.Node, IS_REACT_ACT_ENVIRONMENT: true })) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  const { createRoot } = await import("react-dom/client");
  const { SvgExhibit } = await import("../components/svg-exhibit.tsx");
  const root = createRoot(document.querySelector("#root"));
  try {
    const result = await renderSvgExhibit(svg);
    assert.equal(result.getAttribute("width"), "420");
    assert.equal(result.getAttribute("height"), "270");
    assert.equal(result.querySelectorAll('[data-slot="exhibit-panel"]').length, 6);
    assert.equal(result.querySelectorAll("text").length, 6);
    assert.ok([...result.querySelectorAll("text")].every(label => label.textContent === "Receipt"));
    assert.equal(result.querySelectorAll("g")[1].getAttribute("transform"), "translate(155 20)");
    assert.equal(result.querySelector("style, [style], [class], [id], title, desc"), null);
    const attack = await renderSvgExhibit('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" onload="alert(1)" style="position:fixed"><script>alert(1)</script><style>body{display:none}</style><foreignObject><div xmlns="http://www.w3.org/1999/xhtml">Bad</div></foreignObject><image href="https://evil.example/track"/><use href="#target"/><a href="javascript:alert(1)"><text>Bad</text></a><animate attributeName="href"/><rect id="target" data-slot="portfolio-shell" fill="url(https://evil.example/image)" width="5" height="5"/><g data-slot="exhibit-panel"><path d="M0 0L5 5"/></g></svg>');
    assert.equal(attack.querySelector("script, style, foreignObject, image, use, a, animate, [onload], [style], [fill], [href], [id]"), null);
    assert.equal(attack.querySelector("rect").getAttribute("data-slot"), null);
    assert.ok(attack.querySelector('[data-slot="exhibit-panel"] path'));
    for (const invalid of ["<svg", '<svg xmlns="http://www.w3.org/2000/svg"/>', '<svg viewBox="0 0 -1 1"/>', '<svg viewBox="0 0 Infinity 10"/>', '<!DOCTYPE svg><svg viewBox="0 0 1 1"/>', "x".repeat(100_001)]) await assert.rejects(() => renderSvgExhibit(invalid));

    await React.act(async () => { root.render(React.createElement(SvgExhibit, { value: exhibit })); });
    await React.act(async () => { await new Promise(resolve => setTimeout(resolve, 25)); });
    assert.equal(document.querySelectorAll("svg").length, 1);
    const image = document.querySelector('[role="img"]');
    assert.equal(image.getAttribute("aria-label"), exhibit.title);
    assert.equal(document.getElementById(image.getAttribute("aria-describedby")).textContent, exhibit.accessibleDescription);
    assert.equal(document.querySelector("figcaption").textContent, exhibit.caption);
    await React.act(async () => root.render(React.createElement(SvgExhibit, { value: { ...exhibit, svg: "invalid" } })));
    assert.equal(document.querySelector("svg"), null, "stale drawing is cleared on source change");
    assert.match(document.querySelector('[role="status"]').textContent, /could not be drawn/);
    assert.equal(document.querySelector("code").textContent, "invalid");
    await React.act(async () => root.render(React.createElement(SvgExhibit, { value: exhibit })));
    await React.act(async () => { await new Promise(resolve => setTimeout(resolve, 25)); });
    assert.equal(document.querySelectorAll("svg").length, 1);
    assert.equal(document.querySelector('[role="status"]'), null);
  } finally {
    await React.act(() => root.unmount()); dom.window.close();
    for (const [name, descriptor] of previous) { if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name]; }
  }
});

test("exhibits render semantically, import from SVG fences, and ground AI in descriptions rather than raw markup", async () => {
  const imported = markdownToPortableText(`## Receipt layout\n\n\`\`\`svg\n${svg}\n\`\`\`\n\n_A caption._`);
  assert.equal(imported[1]._type, "svgExhibit");
  assert.equal(imported[1].svg.trimEnd(), svg.trimEnd());
  assert.equal(imported[1].caption, "A caption.");
  assert.equal(imported.length, 2);
  const page = { _id: "page-colophon", _type: "page", title: "Making of", slug: { current: "colophon" }, sections: [{ _key: "section", heading: "Layouts", anchorId: "layouts", body: [exhibit] }] };
  const html = renderToStaticMarkup(React.createElement(ColophonContent, { page }));
  assert.ok(html.includes('data-slot="svg-exhibit"'));
  assert.ok(html.includes(exhibit.caption));
  assert.equal(html.includes("<svg"), true, "section copy icon still renders");
  assert.equal(html.includes('<svg\n'), false, "raw SVG is escaped in source, never injected during SSR");
  const require = createRequire(import.meta.url);
  const { parse, evaluate } = createRequire(require.resolve("sanity/package.json"))("groq-js");
  for (const entry of [page, { ...page, sections: [], body: [exhibit] }]) {
    const result = await (await evaluate(parse(PORTFOLIO_CONTEXT_QUERY), { dataset: [entry] })).get();
    assert.deepEqual(result.colophonSummary.exhibits, [{ _key: exhibit._key, title: exhibit.title, caption: exhibit.caption, accessibleDescription: exhibit.accessibleDescription }]);
    assert.equal(JSON.stringify(result).includes("<svg"), false);
  }
});
