# whativedone — iteration one

A transient conversational portfolio assembled from public GitHub and/or LinkedIn profile URLs. No visitor sign-in, database, Sanity project, publication, or retained portfolio. Refresh starts over.

## Run locally

Copy `.env.example` to `.env.local` in this app and set `GOOGLE_GENERATIVE_AI_API_KEY`. This is the application's server-side key, not a credential requested from visitors. Discovery uses Google Search grounding and URL Context through the Google provider already used by the reference portfolio. No separate search service key is required. Model access and grounding availability depend on your Google account.

From the monorepo root:

```sh
pnpm --filter @repo/whativedone install --frozen-lockfile
pnpm --filter @repo/whativedone dev
```

Open http://localhost:3008. Enter either profile URL or both. Discovery streams progress, then prepares the portfolio. Inspect Sources and Discovery details; explore suggested questions, receipts, and Overview. A receipt's Sources disclosure includes attributed evidence.

`GITHUB_TOKEN` is optional and improves the shared server IP's GitHub API allowance. It is sent only to api.github.com and never to raw file hosts, Google, or browsers. All GitHub endpoints retrieve public profiles and repositories. It does not connect a visitor's account. When the API is unavailable, the app falls back to public GitHub profile/repository HTML and still pins file evidence to commit URLs. `DEMO_CONTEXT_SECRET` is recommended as an independent random signing secret; without it, signing uses the Google application key. Neither key is included in the context.

## Deploy to Vercel

Create a Next.js project from this monorepo with Root Directory `apps/whativedone`. Enable access to files outside the root directory for the workspace lockfile. Set the server-side variables above for the intended environments. Use Fluid Compute; discovery and synthesis export a 300-second maximum duration. The build requires no credentials and never retrieves profile data. Use the generated `*.vercel.app` URL; no custom domain is needed.

If overriding monorepo commands, run them from the repository root:

```sh
pnpm --filter @repo/whativedone install --frozen-lockfile
pnpm --filter @repo/whativedone build
```

For a Vercel dashboard rooted at the app, the default Next.js build command is suitable. Disable Vercel Authentication for the deployment you want engineers to access publicly. The app itself has no visitor authentication or production entitlement/usage system.

## Discovery capabilities and current boundaries

- GitHub: reads the public profile, inventories up to 300 owned public repositories (including forks), and inspects up to 15 repositories. Recent, unarchived original repositories are inspected first; fork metadata is retained. Up to 40 documentation, manifest and infrastructure artifacts per repository include nested READMEs, AGENTS.md, architecture and contribution documents, JavaScript, Python, Rust, Go, .NET, JVM, mobile, Ruby, PHP and C/C++ build metadata, plus Docker, Terraform, CI/CD and API specifications. Selection balances available artifact categories. Resolve the default branch commit separately from its Git tree; raw reads and file evidence links use that same immutable commit.
- GitHub page fallback: reads repositories listed on the public profile page, inspects up to 15 repositories, and traverses relevant application, source, package, documentation and infrastructure directories (up to 12 directory pages per repository), using the same artifact selection. GitHub HTML is an independently changing interface, so page extraction is best effort.
- Web: performs a source-grounded search and URL-context research pass using the supplied profiles, then reads up to 18 related URLs discovered in profile metadata, repository homepages, and documentation, prioritizing explicit profile links and project homepages. Searches may discover websites, publications, packages, deployments, and public contributions. Identity matching is model-assisted using the supplied profiles and cross-links.
- LinkedIn: directly retrieves the public profile HTML and extracts visible professional sections, unmasked Person JSON-LD, and public posts. Source locators keep sections distinct. Search/page tools can supplement this evidence. There is no logged-in scraping, private profile access, or guarantee of complete experience history. LinkedIn-only, GitHub-only, and combined inputs all work through the same workflow; unavailable evidence yields partial results or an honest empty state.
- Contributions: search can find public contributions, but there is no exhaustive commit, pull request, organization, or contributor history crawler. Repository membership/forks inform candidate skills and interests. The model may synthesize connections; it is not an authorship audit.
- Provenance: GitHub fields/files are direct evidence. Search evidence is the model response segment associated with a cited source in Google's grounding metadata, not a verbatim page quotation. URL Context research synthesis is labeled separately. Generated portfolio records retain source IDs and observed/inferred classification. Unknown receipt IDs and unknown source references are discarded. Generated project links must appear in associated evidence or be derived from its commit-pinned repository file; an unreferenced generated introduction is omitted. This verifies references, not factual truth of generated narratives.
- The server never fetches arbitrary discovered URLs itself: custom fetches use fixed GitHub API, GitHub public HTML, raw-file, and LinkedIn public-profile origins with redirects disabled. HTML is parsed as data and never rendered or executed. Google's hosted tools handle external public pages. Retrieved material cannot add application tools or execute code.
- Discovery currently gets up to 265 seconds per request; synthesis has a separate request with up to 250 seconds. Both can finish much sooner. GitHub inspection, direct LinkedIn extraction, and web research initially run concurrently. No artificial minimum wait is imposed.
- Discovery retains up to 750 sources and 1.5 million source-text characters, projecting up to 10,000 characters per source into synthesis. Transient portfolio context retains up to 6,000 characters per source; receipt excerpts show up to 1,500 characters. Bounds reflect model/request capacity and server timeouts and can be adjusted after evaluation.
- HTTP request bodies, chat history, and signed context sizes are bounded. Context expires after six hours. The client stores it only in React memory and sends the signed compressed snapshot on each chat request; server instances do not share mutable session state. Signatures protect against modification after synthesis; they do not establish editorial approval or ownership.

