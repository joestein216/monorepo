import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { markdownToPortableText, buildColophonDocument } from "../scripts/markdown-to-portable-text.mjs";
import { ColophonContent, editorialHref } from "../components/colophon-content.tsx";
import { PortfolioHeader } from "../components/portfolio-header.tsx";
import { PortfolioPrototype } from "../components/portfolio-prototype.tsx";
import { getPortfolioPromptData } from "../lib/receipt-catalog.ts";
import { createRequire } from "node:module";
import { PORTFOLIO_CONTEXT_QUERY } from "../sanity/lib/queries.ts";
const require = createRequire(import.meta.url);
const { parse, evaluate } = createRequire(require.resolve("sanity/package.json"))("groq-js");

const markdown = readFileSync(new URL("../content/drafts/making-of-joestein-dev-0.9-preview.md", import.meta.url), "utf8");
const document = buildColophonDocument(markdown);

test("reviewed article retains eleven captioned diagrams, four tables and unique keys", () => {
  assert.equal(document._id, "page-colophon");
  assert.equal(document.slug.current, "colophon");
  assert.equal(document.body.filter(block => block._type === "mermaidDiagram").length, 11);
  assert.equal(document.body.filter(block => block._type === "table").length, 4);
  assert.equal(new Set(document.body.map(block => block._key)).size, document.body.length);
  assert.equal(document.body.some(block => block.style === "h1"), false);
  const text = document.body.filter(block => block._type === "block").flatMap(block => block.children).map(span => span.text).join(" ");
  assert.ok(text.includes("semantic interface contracts"));
  assert.ok(document.body.filter(block => block._type === "mermaidDiagram").every(block => block.caption));
  const budget = document.body.find(block => block._type === "table" && block.headers[0] === "Maximum receipts");
  assert.deepEqual(budget.rows.map(row => row.cells), [["1", "3,000"], ["6", "4,500"], ["12", "7,500"]]);
});

test("Markdown conversion preserves links, code, quotes, nested lists, and table values", () => {
  const body = markdownToPortableText('## Heading\n\nA **bold** and *italic* paragraph with `code` and [link](/colophon).\n\n> A quote\n\n1. First\n   - Nested\n2. Second\n\n```ts\nconst raw = "<script>";\n```\n\n| Name | Value |\n| --- | --- |\n| Counter | 12000 |');
  assert.ok(body.some(block => block.style === "h2"));
  assert.ok(body.some(block => block.style === "blockquote"));
  assert.ok(body.some(block => block.listItem === "number"));
  assert.ok(body.some(block => block.listItem === "bullet" && block.level === 2));
  assert.equal(body.find(block => block._type === "codeBlock").code, 'const raw = "<script>";');
  assert.ok(body.some(block => block.children?.some(span => span.marks.includes("strong"))));
  assert.ok(body.some(block => block.children?.some(span => span.marks.includes("em"))));
  assert.ok(body.some(block => block.markDefs?.some(mark => mark.href === "/colophon")));
  const table = body.find(block => block._type === "table");
  assert.deepEqual(table.headers, ["Name", "Value"]);
  assert.deepEqual(table.rows.map(row => row.cells), [["Counter", "12000"]]);
});

test("colophon renders semantic content and inspectable diagrams without inline presentation", () => {
  const html = renderToStaticMarkup(React.createElement(ColophonContent, { page: document }));
  assert.equal((html.match(/<h1 /g) ?? []).length, 1);
  assert.equal((html.match(/data-slot="diagram-source"/g) ?? []).length, 11);
  assert.equal((html.match(/role="img"/g) ?? []).length, 11);
  assert.ok(html.includes("flowchart TD"));
  assert.equal((html.match(/<table /g) ?? []).length, 4);
  assert.ok(html.includes('<th scope="col"'));
  assert.ok(html.includes('<caption data-slot="colophon-table-caption">Token allocation and configurable generation</caption>'));
  const banners = html.match(/<img\b[^>]*data-slot="brand-banner"[^>]*>/g) ?? [];
  assert.equal(banners.length, 1);
  const banner = banners[0];
  assert.ok(banner.includes('src="/brand/welcome-banner.svg"'));
  assert.ok(banner.includes('width="873"'));
  assert.ok(banner.includes('height="291"'));
  assert.ok(banner.includes('alt="Bring your things'));
  assert.ok(html.indexOf(banner) < html.indexOf('<footer data-slot="colophon-footer">'));
  // Next Image supplies intrinsic dimensions and its own image style.
  // The editorial Portable Text renderer must remain free of inline presentation.
  assert.equal(/style=|class=|width=/.test(html.replace(banner, "")), false);
  assert.ok(html.includes("/?mode=prompt"));
});

