import { createHash } from "node:crypto";
import type { Report, Source } from "./types";
import { publicUrl } from "./urls";
import { readPublicPage, plainHtml } from "./public-pages";

export function extractLinkedin(html: string, url: string): Source[] {
  const sources: Source[] = [];
  const links = new Set<string>();
  const sections: { locator: string; text: string }[] = [];
  for (const match of html.matchAll(/<section\b[^>]*data-section=["'](summary|currentPositionsDetails|pastPositionsDetails|positionsDetails|experienceDetails|experience|educationsDetails|education|websites|recommendations|skillsDetails|skills|certificationsDetails|certifications|projectsDetails|projects|publicationsDetails|publications|coursesDetails|courses|honorsAwards|volunteerExperience)["'][^>]*>([\s\S]*?)<\/section>/gi)) {
    const text = plainHtml(match[2]);
    if (text) sections.push({ locator: match[1], text });
    if (match[1] === "websites") {
      for (const href of match[2].matchAll(/href=["']([^"']+)/g)) {
        let candidate = plainHtml(href[1]);
        try { const link = new URL(candidate, url); if (link.hostname.endsWith("linkedin.com") && link.searchParams.get("url")) candidate = link.searchParams.get("url")!; } catch { continue; }
        const safe = publicUrl(candidate);
        if (safe && !new URL(safe).hostname.endsWith("linkedin.com")) links.add(safe);
      }
    }
  }
  const clean = (value: unknown): unknown => {
    if (typeof value === "string") return /\*{3,}/.test(value) ? undefined : value;
    if (Array.isArray(value)) return value.map(clean).filter(item => item !== undefined);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).filter(([key]) => !["image", "interactionStatistic", "address"].includes(key)).map(([key, item]) => [key, clean(item)]).filter(([, item]) => item !== undefined));
    return value;
  };
  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(match[1]);
      const graph: Record<string, unknown>[] = Array.isArray(data["@graph"]) ? data["@graph"] : [data];
      const people = graph.filter(item => item["@type"] === "Person" && (!item.url || String(item.url).replace(/\/$/, "") === url.replace(/\/$/, "")));
      if (people.length) sections.unshift({ locator: "profile", text: JSON.stringify(clean(people)) });
      const posts = graph.filter(item => item["@type"] === "DiscussionForumPosting" && (item.author as { url?: string })?.url?.replace(/\/$/, "") === url.replace(/\/$/, ""));
      if (posts.length) sections.push({ locator: "public-posts", text: JSON.stringify(clean(posts)) });
    } catch { /* Invalid page markup does not prevent visible-section extraction. */ }
  }
  for (const section of sections) {
    sources.push({ id: `linkedin:${createHash("sha256").update(`${url}#${section.locator}`).digest("hex").slice(0, 20)}`, url, title: `LinkedIn · ${section.locator}`, locator: section.locator, links: [...links].slice(0, 30), retrievedAt: new Date().toISOString(), method: "linkedin-public", text: section.text.slice(0, 60_000) });
  }
  return sources;
}
export async function linkedinDiscovery(url: string, report: Report, signal: AbortSignal) {
  if (!url) return [];
  try {
    const sources = extractLinkedin(await readPublicPage(url, "https://www.linkedin.com", signal), url);
    report("linkedin.extracted", `Read ${sources.length} public LinkedIn sections.`, { sections: sources.map(source => source.locator) });
    return sources;
  } catch { report("linkedin.unavailable", "The public LinkedIn page was unavailable; continuing with other sources."); return []; }
}
