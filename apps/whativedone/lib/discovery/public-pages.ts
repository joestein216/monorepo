// Fixed-origin public HTML retrieval. No cookies, credentials, arbitrary hosts,
// or redirects. Returned HTML is parsed as data and never rendered/executed.
export async function readPublicPage(url: string, origin: "https://github.com" | "https://www.linkedin.com", signal: AbortSignal) {
  const parsed = new URL(url);
  if (parsed.origin !== origin || parsed.username || parsed.password) throw new Error("Unexpected public page origin.");
  const response = await fetch(parsed, { cache: "no-store", redirect: "error", headers: { "User-Agent": "whativedone-public-profile-discovery" }, signal: AbortSignal.any([signal, AbortSignal.timeout(18_000)]) });
  if (!response.ok) throw new Error("Public page unavailable.");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Empty public page.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2_000_000) { await reader.cancel(); throw new Error("Public page exceeds extraction capacity."); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks).toString("utf8");
}
export function plainHtml(html: string): string {
  return html.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/?(?:p|div|li|h[1-6]|section|br|article)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ").replace(/&#x([\da-f]+);|&#(\d+);/gi, (_match, hex, decimal) => {
      const code = parseInt(hex || decimal, hex ? 16 : 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : " ";
    }).replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
    .replace(/[\t\r ]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}

export async function readPublicFile(response: Response, maximum = 100_000) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (size < maximum) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value.subarray(0, maximum - size);
      chunks.push(chunk); size += chunk.byteLength;
    }
    if (size >= maximum) await reader.cancel();
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks).toString("utf8");
}