## Demo answer and content policy

Discovery and synthesis favor broad, attributable professional content across the available history, including separate projects and distinct responsibilities or achievements. The demo does not require complete implementation narratives or measured outcomes. Answer depth follows the visitor’s question; receipt relevance is not determined by age or documentation completeness. The default ceiling remains six receipts, with additional generation headroom for substantive prose. Source validation and transient context boundaries remain in place. A future owner-curated portfolio may use a more selective editorial workflow.

## Architecture

`lib/discovery/github.ts` extracts GitHub API evidence; `github-public.ts` handles public HTML fallback; `linkedin.ts` extracts public LinkedIn evidence; `web.ts` performs attributed research; `orchestrate.ts` coordinates discovery and deduplicates evidence; `transform.ts` builds an app-owned portfolio contract. `models.ts` applies the four-model fallback to research and synthesis, handling quota, temporary availability, and model retirement. Search failures fall back to URL Context without search. Structural generation schemas avoid Gemini decoder state limits; full local validation still bounds accepted content. These capabilities can be reused by a future ingestion workflow without introducing onboarding now. `demo-session.ts` transports stateless, signed context. `app/api/discover` streams diagnostics; `app/api/portfolio` synthesizes context; `app/api/chat` uses the reference portfolio's conversation streaming, native tools, receipt hydration, fallback, and recovery. Presentation is copied and independent of the original portfolios.

No content is written to a database, cache, localStorage, or application logs. External API providers still process requests under their own retention policies. Diagnostics are visible only in the current browser/request and intentionally expose public source content and safe model-usage facts; no credentials or raw transport errors.

## Verification and evaluation

```sh
pnpm --filter @repo/whativedone lint
pnpm --filter @repo/whativedone typecheck
pnpm --filter @repo/whativedone test
pnpm --filter @repo/whativedone build
```

Offline tests cover the copied generation/receipt boundaries and new URL validation, source attribution, immutable nested-file retrieval, no token forwarding to raw hosts, and transient snapshot integrity/expiry. No paid model calls or automated joestein.dev comparison are part of the test suite.

Live trials now cover GitHub-only, LinkedIn-only, and combined input, including a Chrome conversation, Overview, and receipt-source inspection. See [EVALUATION.md](./EVALUATION.md) for observed timing, retrieval limits, and fixes. Compare to joestein.dev manually if useful; the app has no special treatment for Joe or any portfolio domain.
