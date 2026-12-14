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
  const related = new Set<string>();
  for (const source of sources) {
    for (const link of source.links ?? []) { const safe = publicUrl(link); if (safe) related.add(safe); }
    if (source.method === "github-api" || source.method === "github-public") {
      try {
        const value = JSON.parse(source.text);
        for (const item of Array.isArray(value) ? value : [value]) {
          for (let url of [item.blog, item.homepage]) {
            if (typeof url !== "string" || !url.trim()) continue;
            if (!url.startsWith("http")) url = `https://${url}`;
            const safe = publicUrl(url);
            if (safe) related.add(safe);
          }
        }
      } catch { /* The source remains usable even if the inventory was truncated. */ }
    }
    if (source.method === "github-file") {
      for (const match of source.text.matchAll(/https:\/\/[^\s<>"'\]\)]+/g)) {
        const url = publicUrl(match[0]);
        if (url && !/\.(?:png|jpe?g|svg|gif|webp)(?:\?|$)/i.test(url) && !/githubusercontent\.com|shields\.io|github\.com/.test(new URL(url).hostname)) related.add(url);
      }
    }
  }
  if (related.size && !signal.aborted) {
    sources = mergeSources([...sources, ...await webDiscovery(inputs, report, AbortSignal.any([signal, AbortSignal.timeout(70_000)]), [...related].slice(0, 18))]);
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
