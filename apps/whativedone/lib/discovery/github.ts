import { createHash } from "node:crypto";
import type { Report, Source } from "./types";
import { githubLogin, publicUrl } from "./urls";
import { githubPublicDiscovery } from "./github-public";
import { readPublicFile } from "./public-pages";
import { selectArtifactPaths } from "./artifacts";

type Repository = { private?: boolean; name: string; full_name: string; description: string | null; html_url: string; homepage: string | null; language: string | null; topics?: string[]; fork: boolean; archived: boolean; default_branch: string; stargazers_count: number; pushed_at: string };
type TreeEntry = { path: string; type: string; size?: number; sha: string };
const gitOid = /^[a-f\d]{40}$/i;
const idFor = (url: string) => `github:${createHash("sha256").update(url).digest("hex").slice(0, 20)}`;
export async function githubDiscovery(profileUrl: string, report: Report, signal: AbortSignal): Promise<Source[]> {
  const login = githubLogin(profileUrl);
  if (!login) return [];
  const sources: Source[] = [];
  let exhausted = false;
  async function api<T>(path: string): Promise<T | undefined> {
    if (exhausted || signal.aborted) return;
    const response = await fetch(`https://api.github.com${path}`, {
      cache: "no-store", redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
      headers: { Accept: "application/vnd.github+json", "User-Agent": "whativedone-discovery", ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) },
    });
    if (!response.ok) {
      if (response.status === 403 || response.status === 429) exhausted = true;
      report("github.unavailable", exhausted ? "GitHub API limit reached; continuing with other evidence." : "A GitHub resource was unavailable.", { path, status: response.status });
      return;
    }
    return response.json() as Promise<T>;
  }
  function add(url: string, title: string, text: string, method: Source["method"], parentId?: string) {
    const source: Source = { id: idFor(url), url, title, text: text.slice(0, 60_000), retrievedAt: new Date().toISOString(), method, ...(parentId ? { parentId } : {}) };
    sources.push(source);
    return source;
  }
  try {
    const profile = await api<{ login: string; name: string; bio: string; blog: string; company: string; location: string; public_repos: number }>(`/users/${encodeURIComponent(login)}`);
    if (!profile) return githubPublicDiscovery(profileUrl, report, signal);
    add(profileUrl, `GitHub profile: ${profile.name || profile.login}`, JSON.stringify({ login: profile.login, name: profile.name, bio: profile.bio, blog: profile.blog, company: profile.company, location: profile.location, public_repos: profile.public_repos }), "github-api");
    let repositories: Repository[] = [];
    for (let page = 1; page <= 3; page++) {
      const batch = await api<Repository[]>(`/users/${encodeURIComponent(login)}/repos?type=owner&sort=pushed&per_page=100&page=${page}`);
      if (!batch) break;
      repositories.push(...batch.filter(repository => !repository.private));
      if (batch.length < 100) break;
    }
    // Enumerate broadly, including forks. Deep inspection prioritizes active
    // original projects without excluding fork evidence from personalization.
    const inventory = repositories.map(({ name, full_name, description, html_url, homepage, language, topics, fork, archived, stargazers_count, pushed_at }) => ({ name, full_name, description: description?.slice(0, 200), html_url, homepage, language, topics, fork, archived, stargazers_count, pushed_at }));
    // Chunk inventories so the per-source text projection preserves breadth.
    for (let offset = 0; offset < inventory.length; offset += 20) {
      add(`${profileUrl}?tab=repositories&page=${offset / 20 + 1}`, `Public repository inventory for ${login} (${offset + 1}–${Math.min(offset + 20, inventory.length)})`, JSON.stringify(inventory.slice(offset, offset + 20)), "github-api");
    }
    report("github.enumerated", `Found ${repositories.length} public repositories.`, { repositoryCap: 300, deepInspectionCap: 15 });
    repositories = repositories.sort((a, b) => Number(a.archived) - Number(b.archived) || Number(a.fork) - Number(b.fork) || b.pushed_at.localeCompare(a.pushed_at));
    let next = 0;
    async function worker() {
      while (next < Math.min(repositories.length, 15) && !signal.aborted && !exhausted) {
        const repo = repositories[next++];
        try {
          const base = `/repos/${repo.full_name.split("/").map(encodeURIComponent).join("/")}`;
          // A Git tree object SHA is not a commit ref. Resolve both identities
          // once, so tree selection, raw reads and evidence links use the same revision.
          const revision = await api<{ sha: string; commit: { tree: { sha: string } } }>(`${base}/commits/${encodeURIComponent(repo.default_branch)}`);
          const commit = revision?.sha;
          const treeSha = revision?.commit?.tree?.sha;
          if (!commit || !treeSha || !gitOid.test(commit) || !gitOid.test(treeSha)) {
            report("github.partial", "Could not resolve an immutable repository revision.", { repository: repo.full_name });
            continue;
          }
          const tree = await api<{ tree: TreeEntry[]; sha: string; truncated: boolean }>(`${base}/git/trees/${treeSha}?recursive=1`);
          if (!tree || tree.sha !== treeSha) continue;
          const metadata = add(repo.html_url, repo.full_name, JSON.stringify(inventory.find(item => item.full_name === repo.full_name)), "github-api", idFor(profileUrl));
          const eligible = tree.tree.filter(item => item.type === "blob" && (item.size ?? 0) < 100_000).map(item => item.path);
          const paths = selectArtifactPaths(eligible);
          const candidates = selectArtifactPaths(eligible, eligible.length).length;
          if (tree.truncated || candidates > paths.length) report("github.bounded", "Repository inspection retained selected documentation and manifests.", { repository: repo.full_name, treeTruncated: tree.truncated, candidates, retained: paths.length });
          let attempted = 0, retrieved = 0;
          for (const path of paths) {
            if (signal.aborted) break;
            attempted++;
            try {
              const encoded = path.split("/").map(encodeURIComponent).join("/");
              const raw = `https://raw.githubusercontent.com/${repo.full_name}/${commit}/${encoded}`;
              const response = await fetch(raw, { cache: "no-store", redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]) });
              if (!response.ok) continue;
              const text = await readPublicFile(response);
              const url = `${repo.html_url}/blob/${commit}/${encoded}`;
              if (text.trim() && publicUrl(url)) { add(url, `${repo.full_name} / ${path}`, text, "github-file", metadata.id); retrieved++; }
            } catch { /* Keep inspecting remaining artifacts within the deadline. */ }
          }
          report("github.inspected", `Read ${repo.full_name}.`, { commit, attempted, documents: retrieved, fork: repo.fork });
        } catch {
          report("github.partial", "A repository could not be fully inspected; keeping collected evidence.", { repository: repo.full_name });
        }
      }
    }
    await Promise.all([worker(), worker(), worker()]);
  } catch { report("github.partial", "GitHub discovery ended with partial evidence."); }
  if (exhausted && !signal.aborted) sources.push(...await githubPublicDiscovery(profileUrl, report, signal));
  return sources;
}
