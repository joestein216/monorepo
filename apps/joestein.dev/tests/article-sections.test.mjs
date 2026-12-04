import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { splitArticleBody } from "../scripts/article-sections.mjs";
import { ColophonContent } from "../components/colophon-content.tsx";
import { PORTFOLIO_CONTEXT_QUERY, COLOPHON_PAGE_QUERY } from "../sanity/lib/queries.ts";
import { getPortfolioPromptData } from "../lib/receipt-catalog.ts";
const require = createRequire(import.meta.url);
const { parse, evaluate } = createRequire(require.resolve("sanity/package.json"))("groq-js");
const original = JSON.parse(readFileSync(new URL("../content/archive/2026-12-04-colophon-before-sections.json", import.meta.url), "utf8"));
const sections = splitArticleBody(original.body);

test("published article splits into eight sections without rewriting any content blocks", () => {
  assert.equal(sections.length, 8);
  assert.equal(new Set(sections.map(section => section.anchorId)).size, 8);
  assert.ok(sections.every(section => /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(section.anchorId)));
  const headings = new Map(original.body.filter(block => block.style === "h2").map(block => [block._key, block]));
  assert.deepEqual(sections.flatMap(section => [headings.get(section._key), ...section.body]), original.body);
  const children = sections.flatMap(section => section.body);
  assert.equal(children.filter(block => block._type === "mermaidDiagram").length, 11);
  assert.equal(children.filter(block => block._type === "table").length, 5);
});

test("section rendering provides matching TOC anchors and copy controls without legacy duplication", () => {
  const html = renderToStaticMarkup(React.createElement(ColophonContent, { page: { ...original, sections } }));
  assert.equal((html.match(/<h1 /g) ?? []).length, 1);
  assert.ok(html.includes('aria-label="Article contents"'));
  for (const section of sections) {
    assert.ok(html.includes(`href="#${section.anchorId}"`));
    assert.ok(html.includes(`id="${section.anchorId}"`));
    assert.ok(html.includes(`aria-labelledby="${section.anchorId}"`));
  }
  assert.equal((html.match(/data-slot="section-copy-link"/g) ?? []).length, 8);
  assert.equal((html.match(/data-slot="colophon-table"/g) ?? []).length, 5);
  assert.equal((html.match(/data-slot="diagram-source"/g) ?? []).length, 11);
  assert.equal((html.match(/>Copy Article Link</g) ?? []).length, 1);
  assert.equal((html.match(/>Share Article</g) ?? []).length, 1);
  const closingParagraph = html.match(/<p data-slot="colophon-paragraph">[^]*?Explore joestein.dev[^]*?<\/p>/)?.[0];
  assert.ok(closingParagraph?.includes("View on GitHub"));
  assert.ok(closingParagraph?.includes("Copy Article Link"));
  assert.ok(closingParagraph?.includes("Share Article"));
});

test("real queries use section content exclusively for AI text, diagrams, tables and heading context", async () => {
  const page = { ...original, sections, body: [{ _type: "block", _key: "stale", style: "normal", children: [{ _type: "span", text: "LEGACY-CONTENT-MUST-NOT-LEAK", marks: [] }], markDefs: [] }] };
  const dataset = [page];
  const result = await (await evaluate(parse(PORTFOLIO_CONTEXT_QUERY), { dataset })).get();
  const prompt = getPortfolioPromptData(result);
  assert.equal(prompt.colophonSummary.sections.length, 8);
  assert.equal(prompt.colophonSummary.tables.length, 5);
  assert.equal(prompt.colophonSummary.technicalBlocks.filter(block => block._type === "mermaidDiagram").length, 11);
  assert.equal(prompt.colophonSummary.plainText.includes("LEGACY-CONTENT-MUST-NOT-LEAK"), false);
  for (const section of sections) assert.ok(prompt.colophonSummary.plainText.includes(section.heading));
  assert.deepEqual(prompt.receiptCatalog, []);
  const editorial = await (await evaluate(parse(COLOPHON_PAGE_QUERY), { dataset })).get();
  assert.deepEqual(editorial.sections, sections.map(({ _key, heading, anchorId, body }) => ({ _key, heading, anchorId, body })));
  assert.equal(editorial.plainText, prompt.colophonSummary.plainText);
});

test("heading collisions get distinct stored anchors and pre-heading content is preserved", () => {
  const paragraph = { _key: "intro", _type: "block", style: "normal", children: [{ text: "Preface" }] };
  const heading = key => ({ _key: key, _type: "block", style: "h2", children: [{ text: "01 — Repeated heading" }] });
  const input = [paragraph, heading("first"), paragraph, heading("second"), paragraph];
  const before = JSON.stringify(input);
  const split = splitArticleBody(input);
  assert.deepEqual(split.map(section => section.anchorId), ["introduction", "repeated-heading", "repeated-heading-2"]);
  assert.equal(JSON.stringify(input), before);
  assert.deepEqual(splitArticleBody([paragraph]), []);
});
