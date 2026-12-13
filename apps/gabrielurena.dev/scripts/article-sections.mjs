// Content transformation only. Existing blocks (including their keys and marks)
// remain unchanged; only h2 headings become section metadata.
export function splitArticleBody(body) {
  if (!body?.some(block => block._type === "block" && block.style === "h2")) return [];
  const sections = [];
  const used = new Set();
  function start(heading, key) {
    const slug = heading.replace(/^\d+\s*[—–-]\s*/, "").normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 85).replace(/-$/, "");
    const base = /^[a-z]/.test(slug) ? slug : `section-${slug || "intro"}`;
    let anchorId = base;
    for (let suffix = 2; used.has(anchorId); suffix++) anchorId = `${base}-${suffix}`;
    used.add(anchorId);
    sections.push({ _type: "pageSection", _key: key, heading, anchorId, body: [] });
  }
  for (const block of body) {
    if (block._type === "block" && block.style === "h2") {
      start((block.children ?? []).map(span => span.text ?? "").join(""), block._key);
    } else {
      if (!sections.length) start("Introduction", `${block._key}-intro`);
      sections.at(-1).body.push(block);
    }
  }
  return sections;
}
