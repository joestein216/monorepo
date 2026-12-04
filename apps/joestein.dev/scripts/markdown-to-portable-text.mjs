import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { marked } from "marked";
import { splitArticleBody } from "./article-sections.mjs";

// Import utility only. Published Sanity content is the runtime source of truth.
export function markdownToPortableText(markdown) {
  let ordinal = 0;
  const key = (text) => createHash("sha256").update(`${ordinal++}:${text}`).digest("hex").slice(0, 16);
  function block(tokens, extra = {}) {
    const markDefs = [];
    function spans(items, marks = []) {
      return items.flatMap((token) => {
        if (token.type === "strong" || token.type === "em") return spans(token.tokens, [...marks, token.type]);
        if (token.type === "link") {
          const id = key(token.href);
          markDefs.push({ _key: id, _type: "link", href: token.href });
          return spans(token.tokens, [...marks, id]);
        }
        if (token.type === "br") return [{ _key: key("break"), _type: "span", text: "\n", marks }];
        if (token.tokens) return spans(token.tokens, marks);
        return [{ _key: key(token.raw), _type: "span", text: token.text ?? token.raw,
          marks: token.type === "codespan" ? [...marks, "code"] : marks }];
      });
    }
    return { _key: key("block"), _type: "block", style: "normal", ...extra, children: spans(tokens), markDefs };
  }
  function inlineText(tokens) {
    return tokens.map(token => {
      if (token.type === "link") return `${inlineText(token.tokens)} (${token.href})`;
      if (token.type === "br") return "\n";
      return token.tokens ? inlineText(token.tokens) : token.text ?? token.raw;
    }).join("");
  }
  function convert(tokens, extra = {}) {
    let heading = "Article table";
    const consumed = new Set();
    return tokens.flatMap((token, index) => {
      if (consumed.has(token)) return [];
      switch (token.type) {
        case "space": case "hr": return [];
        case "heading":
          heading = inlineText(token.tokens);
          return token.depth === 1 ? [] : [block(token.tokens, { style: `h${Math.min(4, token.depth)}` })];
        case "paragraph": case "text": return [block(token.tokens ?? marked.lexer(token.text, { gfm: true })[0]?.tokens ?? [], extra)];
        case "blockquote": return convert(token.tokens, { ...extra, style: "blockquote" });
        case "list": return token.items.flatMap((item) => convert(item.tokens, { listItem: token.ordered ? "number" : "bullet", level: (extra.level ?? 0) + 1 }));
        case "code": {
          if (!["mermaid", "svg"].includes(token.lang)) return [{ _key: key(token.text), _type: "codeBlock", language: token.lang ?? "text", code: token.text }];
          // Preserve an immediately following italic caption as diagram data,
          // rather than replacing every diagram's label with the same template.
          const next = tokens.slice(index + 1).find(item => item.type !== "space");
          const hasCaption = next?.type === "paragraph" && next.tokens?.every(item => item.type === "em");
          if (hasCaption) consumed.add(next);
          if (token.lang === "svg") return [{ _key: key(token.text), _type: "svgExhibit", title: heading, caption: hasCaption ? inlineText(next.tokens) : heading, svg: token.text }];
          return [{ _key: key(token.text), _type: "mermaidDiagram", caption: hasCaption ? inlineText(next.tokens) : heading, code: token.text }];
        }
        case "table":
          return [{ _key: key("table"), _type: "table", caption: heading,
            headers: token.header.map(cell => inlineText(cell.tokens)),
            rows: token.rows.map(row => ({ _key: key("table-row"), _type: "tableRow", cells: row.map(cell => inlineText(cell.tokens)) })),
          }];
        default: throw new Error(`Unsupported Markdown block: ${token.type}`);
      }
    });
  }
  const tokens = marked.lexer(markdown, { gfm: true });
  // The document owns the h1 and subtitle; avoid repeating them in the body.
  const titleIndex = tokens.findIndex(token => token.type === "heading" && token.depth === 1);
  const intro = titleIndex < 0 ? -1 : tokens.findIndex((token, index) => index > titleIndex && token.type !== "space");
  if (intro >= 0 && tokens[intro].tokens?.every(token => token.type === "em")) tokens.splice(intro, 1);
  return convert(tokens);
}

export function buildColophonDocument(markdown) {
  const tokens = marked.lexer(markdown, { gfm: true });
  const titleIndex = tokens.findIndex(token => token.type === "heading" && token.depth === 1);
  const introduction = titleIndex < 0 ? undefined : tokens.slice(titleIndex + 1).find(token => token.type !== "space");
  const body = markdownToPortableText(markdown);
  return {
    _id: "page-colophon", title: tokens.find(token => token.type === "heading" && token.depth === 1)?.text ?? "How joestein.dev Was Built", slug: { _type: "slug", current: "colophon" },
    eyebrow: "Colophon · Grounded AI & Agentic CMS Architecture",
    subtitle: introduction?.tokens?.every(token => token.type === "em") ? introduction.tokens.map(token => token.text).join("") : undefined,
    body, sections: splitArticleBody(body),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [source, destination] = process.argv.slice(2);
  if (!source || !destination) throw new Error("Provide source Markdown and destination JSON paths.");
  const document = buildColophonDocument(readFileSync(source, "utf8"));
  writeFileSync(destination, JSON.stringify(document));
  console.log(JSON.stringify({ blocks: document.body.length, diagrams: document.body.filter(block => block._type === "mermaidDiagram").length,
    bytes: Buffer.byteLength(JSON.stringify(document)) }));
}
