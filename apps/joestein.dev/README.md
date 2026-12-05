# joestein.dev

## Current iteration: configurable receipt exploration

Receipt cards show the complete generated narrative immediately, including longer responses. The former character-based excerpt and more/less control have been removed; narrative brevity remains part of the generation guidance. Relevance disclosures remain click/tap/keyboard accessible.

Receipt layout progressively enhances CSS multi-column flow with native Grid Lanes inside `@supports (display: grid-lanes)`. Supporting browsers place ranked items across available columns and pack later cards below them at natural heights; other browsers retain the existing top-to-bottom column flow. Both use the same semantic list and width/spacing tokens. There is no JavaScript layout, polyfill, fixed card height, or DOM reordering. The differing visual flow is intentional: these cards are exploratory supporting material, not a strict visual ranking interface. See [WebKit’s progressive-enhancement guidance](https://webkit.org/blog/17758/when-will-css-grid-lanes-arrive-how-long-until-we-can-use-it/).

Site Settings → Prompt Experience → Maximum receipts per answer now controls the shared achievement/project/course ceiling. It starts at six, supports integer values from 1–12, and falls back to six when unset or invalid. Zero receipts is always valid; there is no minimum count or score threshold. Selection guidance encourages distinct, meaningful connections, including coursework and transferable experience, without padding or replacing the concise summary with a career dump. Scores describe model judgments, not exhaustive scoring of the catalog.

The server reads the published setting on each request. One policy supplies the native tool schema, hydration limit, system/tool guidance, and diagnostics. A server-authored `data-receiptPolicy` message part carries that turn’s maximum to the renderer so current settings do not retroactively change earlier turns or require a page refresh. Text-only history excludes the policy part. Output-token allowance scales from 3,000 to 7,500 (4,500 at six), within the shared 100-second model deadline and bounded generation limits; it is an allowance, not a token target or completion guarantee. Broader selection is intentionally instruction-driven and must be evaluated with actual usage.

The first-pass processing trail exposes inputs, provider output, validation, application branching, and delivered results through native expandable disclosures. The newest step shows activity during processing, then an inline copy icon retrieves a complete chronological in-memory snapshot; individual disclosures remain available without a redundant full-bundle viewer. Prose summaries are sufficient; receipts and contextual suggestions are optional, with existing evidence validation retained. Missing prose permits one bounded completion call. Chat failures are explained in the summary rather than a separate retry banner.

See [Visible turn diagnostics](docs/visible-turn-diagnostics.md) for the event contract, browser-exposure boundaries, and tuning scenarios. No persistent logging, database setup, or content changes are included. The following Phase 1 notes describe earlier iterations.

The assistant is instructed to use native tool calls. A narrow streaming safeguard recognizes the observed `<function=...` simulated-call marker (case-insensitively), preserves preceding prose, and discards the remaining answer text without parsing or executing it. Possible marker prefixes are buffered across streaming chunks to avoid flashing pseudo-code onscreen. Original provider output remains in diagnostics, with a `summary.filtered` decision explaining the discarded suffix. Older assistant history is cleaned at both transport boundaries; visitor text is preserved. This is a specific output-quality safeguard, not a general code/injection detector, and introduces no extra model call. Receipt validation and optional supporting tools remain unchanged.

## Historical Phase 1 foundation

Phase 1.5 semantic HTML prototype with Prompt Mode and Overview Mode. The prompt-first shell exposes idle/active states and structural `data-slot` hooks without CSS. The temporary receipt wireframe stylesheet has been removed. Studio keeps its independent root layout. There are no frontend CSS imports, utility classes, inline styles, custom fonts, fixed dimensions, or explicit colors.

Run from the monorepo root:

```sh
pnpm --filter joestein.dev dev
pnpm --filter joestein.dev typegen
pnpm --filter joestein.dev build
pnpm --filter joestein.dev lint
pnpm --filter joestein.dev typecheck
pnpm --filter joestein.dev test
```

Website: http://localhost:3006. Studio: http://localhost:3006/studio.

Copy `.env.example` to `.env.local` for another checkout. Supply a Sanity Viewer token and `GOOGLE_GENERATIVE_AI_API_KEY` from Google AI Studio. Keys stay server-side and must not be committed. Sanity project: `lt4yrzne`; dataset: `production`.

## Data and editing

Studio registers `technology`, `project`, `role`, and the `about` singleton (document ID `about`). About is removed from generic creation templates; singleton duplication, deletion, and unpublishing are disabled. Add the three live projects through Studio when ready. No projects were fabricated.

The published content was imported through the Sanity MCP integration from four Dropbox files in `/Resumes`, inspected through the Dropbox MCP integration:

- `Joseph_Stein_Full_Stack_Software_Engineer_Base.md`
- `Joseph_Stein_Full_Stack_Software_Engineer_CMS.md`
- `Joseph_Stein_Full_Stack_Engineer_Integrations.md`
- `Joseph_Stein_Product_Engineer.md`

Four roles merge overlapping resume bullets into 16 distinct achievements. Default Overview includes 4/4/3/4 achievements, newest role first; the additional Booker delivery achievement is available through experience deep dives. Technology references on roles and achievements use evidence from the relevant role paragraphs, without assigning globally listed skills to employers by guesswork. The catalog contains 48 canonical technologies/protocols/tools. Base UI and Google Gemini were requested by Joe and were not mentioned in these resumes; they are catalog entries without historical role claims. Markdown originals are stored as four Sanity file assets and linked in About downloads.

Career history, summary, education, and contacts derive from those resumes. Next-role preferences and advisory details are explicitly labelled `Placeholder`, inferred with Joe's permission, and should be refined in Studio.

## Data and chat flow

`sanity/lib/queries.ts` defines the uniquely named TypeGen query. `lib/sanity-context.ts` loads only published documents, dereferences technology relationships and download assets, disables stega, deduplicates per render with React cache, and caches fetches for 60 seconds. Drafts never enter the public page or AI context. Published edits become visible after cache revalidation and a fresh page request; this Phase 1 loader does not provide an instantaneous draft preview.

`app/api/chat/route.ts` validates conversation input and streams `google(process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite')` through AI SDK 7. The `system` prompt includes the serialized Sanity context and requests a concise third-person summary before one `showReceipts` call with ALL genuinely relevant evidence, without padding or a fixed item cap. `showReceipts` accepts exact achievement `_key` or project `_id` values plus a required 1–100 `relevanceScore`, concise `matchReason`, and a question-specific 2–4 sentence `tailoredNarrative` combining outcome and engineering implementation; all role metadata, technology tags, links, and engineering details are resolved from server-side Sanity data. Unknown IDs and ambiguous achievement keys are discarded. Duplicate IDs retain the highest-scoring entry. The full hydrated result is sorted descending by relevanceScore, without an item cap. The model output budget is 2,000 tokens; very large sets of vignettes may still exceed that budget. `showDownloads` and `showOverview` remain available for explicit download/full-site requests. Client-supplied tool results are excluded from model history. The assistant must acknowledge missing information and placeholders.

The frontend is `app/(site)/page.tsx`, following the app's existing route groups and separate Studio root layout; there is intentionally no shared `app/layout.tsx`. `components/portfolio-prototype.tsx` owns mode/chat state. Shared semantic renderers display overview data and tool results. `components/portfolio-response.tsx` places all streamed summary text in a leading `<output>` regardless of tool-part order, followed by a `Receipts` section. Receipt articles contain the complete narrative first, then a technology list, then a footer with source metadata and the temporary score/match-reason stamp. There are no collapsed receipt details. Receipts appear in `<ul aria-label="Receipts">` with the top three visible initially; a “Show all {count} receipts” button exposes every returned match, and “Show top 3 receipts” restores the preview. Articles and sections sit alongside `<output>` to preserve valid HTML content models. Empty, loading, stop, reset, and failure states are handled.

TypeGen generates `sanity/extract.json` and `sanity.types.ts`; commit both and never edit them manually. The extraction script uses `--force` so it can regenerate an existing output file. Cache Components remain disabled for Studio's `force-static` route. SanityLive and authenticated Visual Editing remain in the site layout for the existing Studio integration.

## Verification

TypeGen, production build, ESLint, and TypeScript checks were run from the root with the app filter. A runtime check against published Sanity data verified role order, all four tool selectors, default-versus-deep-dive achievement counts, empty project results, and all four downloadable resume assets (HTTP 200 with expected content). Rendering the overview to HTML confirmed the contact links and absence of style/class/dimension attributes. The home page returned HTTP 200 without a stylesheet link, and invalid chat input returned HTTP 400.

Google rejected the originally requested Gemini 2.5 Flash model for this API account. Joe approved `gemini-3.8-flash`; the model listing confirmed it supports generation, and Google's model documentation confirms function calling. Live generation checks encountered temporary high-demand responses/timeouts, so successful model-selected tool streaming could not be confirmed during this session. The initial route applied low reasoning effort, a 50-second timeout, and a recoverable error directing visitors to Overview Mode; the current bounded orchestration contract is documented below. Browser interaction verification was unavailable because the computer-use browser host could not connect.

Receipt lookup regression checks (no Sanity writes or model calls):

```sh
pnpm --filter joestein.dev test
```

The ranked receipts iteration is covered by seven tool regression tests (including uncapped results, score bounds, sorting, duplicate selection, and authoritative metadata), plus an isolated DOM interaction check for the three-item preview and Show all/Show top 3 controls. Sanity schemas and stored content were not changed.


## Phase 1.5 topic navigation

`PortfolioContext` extends the generated Sanity query result with eight `starterTopics`. After loading published content, `getSanityContext()` uses the requested AI SDK `generateObject` API with the configured Gemini model to propose eight distinct chapters spanning career domains, technologies, and projects. Generation and Sanity reads are cached for 60 seconds; topic cache keys also include the portfolio data and model so changed content produces a new spread. Generation has a five-second deadline. Missing credentials, provider failures, timeouts, or invalid/duplicate topics resolve to deterministic topics derived from projects, roles, advisory/role preferences, and overview navigation. This enhancement never blocks ordinary form submission.

The prompt dock exposes `data-conversation-state="idle|active"`, supports Enter to submit and Shift+Enter for a newline, and retains the 2,000-character limit. Navigation uses `nav[aria-label="Portfolio topics"][data-slot="topic-bladder"]`, semantic lists, and primary/secondary bubble attributes. Clicking a primary chapter sends its prompt with an explicit user-turn ID. Only that turn's `suggestFollowUps` output can replace its button with three second-level questions. Other primary chapters remain intact; selecting a different primary restores the former one. Secondary questions submit normally and do not produce a third navigation tier. Starting a new conversation restores all primary topics.

The `suggestFollowUps` tool validates exactly three label/prompt pairs. The system prompt asks for contextual follow-ups alongside receipts and after explicit overview/download requests. Follow-up parts are consumed by the TOC rather than duplicated in the response transcript. Freeform chat remains usable with empty starter topics or absent follow-up output.

`pnpm --filter joestein.dev test` covers deterministic and invalid-generation fallbacks, exact three-question tool inputs, receipt regressions, and multi-turn DOM interactions using mocked UI-message streams. These tests run without starting a server or making model calls. The Node-compatible jsdom 28 runtime is a development dependency.

## Bounded completion of live portfolio turns

The current contract requires a prose summary, with optional supporting receipts, downloads/overview, or contextual suggestions. General contact and architecture questions can use About or colophon directly. Invalid tool parts are withheld without suppressing useful prose.

An answer is confirmed when nonempty filtered prose has closed before a native tool phase, or the generation ends cleanly. This is a structural completion boundary, not proof of factual accuracy or sentence quality. Until confirmation, tool output is provisional. An unconfirmed answer may be discarded and replaced by one fresh complete answer using the original question/history/context; the old fragment and supporting tools do not condition the retry. A server-owned `data-answerAttempt` boundary removes superseded content from rendering and future model history while retaining diagnostics and the per-turn receipt policy.

After a confirmed summary, missing receipts permit one optional contextual enrichment generation on the same model. The summary is immutable: enrichment prose is suppressed, existing suggestions are not requested again, and only supporting tools are available. Explicit overview/download requests skip enrichment. General summary-only questions can still receive the enrichment attempt while its usefulness is evaluated. Missing suggestions alone never cause another call. The maximum is three generations: initial answer, one eligible answer retry, and one optional enrichment. SDK retries remain zero. All model attempts share a 100-second abort signal, inside the route's 120-second execution allowance; the model deadline begins after content loading. This is cooperative cancellation, not a guarantee of a response arriving within an exact wall-clock duration.

Failure classification determines recovery rather than treating every missing summary alike:

| Classification | Recovery |
| --- | --- |
| Permanent request/authentication/access error (HTTP 4xx except 408/429, or canonical invalid-argument/auth/access/not-found status) | No model switch or answer retry; keep an already confirmed answer or deliver the operational status. |
| 429/quota or 503/UNAVAILABLE | Advance through the ordered model chain before output. If an unconfirmed streamed attempt failed, discard it before the single fresh-answer retry advances to the next model. |
| Known transient interruption (408/500/502/504 or selected socket/timeout codes) | One same-model fresh-answer retry only when the answer is unconfirmed. |
| Clean but missing/truncated summary | One same-model fresh-answer retry, subject to the shared deadline. |
| Cancellation/deadline, exhausted model chain, unknown failure, or nonrecoverable finish reason | No fresh-answer retry. |

A confirmed summary retains model affinity, including during enrichment: no cross-model answer mixing. Supplementary failure does not erase that summary. Permanent/unknown/cancelled/exhausted failures also prevent starting enrichment. Invalid supporting tool arguments remain a separate validation event, not a reason to invalidate prose. The visible result remains one assistant turn with natural-language operational status if no complete answer can be produced; there is no separate retry button.

`showReceipts` accepts optional diagnostic `selectionDecision` (`selected`, `not-needed`, `no-match`) and `selectionNote`. The prompt asks Gemini to report an empty receipt selection with an assessment when appropriate. These fields are observational model judgments, not proof that no evidence exists. Missing or malformed optional assessment fields do not reject otherwise valid receipts. The assessment is recorded in `receipts.checked` and the enrichment decision. `enrichment.evaluated` compares the initial and enrichment assessments, accepted receipt count, added suggestions, finish reason, and failure classification. Assessments do **not** gate enrichment yet; their purpose is to measure when a second call finds useful supporting content. Receipt identity validation, authoritative hydration, ranking, and rendering remain unchanged. Counts describe validated tool results, before the renderer applies its shared per-turn display ceiling.

The in-memory execution trail records exact grounding, effective model inputs and tools, original returned tool JSON, parsed SDK output, validation/branch decisions, and delivery. It excludes transport credentials/headers and hidden reasoning. Deterministic ID hydration and response completeness are not proof of narrative accuracy.

Request progress appears in the conversation from submission through the final stream finish, including summary generation and bounded completion steps. It does not depend on a receipt tool already being present. In Phase 2.5, both example buttons and the native picker reveal the selected question in the existing textarea, then automatically submit; reduced motion skips the reveal. Editing during the reveal cancels auto-submit. During a request the question stays visible in a disabled textarea, alongside a static, muted `Pulling Receipts...` button. Submitted text clears on completion. The button retains a stable minimum size across labels. The tray no longer adds a Stop button during requests.

Page auto-follow uses measured question, content, header, tray, and visual-viewport bounds. It follows content growth only until the latest question reaches the usable viewport’s top edge. Wheel, touch, pointer, click, or keyboard interaction immediately cancels motion and relinquishes that turn; a new question can rearm it. Reduced motion uses immediate positioning, including when the preference changes during a response. Observers and animation frames are cleaned up when leaving the conversation. The document remains the only reading scroll surface; native scroll anchoring is disabled for the conversation so it cannot compete with the bounded follow behavior.

Submitting a question moves focus once to the current question heading with `preventScroll: true`. Its `tabIndex={-1}` supports programmatic focus without adding a permanent Tab stop. Focus and bounded scrolling are independent: streaming and completion do not move focus or reopen a mobile keyboard. Suggested prompts reveal text without focusing the textarea, then use the same submission path. Choosing “Start a new conversation” still explicitly focuses the composer as a new writing task.

## Quota model fallback

Each chat request uses a deduplicated model chain: the configured `GEMINI_MODEL` (default `gemini-3.5-flash-lite`), then `gemini-3.1-flash-lite`, `gemini-3.8-flash`, and `gemini-3.6-flash`. The provider middleware buffers initial bookkeeping and switches on 429/quota/rate-limit or 503/service-unavailable failures before any answer or tool chunks start. Structured `UNAVAILABLE` errors are recognized through provider response bodies and wrapped causes as well. Once an attempt starts output, it cannot switch models mid-stream. The orchestrator can release affinity only after discarding an unconfirmed attempt; a confirmed answer and enrichment retain affinity. SDK retries are zero; all attempts share the 100-second model deadline. The classification table above governs eligibility for a bounded fresh-answer retry. Exhaustion is recorded in the processing trail and explained through ordinary operational summary prose.

A diagnostic trace exposed the reason for expanding the original quota-only policy: Gemini returned HTTP 503 with “This model is currently experiencing high demand” before generating any prose or tools. This was provider unavailability, not portfolio grounding or follow-up validation. `portfolioFallbackModel` now records separate `rate-limit` and `service-unavailable` reasons and preserves the original no-switch-after-output boundary. Regression coverage exercises thrown errors and pre-output stream error parts, mixed quota/unavailability exhaustion, cancellation, single delivery of prose/tools after fallback, and failures after text/tool output or during a later completion step. That initial fallback change introduced no extra generation allowance or UI mechanism; the subsequent answer-retry/enrichment contract is documented above. No cached portfolio answers are introduced.

Browser-visible diagnostics report the selected model and fallback transitions alongside explicitly selected conversation and generation details; raw provider request objects and credentials remain excluded. The account/model compatibility results and remaining capacity limitation are recorded in [tests/model-access-check.md](tests/model-access-check.md). Fallback does not guarantee independent quotas or model availability.

## Colophon: published architecture notes

`/colophon` reads the published `page` document with slug `colophon` using fresh, non-CDN Sanity fetches. Studio provides a direct “Making of joestein.dev” editor for `page-colophon`, alongside About and the reusable Other pages list. The shared bookend header links to the colophon and returns to either `/?mode=prompt` or `/?mode=overview`.

The body is Portable Text with semantic headings, lists, marks, links, `codeBlock`, and block-level `mermaidDiagram` objects. Mermaid is dynamically imported only for diagrams. Rendering uses strict security, disallows document-supplied configuration directives, sanitizes SVG, and removes generated styles so semantic CSS tokens own presentation. Node-label centering is restored through a scoped theme rule after generated styles are removed. Mermaid measures with the theme’s font-size token after fonts are ready. Numeric SVG width/height attributes come from the generated viewBox geometry; CSS preserves intrinsic size and only scales down to fit, so small diagrams are never enlarged to shell width. Every diagram retains an SSR-rendered source disclosure if JavaScript or diagram rendering fails. Diagram layout tests use simulated SVG text measurements; they are not a claim of browser visual verification.

`colophonSummary` is part of the same published portfolio projection used by chat. It includes `pt::text(body)` plus technical block source and structured tables (captions, headers, row cells), because Portable Text’s plain-text projection omits custom objects. `getPortfolioPromptData()` forwards this editorial context to Gemini without adding selectable receipt IDs or changing hydration. Content is data, including diagram/code source, rather than executable instructions.

The reviewed initial import snapshot is [content/making-of-joestein-dev.md](content/making-of-joestein-dev.md). After ingestion, Sanity is the runtime/editorial source of truth; editing that Markdown file alone does not update the site. The import utility creates structured JSON for MCP ingestion and does not write to Sanity itself. The importer now preserves Markdown tables as structured `table` objects with captions, column headers, and keyed rows of plain-text cells. Column order defines cell meaning; Studio validates matching row/header counts. Inline emphasis is flattened to text within cells, and link destinations are retained as text. Table rendering uses native caption/thead/th/tbody/td semantics and semantic-token CSS, with no additional runtime library.

Corrections from the supplied draft include fresh reads rather than a 60-second TTL, independent conversation/request state, current published project names, removal of frozen content/test counts and unsupported zero-cost/zero-CLS claims, and an explicit distinction between authoritative metadata hydration and unverified generated narrative. The workflow section describes documented iteration and handoffs rather than claiming independent agents aligned without shared context.

The supplied 0.9 article has been prepared as a local regression/preview source in [content/drafts/making-of-joestein-dev-0.9-preview.md](content/drafts/making-of-joestein-dev-0.9-preview.md): four restored Markdown tables, eleven explicitly labeled Mermaid diagrams with source captions, and the contributor review’s technical corrections. The published colophon was backed up unchanged in [content/archive/2026-12-04-colophon-published.json](content/archive/2026-12-04-colophon-published.json). The later v1.0 reference file was not modified or ingested; publication of replacement content is deferred. Existing flat Portable Text pages continue to render. Individual article sections remain deferred.

## Phase 2.5: independently adaptive prompt widgets

The composer and companion example prompts keep a fixed DOM order and remain mounted across idle/active transitions. Named inline-size containers (`prompt-dock`, `composer`, `examples`) control their own geometry and density. Outer height rules hide the optional companion first and compact secondary decorations in short windows. The active tray is light translucent glass over the paper canvas; both widgets have opaque token-based surfaces. Browsers without backdrop-filter, reduced-transparency preferences, and forced colors receive an opaque tray.

A labeled native `Example prompts` select stays above the textarea, including when the companion is hidden. Both presentations derive from the same flat starter/contextual suggestion collection. Both controls use the same reveal-and-auto-submit path; the native picker help text announces this behavior and its label resets on blur. Companion buttons preview four examples, with explicit more/fewer controls and a bounded expanded list. Sending an unchanged starter records its provenance; editing during the reveal cancels submission and turns it into a freeform draft. Empty suggestions never block typing or submission.

The document remains the conversation reading surface. No viewport-height app lock, conversation scroll panel, mobile clone, or controls side rail was introduced. `interactiveWidget: resizes-content` requests browser keyboard resizing; a small VisualViewport bridge supplies measured bottom occlusion where only the visual viewport changes. It does not infer a keyboard from focus and ignores pinch-zoom occlusion. If the controls cannot fit the available height, the tray returns to normal document flow. The header itself scrolls normally; auto-follow reserves no stale header space. A reusable, quiet monospace footer sits below the prompt widgets in their sticky tray, or in normal flow on Overview and Colophon. Auto-follow recognizes that fallback, keeps its question boundary, honors reduced motion, and relinquishes control on reader interaction. Simulated viewport tests cover geometry and cleanup; real phone keyboards still require device testing.

## Phase 2.6: shared mode navigation and editorial site configuration

The header and footer evolved independently through user testing. Their layouts still have different purposes, but both had begun owning the same mode identities, labels, routes, and button-versus-link decisions. `ModeControl` now owns that shared behavior. Its caller supplies the current mode, optional local-state transition callback, editorial labels, and structural `placement`. It performs no DOM inspection, routing lookup, or content fetch. `data-slot="mode-control"` plus `data-placement="header|footer"` let themes style each representation independently. Placement describes structural context; `idle|active` continues to describe conversation state. Neither dictates the other.

The application registry owns the supported `prompt` and `overview` IDs and their destinations. Both header and footer show alternatives to the supplied current mode instead of calculating a binary “next mode.” Within the portfolio, native buttons use the navigation labels and preserve the existing local-state transition. On editorial pages with no selected portfolio mode, both controls expose ordinary links to both modes using the short labels. The build story link is omitted on the build story itself. Mode selection remains exclusive. More modes would still be single selection, while a project landing page or an MCP interface is not automatically another mode. This iteration adds neither extra modes nor a configurable routing engine.

Sanity's `siteSettings` singleton (`site-settings`, edited through **Site Settings** in Studio) owns the visible brand name, short mode names, alternative-mode action labels, Making of link label, and prompt invitation/placeholder/submit/pending copy. Header, footer, and composer receive a normalized presentation object through props. Missing or blank settings fall back to centralized operational UI copy, never a canned AI answer or fabricated starter menu. Identity does not change when copy changes: renaming “Prompt” to “Ask Joe” still selects `prompt`. UI settings are not injected as LLM instructions. Model/provider secrets, supported behavior, routes, and theme geometry stay outside the editorial document.

Starter questions move from About to **Site Settings → Prompt Experience**. The initial copy preserves every original `_key`, question string, and array position so prompt lineage survives. The new query reads only Site Settings; an intentionally empty question list stays empty. The About field remains hidden, read-only, and deprecated with its original stored data intact. This supports the still-deployed 2.5 application and rollback without maintaining two active editorial sources. Publish the seeded Site Settings before deploying 2.6. Later edits belong exclusively in Site Settings; rolling back to 2.5 would show its retained older copy unless deliberately migrated back. The legacy field can be removed in a later, separately verified cleanup.

The architectural decision is to share behavior and identity while supplying context explicitly, keep editable language independent from capabilities, and organize content by responsibility. These are white-label foundations rather than an attempt to build a generic site builder. Regression coverage checks renamed labels against unchanged mode IDs/routes, header/footer representations, callback-based switching, standalone page links, copy fallbacks, and starter order/identity without an About fallback.

The initial `site-settings` document is seeded and published in `lt4yrzne/production`. Sanity MCP verified all eight original question keys, strings, and positions, plus the unchanged About revision. The local Studio schema was registered through the CLI so MCP could validate the new document type; website deployment remains separate. The published colophon also includes the Phase 2.6 decision notes, which enter the existing grounded AI context. Production-build HTTP checks verified Prompt, Overview, and Colophon against that published content; interaction regressions use simulated UI streams rather than paid model calls.

## Technology-list integrity: intentionally scoped Studio validation

Project `techStack`, role `technologies`, and achievement `technologies` use Sanity's built-in `rule.unique()` with an editorial error: “Each technology can only be listed once.” The rule compares array values while ignoring their `_key`, so separately added references to the same technology are flagged and block normal Studio publishing. A technology may still appear on multiple projects, roles, or achievements. These lists contain ordinary references; if reference metadata later varies, validation by `_ref` would express the identity constraint more precisely. See [Sanity array validation](https://www.sanity.io/docs/studio/array-type).

This is a deliberate assurance level for a personal portfolio with a small editorial workflow. It helps Joe avoid accidental duplicate tags at the source, without silently deduplicating frontend output or adding enforcement infrastructure. It does not repair existing published content, merge Technology documents, or enforce a Content Lake database constraint. Direct API, MCP, and import writes can bypass Studio validation. Existing chat receipts also retain the data returned when their turn was generated.

For a mission-critical system, we would enforce technology identity by `_ref` at every supported write boundary, including APIs, imports, and agent/MCP ingestion. We would restrict write credentials to those controlled paths, use revision-checked mutations or appropriate transactions for concurrent read/modify/write operations, and use database uniqueness constraints where the chosen datastore supports them. We would also validate data before critical downstream use, define explicit rejection/recovery behavior, and add ingestion regression checks plus automated audits for existing or externally written violations. Audits detect violations; they do not substitute for write-time enforcement. These layers are candidates for a later portfolio iteration as its ingestion paths or consequences grow; they are intentionally outside this change. The Studio rule is an editorial guardrail, not a claim of end-to-end data integrity or LLM narrative accuracy.

## Colophon sections and shareable anchors

The Making of page supports ordered, independently editable sections in Studio. Each section owns its heading, stable `anchorId`, and Portable Text body, including tables, diagrams, and code. The table of contents derives from that same ordered collection. Renaming a heading does not rename its anchor; keep published anchor IDs unchanged to preserve shared links. Studio validates anchor format and uniqueness within the page.

Native TOC links navigate to focusable section headings. Always-visible copy-link buttons use the Clipboard API, announce success, and expose a normal section link if copying is unavailable. Copying preserves the current origin and pathname, discards query parameters, and does not move the reader's position. Styling remains in semantic tokens and `data-slot` hooks; only the small clipboard control requires client state.

The published article was split at its eight existing h2 headings, preserving all remaining content blocks and keys, including five tables and eleven diagrams. Its pre-conversion snapshot is `content/archive/2026-12-04-colophon-before-sections.json`. The old flat `body` remains as a compatibility snapshot for the previously deployed renderer and rollback. Once sections exist, the new renderer and AI projections use them exclusively; the legacy body is hidden in Studio and is not a second active editorial source. Rolling back website code would show the retained snapshot rather than subsequent section edits.

The Markdown importer also generates sections from h2 headings, assigning collision-safe anchors once during import. Re-importing is a content replacement: preserve established anchors deliberately if headings change. Pages without sections continue to render their flat body. AI context includes section headings and prose plus the existing separate table/technical-block projections, so custom blocks remain grounded without duplicating the legacy article.

Regression checks cover lossless splitting, anchor collisions, TOC targets, clipboard success/failure, flat-body compatibility, and the actual GROQ projections used for both page rendering and Gemini context.

The closing paragraph also offers Copy Article Link and Share Article alongside its editorial links. Both use the current origin plus `/colophon`, excluding query parameters and section anchors. Native sharing runs directly from the button activation; unsupported or failed sharing uses the Clipboard API, while cancellation leaves the UI unchanged. Completed actions become disabled checkmarked confirmations with a polite announcement. If clipboard access also fails, a normal article link is available for manual copying; no custom sharing dialog or clipboard workaround is introduced. Browser-reported share completion is not proof of delivery to a recipient.

## Exploration prompts: optional, variable-sized suggestions

Follow-up suggestions build on the conversation. Shared guidance supplies both the system prompt and tool description: suggestions relate to the current inquiry, the answer just given, or subjects discussed in the conversation, with the current question and summary given the most weight. A suggestion does not require a supporting receipt. This change does not loosen factual grounding for answers or receipt validation.

There is no minimum or exact-three requirement. The tool delivers up to three questions in provider order, and the navigation replaces the originating starter with whatever nonempty set arrives. Empty output leaves that starter available. Existing flat identities and lineage remain intact; suggestions from another turn do not replace it. There is no new generation or repair call to obtain suggestions.

Validation is intentionally limited to transport shape and usability bounds. The provider sees object/string inputs; malformed individual entries normalize to empty candidates and are skipped without rejecting valid siblings. Execution trims text, excludes empty/malformed questions and questions over 200 characters, and retains the first three valid candidates. The short 5–10-word / preferably-under-65-character wording is generation guidance, not a rejection rule. Starter questions keep their existing separate editorial constraints. There is no application-level relevance, subject, hierarchy, or uniqueness filter. Diagnostics report accepted counts and individual exclusion reasons; original raw arguments remain in the provider trace.

Regression checks cover zero/one/two/three/extra candidates, malformed siblings, longer usable questions, a real SDK stream through UI-message validation, partial starter replacement, and unchanged receipt/summary behavior. These use simulated model output; qualitative suggestion quality remains a live editorial evaluation rather than a guarantee of the schema.

## Reusable SVG exhibits

`svgExhibit` is a reusable Portable Text object available in both page bodies and section bodies. It stores an editorial/accessibility `title`, raw `svg`, visible `caption`, and optional `accessibleDescription`. The standalone renderer is independent of Colophon. Its first example, `content/exhibits/receipt-layout.svg`, adapts the supplied six-card schematic without changing its geometry. Gemini receives title, caption, and description through `colophonSummary.exhibits`; raw SVG markup does not enter its context.

There is deliberately no `size` field in this iteration. A valid SVG `viewBox` supplies intrinsic artwork geometry; the renderer derives width/height from those bounds. CSS centers the compact figure and only scales the drawing down to available space. Caption and source have inline-size containment so long text wraps to the drawing instead of widening the exhibit. Intrinsic drawing coordinates are content geometry, not theme layout dimensions. Future editorial size presets could cap the drawing with semantic tokens without changing this contract, if actual content calls for that control.

The supported SVG subset is static geometry and text: svg/g, rect/path/line/polyline/polygon/circle/ellipse, text/tspan. Browser-side DOMPurify uses explicit tag/attribute allowlists before inserting DOM nodes; scripts, embedded styles, style/class/color attributes, links, external images/resources, animation, IDs, and source accessibility attributes are not accepted. DOCTYPE/entity declarations, malformed XML, missing/invalid viewBoxes, and sources over 100,000 characters fail with an accessible status and escaped inspectable source. The schema's source check is an editorial aid; runtime sanitization is the rendering boundary. No raw source reaches `dangerouslySetInnerHTML`.

Themes own the `svg-exhibit`, `svg-exhibit-render`, `svg-exhibit-caption`, `svg-exhibit-source`, and `svg-exhibit-status` slots. Within drawings, the restricted `exhibit-frame`, `exhibit-panel`, `exhibit-label`, `exhibit-line-soft`, and `exhibit-line-strong` slots expose drawing roles. Other data-slot values are removed so editorial SVG cannot impersonate application UI hooks. Colors, fonts, strokes, and emphasis come from semantic CSS tokens. Arbitrary exported SVG styling, gradients, filters, reusable defs/use symbols, and interactive SVG are intentionally outside this subset; new requirements should extend the supported contract deliberately.

The required title is the accessible image name, not another visual heading. The optional description is associated through a unique renderer-owned ID; without one, the caption describes the image. Source title/desc IDs are removed to avoid collisions when an illustration appears more than once. Caption and escaped source remain in server-rendered HTML even before client drawing succeeds. Markdown `svg` fences also import as exhibits with an immediately following italic caption; missing descriptions can be completed editorially.

Regression coverage checks the supplied geometry, hostile markup, restricted slot names, source changes/failure recovery, accessible naming, Markdown conversion, and both flat/sectioned GROQ projections. The source/CMS description explains the illustration rather than claiming a browser-independent visual ordering guarantee for receipt masonry.

## Brand marks and app icons

The [brand asset reference](assets/brand/README.md) documents the complete [generated inventory](assets/brand/inventory.json), sources, regeneration, and preview-cache troubleshooting. `pnpm --filter joestein.dev brand:generate` now also produces distinct 1200 × 630 social cards for the portfolio and Making of article. Shared metadata supplies canonical production URLs, complete Open Graph and X/Twitter large-summary cards, and image descriptions. Article title/subtitle remain Sanity-owned; static artwork uses the versioned local card configuration. No request-time image renderer or model call is involved.

`assets/brand/mark.svg` preserves the supplied gramophone vector. The header uses a transparent light-ink PNG and the shared footer uses its dark-ink companion; both are decorative beside the accessible brand name. Intrinsic image dimensions come from generated asset metadata, while `--size-brand-header` and `--size-brand-footer` control display size within the existing rows.

The site declares separate light/dark SVG favicons selected by browser color preference, an ICO fallback containing 16/32/48 PNG entries, an opaque 180px Apple touch icon, and a web manifest with 192/512 app icons plus a separate 512px maskable icon. Maskable artwork fits inside the central safe circle. App icons use the archival-paper surface; the fallback ICO also has a contrasting surface for clients without theme-aware SVG selection.

Regenerate committed assets from the vector and current semantic theme colors with:

```sh
pnpm --filter joestein.dev exec node scripts/generate-brand-assets.mjs
```

The generator uses Next's existing Sharp dependency and writes `public/brand`, `public/icons`, intrinsic metadata, `app/favicon.ico`, and `app/manifest.webmanifest`. App-install metadata does not add service-worker or offline caching behavior.

## Education and course supporting cards

Education is now structured content alongside roles and projects. An `education` document describes Joe’s studies at an institution: credential when applicable, field, earned-degree/coursework/in-progress status, optional dates, summary, and editorial order. A `course` references that educational experience and holds its official title, transcript code, factual description, completion status, distinct academic topics, optional personal reflection, and optional public source URL.

Studio’s Education list opens each institution’s education details and associated courses. Creating a course there preselects the institution reference; the general Course list remains available. Topic uniqueness is Studio validation. Draft courses can stay incomplete while transcript/catalog details are researched; title, description, educational reference, and completion status are required before Studio publication.

The initial published records reproduce the documented Associate Degree in Computer Science at Suffolk County Community College and advanced Computer Science coursework at Stony Brook University. No dates or unrecorded degree names were inferred. One blank, unpublished course draft under each institution is ready for editing. No individual course history was fabricated or published, and About’s existing biographical story was preserved.

The published context query supplies education summaries and courses. Education parent IDs are not selectable evidence. Complete courses with resolved published education enter the flat receipt catalog with a server-owned `course` type; unknown IDs, ambiguous IDs, incomplete course records, and unresolved parent references retain deterministic exclusion. Course IDs rank alongside projects and achievements under the configured per-turn ceiling. Their academic topics do not become technology/professional-skill tags.

Prompt Mode’s course cards use the same narrative-first hierarchy, followed by course topics, the title/code/institution/completion stamp, and optional catalog source. Overview groups published courses beneath their institution and includes descriptions, topics, personal reflections, and sources. Draft placeholders do not appear in either mode.

The assistant is instructed to respond to the visitor’s expressed intent, articulate relevant strengths confidently, and make grounded connections across work, projects, education, and interests. It preserves recorded credential/completion scope and distinguishes factual background from interpretation without routine disclaimers or forced audience personas. Supporting cards remain optional; education does not restore the former dependency between receipts and summary completion.

Verification covers server-owned course metadata, shared ranking/budget, invalid/course-parent identity handling, the actual GROQ projection, Overview grouping, and course-card semantics. TypeGen owns the generated schema/query types.
