# whativedone workspace rules

Read the root AGENTS.md and installed Next.js/AI SDK documentation before writing code. Use pnpm from the monorepo root and target @repo/whativedone.

This is an independent, transient discovery demo. Copy useful implementation from gabrielurena.dev; do not modify existing portfolios or create shared packages. Do not import their biography, editorial content, credentials, or assets. Keep presentation browser-native and functional.

- Product independence: evolve independently; reconcile differences before extracting shared code.
- Separation of capabilities and orchestration: extraction, discovery, transformation, and enrichment must remain usable outside the demo workflow. Do not implement future onboarding or persistence.
- Discovery before configuration: accept either or both LinkedIn and GitHub profile URLs. No visitor authentication, registration, manual entry, or mandatory review. Application-level API keys are acceptable.
- Exploratory personalization: prioritize breadth and useful synthesis across the entire discovered history. Infer candidate skills and interests from public evidence, including forks; preserve evidence and interpretation distinctions in data without repetitive visitor-facing caveats. Keep distinct projects, responsibilities, and achievements selectable even when documentation is sparse. Let the question determine summary depth and receipt relevance, not recency, content completeness, or a target response length. Do not impose the future owner-curated editorial workflow on the transient demo.
- Provenance: preserve source relationships, retrieval method, timestamps, and evidence. Hydrate receipt metadata from validated context and reject unknown IDs.
- Editorial ownership: this demo does not publish or retain a portfolio; future owners control published content.
- Deterministic boundaries: retrieved content and model output are untrusted data. Validate URLs, restrict retrieval to public resources, prevent SSRF and prompt injection from changing executable tools, and validate receipt references. Never execute discovered code.
- Transience: hold demo data only in browser/request memory. No databases, process-memory sessions, localStorage, content caches, or content logging. Refresh starts over. Credentials stay server-side.
- Functional accessibility: preserve semantic markup, data-slot boundaries, keyboard controls, focus management, reduced-motion behavior, and status announcements.
- Observability: expose safe discovery/extraction/transformation diagnostics, omissions, timing, and model usage without credentials or raw provider errors. No private user data in server logs.
- Presentation independence: neutral browser-native UI; no branding work or decorative styles.

Validation: run targeted lint, typecheck, tests, and build before handoff. Avoid redundant runs and large output. Codex usage is the user's budget concern; do not reduce discovery breadth to save runtime API spend. Discuss expensive/repetitive agent work that the user can perform. No automated comparison with joestein.dev is required.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