test("shared header links return to the actual prompt/overview mode and the colophon has one page heading", () => {
  const html = renderToStaticMarkup(React.createElement(PortfolioHeader, { colophon: true }));
  assert.ok(html.includes('href="/?mode=overview"'));
  assert.ok(html.includes('href="/?mode=prompt"'));
  assert.equal(html.includes('href="/colophon"'), false, "omit the current editorial destination");
  assert.equal(html.includes("<h1"), false);
  const context = { about: null, projects: [], roles: [], technologies: [], colophonSummary: null, starterTopics: [] };
  const overview = renderToStaticMarkup(React.createElement(PortfolioPrototype, { context, initialMode: "overview" }));
  assert.ok(overview.includes('data-slot="overview-canvas"'));
  assert.ok(overview.includes('href="/colophon"'));
});

test("colophon prose and technical blocks reach Gemini without entering the selectable receipt catalog", () => {
  const colophonSummary = { title: document.title, subtitle: document.subtitle, plainText: "Server hydration resolves exact IDs.",
    technicalBlocks: document.body.filter(block => block._type === "mermaidDiagram") };
  const data = getPortfolioPromptData({ about: null, projects: [], roles: [], technologies: [], colophonSummary });
  assert.deepEqual(data.colophonSummary, colophonSummary);
  assert.deepEqual(data.receiptCatalog, []);
});

test("actual GROQ projection includes header/cell relationships omitted by pt::text", async () => {
  const table = document.body.find(block => block._type === "table");
  const dataset = [{ _id: "page-colophon", _type: "page", slug: { current: "colophon" }, body: [table] }];
  const result = await (await evaluate(parse(PORTFOLIO_CONTEXT_QUERY), { dataset })).get();
  const prompt = getPortfolioPromptData(result);
  assert.deepEqual(prompt.colophonSummary.tables[0].headers, table.headers);
  assert.deepEqual(prompt.colophonSummary.tables[0].rows.map(row => row.cells), table.rows.map(row => row.cells));
  assert.deepEqual(prompt.receiptCatalog, []);
});

test("table text is escaped and Markdown diagram captions are preserved exactly once", () => {
  const body = markdownToPortableText('## Data\n\n| Name | Value |\n| --- | --- |\n| `input` | <script>alert(1)</script> |\n\n```mermaid\nflowchart TD\n A-->B\n```\n\n_Exact diagram caption._');
  const diagram = body.find(block => block._type === "mermaidDiagram");
  assert.equal(diagram.caption, "Exact diagram caption.");
  assert.equal(body.some(block => block.children?.some(span => span.text === diagram.caption)), false);
  const html = renderToStaticMarkup(React.createElement(ColophonContent, { page: { ...document, body, sections: undefined } }));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.equal(html.includes("<script>"), false);
  assert.ok(html.includes('data-slot="colophon-table-cell">input</td>'));
});

test("archived flat-body articles remain compatible with the importer and renderer", () => {
  const archived = buildColophonDocument(readFileSync(new URL("../content/making-of-joestein-dev.md", import.meta.url), "utf8"));
  assert.equal(archived.body.filter(block => block._type === "mermaidDiagram").length, 2);
  const html = renderToStaticMarkup(React.createElement(ColophonContent, { page: { ...archived, sections: undefined } }));
  assert.ok(html.includes("stateDiagram-v2"));
  assert.ok(html.includes('data-slot="colophon-list"'));
});

test("editorial links retain safe internal and external URLs and reject active content", () => {
  for (const url of ["/colophon", "#architecture", "https://example.com", "mailto:joe@example.com"]) assert.equal(editorialHref(url), url);
  for (const url of ["javascript:alert(1)", "data:text/html,<script>", "//evil.example", "/\\evil.example", "/\nevil.example"]) assert.equal(editorialHref(url), undefined);
});
