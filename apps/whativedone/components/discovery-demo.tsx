"use client";
import { useEffect, useRef, useState } from "react";
import type { DiscoveryEvent, DiscoveryResult } from "@/lib/discovery/types";
import type { PortfolioContext } from "@/lib/portfolio-context";
import { PortfolioPrototype } from "./portfolio-prototype";

type Demo = { context: PortfolioContext; token: string };
export function DiscoveryDemo() {
  const [github, setGithub] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [events, setEvents] = useState<DiscoveryEvent[]>([]);
  const [demo, setDemo] = useState<Demo | null>(null);
  const [collected, setCollected] = useState(0);
  const controller = useRef<AbortController | null>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const githubInput = useRef<HTMLInputElement>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => { if (demo) resultHeading.current?.focus(); }, [demo]);

  async function start(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const abort = new AbortController();
    controller.current = abort;
    const started = Date.now();
    setBusy(true); setError(""); setEvents([]); setCollected(0); setStatus("Starting discovery…");
    try {
      const response = await fetch("/api/discover", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ github, linkedin }), signal: abort.signal });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || "Discovery could not start.");
      }
      const reader = response.body?.getReader();
      if (!reader) throw new Error("Discovery did not return a stream.");
      let discovery: DiscoveryResult | undefined;
      const decoder = new TextDecoder();
      let pending = "";
      function consume(line: string) {
        if (!line.trim()) return;
        const item = JSON.parse(line);
        if (item.type === "progress") {
          setStatus(item.message);
          setEvents(current => [...current, { stage: item.stage, message: item.message, details: item.details, elapsedMs: Date.now() - started }]);
        } else if (item.type === "result") discovery = item.result;
        else if (item.type === "error") throw new Error(item.message);
      }
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          pending += decoder.decode(value, { stream: true });
          const lines = pending.split("\n"); pending = lines.pop() || "";
          for (const line of lines) consume(line);
        }
        consume(pending + decoder.decode());
      } finally { reader.releaseLock(); }
      if (!discovery) throw new Error("The discovery connection ended before delivering evidence. Try again.");
      setCollected(discovery.sources.length);
      setStatus("Building your personalized portfolio…");
      const portfolio = await fetch("/api/portfolio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(discovery), signal: abort.signal });
      const body = await portfolio.json();
      if (!portfolio.ok) throw new Error(body.error || "The portfolio could not be prepared.");
      setDemo({ context: body.context, token: body.token });
      const discoveryElapsed = discovery.events.at(-1)?.elapsedMs ?? 0;
      setEvents(body.events.map((item: DiscoveryEvent) => item.stage.startsWith("transform.") ? { ...item, elapsedMs: item.elapsedMs + discoveryElapsed } : item));
      const limited = body.events.some((item: DiscoveryEvent) => item.stage === "web.unavailable" || item.stage === "web.search-unavailable" || item.stage === "transform.partial");
      setStatus(discovery.sources.length ? `${limited ? "Partial discovery." : "Ready."} Discovered ${discovery.sources.length} sources in ${Math.round((Date.now() - started) / 1000)} seconds.` : "No accessible professional content was found. Try adding another profile URL.");
    } catch (failure) {
      if (abort.signal.aborted) setStatus("Discovery stopped.");
      else { setError(failure instanceof Error ? failure.message : "Discovery could not finish."); setStatus(""); }
    } finally { setBusy(false); }
  }

  return <>
    {!demo ? <main data-slot="discovery-entry">
      <h1>whativedone</h1>
      <p>See your experience as a conversational portfolio.</p>
      <p>Enter either profile, or both. We’ll explore your public work and related professional sources.</p>
      <form onSubmit={start} data-slot="discovery-form">
        <p><label htmlFor="github">GitHub profile URL</label><br /><input ref={githubInput} id="github" type="url" placeholder="https://github.com/username" value={github} onChange={event => setGithub(event.target.value)} disabled={busy} autoComplete="url" /></p>
        <p><label htmlFor="linkedin">LinkedIn profile URL</label><br /><input id="linkedin" type="url" placeholder="https://www.linkedin.com/in/username" value={linkedin} onChange={event => setLinkedin(event.target.value)} disabled={busy} autoComplete="url" /></p>
        <button disabled={busy || (!github.trim() && !linkedin.trim())} type="submit">{busy ? "Discovering…" : "Explore my portfolio"}</button>
        {busy && <button type="button" onClick={() => controller.current?.abort()}>Stop discovery</button>}
      </form>
      <p>No sign-in. This demo resets when you refresh. Discovery can take several minutes.</p>
    </main> : <section data-slot="demo-status" aria-label="Your demo">
      <h2 ref={resultHeading} tabIndex={-1}>{demo.context.subjectName}</h2>
      <button type="button" onClick={() => { setDemo(null); setStatus(""); setEvents([]); setError(""); requestAnimationFrame(() => githubInput.current?.focus()); }}>Try another profile</button>
    </section>}
    <p role="status" aria-live="polite" data-slot="discovery-status">{status}</p>
    {error && <p role="alert">{error}</p>}
    {events.length > 0 && <details data-slot="discovery-diagnostics"><summary>Discovery details{collected ? ` · ${collected} sources` : ""}</summary>
      <ol>{events.map((event, index) => <li key={index}><p>{Math.round(event.elapsedMs / 1000)}s · {event.message}</p>{event.details !== undefined && <pre>{JSON.stringify(event.details, null, 2)}</pre>}</li>)}</ol>
    </details>}
    {demo && <>
      <details data-slot="discovered-sources"><summary>Sources · {demo.context.sources.length}</summary><ul>{demo.context.sources.map(source => <li key={source.id}><a href={source.url}>{source.title}</a><small> · {source.method}</small><details><summary>Evidence</summary><pre>{source.text}</pre></details></li>)}</ul></details>
      {demo.context.sources.length > 0 && <PortfolioPrototype context={demo.context} token={demo.token} />}
    </>}
  </>;
}
