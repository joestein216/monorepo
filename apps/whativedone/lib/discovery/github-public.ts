import { createHash } from "node:crypto";
import { z } from "zod";
import { githubLogin } from "./urls";
import type { Report, Source } from "./types";
import { plainHtml, readPublicPage, readPublicFile } from "./public-pages";
import { artifactKind, directoryPriority, isArtifactDirectory, isArtifactPath, selectArtifactPaths } from "./artifacts";
const routeSchema = z.object({ refInfo: z.object({ currentOid: z.string().regex(/^[a-f\d]{40}$/i) }), tree: z.object({ items: z.array(z.object({ path: z.string().max(1000), contentType: z.string() })) }) });
export function githubPageTree(html: string) {
  const json = html.match(/<script[^>]*data-target=["']react-app\.embeddedData["'][^>]*>([\s\S]*?)<\/script>/i)?.[1];
  if (!json) return undefined;
  try { const payload = JSON.parse(json).payload; return routeSchema.parse(payload?.codeViewTreeRoute ?? payload?.codeViewRepoRoute); } catch { return undefined; }
}
export async function githubPublicDiscovery(profileUrl: string, report: Report, signal: AbortSignal): Promise<Source[]> {
  const login = githubLogin(profileUrl);
  if (!login || signal.aborted) return [];
  const sources: Source[] = [];
  const add = (url: string, title: string, text: string, method: Source["method"] = "github-public") => {
    const source: Source = { id: `public:${createHash("sha256").update(url).digest("hex").slice(0, 20)}`, url, title, text: text.slice(0, 60_000), method, retrievedAt: new Date().toISOString() };
    sources.push(source); return source;
  };
  try {
    report("github.public-fallback", "Reading public GitHub pages after API access was limited.");
    const html = await readPublicPage(`${profileUrl}?tab=repositories`, "https://github.com", signal);
    const name = plainHtml(html.match(/<span[^>]*class=["'][^"']*p-name[^"']*["'][^>]*>([\s\S]*?)<\/span>/i)?.[1] || login);
    const bio = plainHtml(html.match(/<div[^>]*class=["'][^"']*user-profile-bio[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1] || "");
    add(profileUrl, `GitHub profile: ${name}`, JSON.stringify({ login, name, bio }));
    const repositories = [...new Set([...html.matchAll(/href=["']\/([^/"']+)\/([\w.-]+)(?:[?"'])/g)].filter(match => match[1].toLowerCase() === login.toLowerCase()).map(match => match[2]))].slice(0, 100);
    for (const name of repositories) add(`${profileUrl}/${name}`, `${login}/${name}`, JSON.stringify({ name, full_name: `${login}/${name}`, html_url: `${profileUrl}/${name}` }));
    report("github.public-enumerated", `Found ${repositories.length} repositories on the public profile page.`, { deepInspectionCap: 15 });
    let next = 0;
    async function worker() {
      while (next < Math.min(repositories.length, 15) && !signal.aborted) {
        const name = repositories[next++];
        const repoUrl = `${profileUrl}/${name}`;
        try {
          const root = githubPageTree(await readPublicPage(repoUrl, "https://github.com", signal));
          if (!root) continue;
          const commit = root.refInfo.currentOid;
          const files = new Set<string>();
          // Prioritize common application and infrastructure directories, but
          // allow other public source layouts within the same bounded traversal.
          const queue: { path: string; depth: number }[] = [];
          const visited = new Set<string>();
          function inspect(items: NonNullable<typeof root>["tree"]["items"], depth: number) {
            for (const item of items) {
              if (!isArtifactPath(item.path) || signal.aborted) continue;
              if (item.contentType === "file" && artifactKind(item.path)) files.add(item.path);
              if (item.contentType === "directory" && depth < 3 && isArtifactDirectory(item.path)) queue.push({ path: item.path, depth: depth + 1 });
            }
          }
          inspect(root.tree.items, 0);
          let pages = 0;
          while (queue.length && pages < 12 && !signal.aborted) {
            queue.sort((a, b) => directoryPriority(a.path) - directoryPriority(b.path) || a.depth - b.depth || a.path.localeCompare(b.path));
            const item = queue.shift()!;
            if (visited.has(item.path)) continue;
            visited.add(item.path);
            pages++;
            try {
              const tree = githubPageTree(await readPublicPage(`${repoUrl}/tree/${commit}/${item.path.split("/").map(encodeURIComponent).join("/")}`, "https://github.com", signal));
              if (tree?.refInfo.currentOid === commit) inspect(tree.tree.items, item.depth);
            } catch { /* Preserve successfully retrieved siblings. */ }
          }
          const selected = selectArtifactPaths([...files]);
          let attempted = 0, retrieved = 0;
          for (const path of selected) {
            if (signal.aborted) break;
            attempted++;
            try {
              const encoded = path.split("/").map(encodeURIComponent).join("/");
              const response = await fetch(`https://raw.githubusercontent.com/${login}/${name}/${commit}/${encoded}`, { cache: "no-store", redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]) });
              if (!response.ok) continue;
              const text = await readPublicFile(response);
              if (text.trim()) { add(`${repoUrl}/blob/${commit}/${encoded}`, `${login}/${name} / ${path}`, text, "github-file"); retrieved++; }
            } catch { /* A failed artifact does not discard retrieved siblings. */ }
          }
          report("github.public-inspected", `Read public documentation for ${login}/${name}.`, { commit, attempted, documents: retrieved, directoryPages: pages, directoriesRemaining: queue.length });
        } catch { report("github.public-partial", "A public repository page could not be fully inspected.", { repository: `${login}/${name}` }); }
      }
    }
    await Promise.all([worker(), worker(), worker()]);
  } catch { report("github.public-unavailable", "Public GitHub pages were unavailable; keeping collected evidence."); }
  return sources;
}
