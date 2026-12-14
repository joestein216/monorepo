import type { DiscoveryInputs, DiscoveryResult, Report, Source } from "./types";
import { githubDiscovery } from "./github";
import { webDiscovery } from "./web";
import { linkedinDiscovery } from "./linkedin";
import { githubLogin, publicUrl, validateInputs } from "./urls";

export function mergeSources(sources: Source[]): Source[] {
  const byUrl = new Map<string, Source>();
  for (const source of sources) {
    const url = publicUrl(source.url);
    if (!url) continue;
    // Keep structured API JSON separate from a model research summary of the
    // same page; concatenating them corrupts the machine-readable evidence.
    const key = `${source.method}:${url}:${source.locator ?? ""}`;
    const existing = byUrl.get(key);
    if (existing) existing.text = [...new Set([existing.text, source.text])].join("\n\n").slice(0, 60_000);
    else byUrl.set(key, { ...source, url });
  }
  return [...byUrl.values()].slice(0, 750);
}
// Prioritize explicit profile links and repository homepages over incidental
// references (dependency docs, badges, example links) in repository files.
export function rankRelatedSources(sources: Source[], inputs: DiscoveryInputs): string[] {
  const ranked = new Map<string, number>();
  const entryUrls = new Set([inputs.github, inputs.linkedin].map(publicUrl));
  const add = (candidate: string, score: number) => {
    const url = publicUrl(candidate);
    if (!url || entryUrls.has(url)) return;
    const parsed = new URL(url);
    if (/\.(?:png|jpe?g|svg|gif|webp|ico)(?:$)/i.test(parsed.pathname) ||
        /(?:^|\.)(?:githubusercontent\.com|shields\.io|badgen\.net)$/.test(parsed.hostname)) return;
    if (/(?:^|\.)(?:npmjs\.com|pypi\.org|crates\.io|nuget\.org|rubygems\.org|dev\.to|medium\.com|hashnode\.dev|stackoverflow\.com|huggingface\.co)$/.test(parsed.hostname)) score += 5;
    ranked.set(url, Math.max(ranked.get(url) ?? 0, score));
  };
  for (const source of sources) {
    for (const link of source.links ?? []) add(link, source.method === "linkedin-public" ? 100 : 65);
    if (source.method === "github-api" || source.method === "github-public") {
      try {
        const value = JSON.parse(source.text);
        for (const item of Array.isArray(value) ? value : [value]) {
          if (!item || typeof item !== "object") continue;
          for (const [field, score] of [["blog", 100], ["homepage", 90]] as const) {
            const value = item[field];
            if (typeof value !== "string" || !value.trim()) continue;
            add(/^https?:\/\//i.test(value) ? value : "https://" + value, score);
          }
        }
      } catch { /* Other structured sources remain available. */ }
    }
    if (source.method === "github-file") {
      for (const match of source.text.matchAll(/https:\/\/[^\s<>"'\]\)]+/g)) {
        const url = publicUrl(match[0]);
        if (url && !/(?:^|\.)github\.com$/.test(new URL(url).hostname)) add(url, /(?:^|\/)readme(?:\.[^/]+)?$/i.test(source.title) ? 40 : 20);
      }
    }
  }
  return [...ranked].sort((a, b) => b[1] - a[1]).map(([url]) => url);
}

export async function discover(raw: DiscoveryInputs, signal: AbortSignal, onEvent?: Report): Promise<DiscoveryResult> {
  const inputs = validateInputs(raw);
  const started = Date.now();
  const events: DiscoveryResult["events"] = [];
  const report: Report = (stage, message, details) => { events.push({ stage, message, elapsedMs: Date.now() - started, details }); onEvent?.(stage, message, details); };
  report("discovery.started", "Discovering public professional content.", { inputs });
  const githubSignal = AbortSignal.any([signal, AbortSignal.timeout(160_000)]);
  const webSignal = AbortSignal.any([signal, AbortSignal.timeout(100_000)]);
  const [github, web, linkedin] = await Promise.all([githubDiscovery(inputs.github, report, githubSignal), webDiscovery(inputs, report, webSignal), linkedinDiscovery(inputs.linkedin, report, webSignal)]);
  let sources = mergeSources([...github, ...linkedin, ...web]);
  if (!inputs.github && !signal.aborted) {
    // Only follow explicitly cited GitHub profiles, never name-based guesses.
    const linked = sources.flatMap(source => [source.url, ...(source.links ?? [])]).find(url => githubLogin(url));
    if (linked) {
      report("discovery.github-found", "Found a GitHub profile through cited web evidence.", { url: linked });
      sources = mergeSources([...sources, ...await githubDiscovery(linked, report, AbortSignal.any([signal, AbortSignal.timeout(70_000)]))]);
    }
  }
  const related = rankRelatedSources(sources, inputs);
  if (related.length && !signal.aborted) {
    sources = mergeSources([...sources, ...await webDiscovery(inputs, report, AbortSignal.any([signal, AbortSignal.timeout(70_000)]), related.slice(0, 18))]);
  }
  // Uniform per-source projection keeps all retained sources available while
  // bounding HTTP bodies and the model's input context. Full raw files are not persisted.
  let remaining = 1_500_000;
  sources = sources.map(source => {
    const text = source.text.slice(0, Math.min(10_000, remaining));
    remaining -= text.length;
    return { ...source, text };
  }).filter(source => source.text.length > 0);
  report("discovery.completed", `Collected ${sources.length} sources.`, { sources: sources.length, characters: 1_500_000 - remaining });
  return { inputs, sources, events };
}
