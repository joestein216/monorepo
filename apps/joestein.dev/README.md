# joestein.dev

An interactive engineering portfolio built with Next.js App Router, React, TypeScript, Sanity Content Lake, Vercel AI SDK 7, and Google Gemini. The conversational view answers visitor questions with live prose and optional supporting receipts. A complete structured document view is available independently of generation. Visible navigation labels are editable; `prompt` and `overview` are stable internal mode IDs, not required public wording.

This README describes the current application. Git history preserves retired behavior and the build journal. The published [Making of article](https://www.joestein.dev/colophon) is an editorial account, not the operational specification.

## Local development and verification

Run from the monorepo root, using pnpm:

```sh
pnpm --filter joestein.dev dev
pnpm --filter joestein.dev typegen
pnpm --filter joestein.dev lint
pnpm --filter joestein.dev typecheck
pnpm --filter joestein.dev test
pnpm --filter joestein.dev build
```

The app and embedded Studio run at `http://localhost:3006` and `/studio`. Copy `.env.example` to `.env.local` for another checkout. Supply a server-only Sanity Viewer token and `GOOGLE_GENERATIVE_AI_API_KEY`; optionally set `GEMINI_MODEL`. Never commit secrets. Public Sanity configuration identifies project `lt4yrzne`, dataset `production`.

Site routes have their own `app/(site)` root layout. Studio has an independent `app/(studio)` root layout without frontend CSS; there is no shared `app/layout.tsx`. Keep Cache Components disabled while Studio uses `force-static`. SanityLive and authenticated Draft Mode Visual Editing remain in the site integration.

Tests exercise tools, actual SDK streaming with simulated models, DOM interactions, content projections, sanitization, request limits, and geometry with simulated viewport measurements. They do not make paid model calls. They do not establish narrative accuracy, browser layout, screen-reader interoperability, or real phone-keyboard behavior. Use [live response review](tests/portfolio-evaluation.md) for qualitative checks.

## Content, settings, and grounding

Studio registers `technology`, `role` with embedded achievements, `project`, `education`, `course`, reusable `page`, and the `about` and `siteSettings` singletons. About holds biography, preferences, advisory information, downloads, and contact. Site Settings owns shared identity, navigation wording, prompt-experience copy, up to thirteen editorial starter questions, and the receipt ceiling. The short persistent welcome is currently local editorial copy in `lib/site-presentation.ts`; it is not yet CMS-managed. Labels cannot create modes, routes, or new application behavior.

The content originated from consolidated résumé variants and has expanded through editorial work. Published Sanity records are authoritative; fixed document/technology/achievement counts are not an application contract. Confirm biographical details and remove provisional content in Studio as appropriate. Linked project implementations do not establish historical employment experience.

`sanity/lib/queries.ts` defines uniquely named `defineQuery` projections. Sanity TypeGen owns `sanity/extract.json` and `sanity.types.ts`; regenerate after schema or query changes and commit both. Never hand-edit generated types.

`lib/sanity-context.ts` fetches published content with stega disabled, `useCdn: false`, and `cache: "no-store"`. React `cache` deduplicates calls within a render; it does not introduce a cross-request TTL. A new page request or chat request sees fresh published content. Existing chat cards retain their turn's snapshot. No portfolio answers or generated suggestions are cached or served as canned responses.

`lib/receipt-catalog.ts` supplies a flat selectable catalog of achievements, projects, and complete courses associated with published education. Unknown or ambiguous IDs are excluded from selection/hydration. Role and education parents provide context rather than selectable evidence. Work references canonical technologies; courses retain separate academic topics, descriptions, and personal reflections. Credential and completion scope must be preserved. Course description provenance is stored editorially but not currently projected to Gemini or added to relevance disclosures.

The colophon enters the model context as published prose, section headings, tables, technical blocks, and SVG exhibit descriptions. Its raw SVG does not enter the prompt. It grounds architecture explanations without becoming a selectable receipt.

## Answer and receipt contract

The assistant speaks about Joe in the third person, answers the visitor's expressed question, and synthesizes only documented material. General contact, preferences, or architecture questions can be useful without receipts. A technology's presence in the catalog alone does not establish experience. Model instructions guide narrative grounding; structural validation does not prove factual accuracy.

`showReceipts` accepts exact catalog IDs, 1–100 model-assessed relevance, optional match reasons, and complete 2–3 sentence tailored narratives. Server hydration supplies receipt type and authoritative metadata. Accepted selections are deduplicated, sorted by score, and rendered as full narrative-first cards. Projects may link to live systems/source; course cards currently support an optional source link. Academic topics remain distinct from professional technology tags.

Site Settings → Prompt Experience → Maximum receipts per answer supplies one integer ceiling from 1–12, defaulting to six when absent or invalid. Zero receipts is always valid; there is no minimum count or relevance threshold. One policy governs tool schemas, selection guidance, hydration, output allowance, diagnostics, and rendering. A server-authored `data-receiptPolicy` part preserves each turn's display budget. Output allowance is 3,000–7,500 tokens per generation (4,500 at six receipts), not a guarantee that generation completes.

Only native tool calls execute. A narrow prose filter recognizes the observed `<function=...` simulated-call marker, including across streaming chunks, preserves preceding prose, and discards its suffix without parsing or executing it. Diagnostics retain the original output and exclusion decision. This is an output-quality safeguard, not a general injection detector.

Explicit download and full-document requests have `showDownloads` and `showOverview` tools. Ordinary questions do not trigger a full-document dump. Both supported views render the same published source through semantic components.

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

## Quota model fallback

Each chat request uses a deduplicated model chain: the configured `GEMINI_MODEL` (default `gemini-3.5-flash-lite`), then `gemini-3.1-flash-lite`, `gemini-3.8-flash`, and `gemini-3.6-flash`. The provider middleware buffers initial bookkeeping and switches on 429/quota/rate-limit or 503/service-unavailable failures before any answer or tool chunks start. Structured `UNAVAILABLE` errors are recognized through provider response bodies and wrapped causes as well. Once an attempt starts output, it cannot switch models mid-stream. The orchestrator can release affinity only after discarding an unconfirmed attempt; a confirmed answer and enrichment retain affinity. SDK retries are zero; all attempts share the 100-second model deadline. The classification table above governs eligibility for a bounded fresh-answer retry. Exhaustion is recorded in the processing trail and explained through ordinary operational summary prose.

Regression coverage exercises thrown errors and pre-output stream error parts, mixed quota/unavailability exhaustion, cancellation, single delivery of prose/tools after fallback, and failures after text/tool output or during enrichment.

Browser-visible diagnostics report the selected model and fallback transitions alongside explicitly selected conversation and generation details; raw provider request objects and credentials remain excluded. The account/model compatibility results and remaining capacity limitation are recorded in [tests/model-access-check.md](tests/model-access-check.md). Fallback does not guarantee independent quotas or model availability.

## Conversation boundaries and operational messages

The server accepts up to 40 text-history messages and 200,000 serialized request characters. A normal 20-turn conversation fills the message allowance; the next question is rejected before model generation. These are conversation-level limits, independent of the 12,000-character individual question limit.

The server returns explicit `conversation-message-limit` or `conversation-size-limit` codes. The chat transport recognizes only these allowlisted codes and displays a local, specific prose notice directing the visitor to Start a new conversation. Rephrasing in the same conversation cannot clear the limit. The current conversation remains readable until the visitor resets it. There is no automatic reset, history truncation, or retry. Other HTTP bodies remain undisclosed and use the ordinary operational notice.

Operational prose does not depend on editable navigation labels. It may describe the complete document view as an alternative for content exploration; conversation exhaustion specifically requires a new conversation. Failures are not presented as factual answers. There is no separate retry banner/button or Stop control.

## Example questions: one rule for every entry point

Every submission uses the same answer and suggestion lifecycle: freeform input, curated starter, welcome question, contextual button, and native picker. `getPromptSuggestions` derives one flat collection from the latest user turn and its own available `suggestFollowUps` output, followed by all editorial starters in their configured order. The starters are never consumed or replaced.

Only the current question's contextual group is shown. Submitting another question removes stale contextual questions while its answer is pending; zero, missing, or invalid output leaves just the editorial starters. Valid contextual questions also work when no starters are configured. Reset clears the conversation-derived group. There is no starter-turn registry, accumulated replacement tree, or extra generation solely for suggestions.

The same collection supplies picker options and companion buttons. Contextual items carry the originating user-turn ID and exact submitted question as provenance (`originTopicId` / `originLabel`, exposed as `data-origin-id` and the button's accessible description). They remain first-class questions rather than navigation children. Welcome questions are an independent local editorial entry point, but their responses use exactly the same follow-up rule.

`suggestFollowUps` returns zero to three questions. Execution trims candidates, skips malformed/empty questions and those over 200 characters, and keeps the first three valid entries. The 5–10-word / preferably-under-65-character target is guidance, not a rejection rule. No application relevance or uniqueness filter is applied. Suggestions build on the current question, answer, and conversation without requiring receipts.

## Interface, responsive regions, and accessibility

`PortfolioPrototype` owns mode, chat, and input state. `PortfolioLayout` allocates lanes; `Conversation` owns the welcome and reading sequence; `Control` owns composer, optional companion, and footer. One semantic DOM uses `data-slot` boundaries and semantic CSS tokens. Application facts remain independent of theme geometry and editable labels.

The welcome stays in document flow. Wide layouts use adjacent reading/control lanes; constrained widths use stacked controls with optional glass and opaque fallbacks. Adjacent control allocation reserves the full measured header height, including after the header scrolls away, to avoid resizing the companion during document scrolling. Control reserves composer/footer space and reveals the companion only when sufficient definite block space remains. The companion card is its own scrollport and shares the conditional CSS edge hints with the unframed diagnostics scrollport. Widgets use local container queries. The companion and diagnostics have bounded native scrollports; the conversation itself uses page scrolling. There are no mobile/desktop clones, viewport-height app locks, or JavaScript masonry.

Receipt lists use CSS multi-column flow, progressively enhanced with native Grid Lanes where supported. Cards keep natural heights and full narratives. Different visual flow across browsers is intentional; these are exploratory supporting materials rather than a strict visual ranking interface. DOM and assistive-technology reading order stay unchanged.

All example controls reveal the selected question in the existing textarea and auto-submit after the reveal. Editing, switching modes, or unmounting cancels it; reduced motion submits immediately. The question remains visible in a disabled textarea through processing, with a static pending button label. Completion clears the input without reopening the keyboard. Over-limit input is preserved for editing rather than silently truncated.

Submission focuses the current question once with `preventScroll`, independently of bounded auto-follow. Follow behavior uses actual overlap and viewport geometry, stops at the question's top boundary, honors reduced motion, and relinquishes control on user intent. A small viewport bridge measures keyboard occlusion and header height where CSS cannot; if controls cannot fit, they return to document flow. Reset explicitly starts a new writing task and focuses the composer.

Native controls are preferred; relevance explanations use click/tap/keyboard Base UI popovers. `aria-busy`, status announcements, focus management, reduced-motion/transparency handling, and visible focus styling belong to the functional contract. Header and footer share navigation behavior with explicit placement props. Supported destinations remain code-owned; visible names remain configurable.

## Technology-list integrity: intentionally scoped Studio validation

Project `techStack`, role `technologies`, and achievement `technologies` use Sanity's built-in `rule.unique()` with an editorial error: “Each technology can only be listed once.” The rule compares array values while ignoring their `_key`, so separately added references to the same technology are flagged and block normal Studio publishing. A technology may still appear on multiple projects, roles, or achievements. These lists contain ordinary references; if reference metadata later varies, validation by `_ref` would express the identity constraint more precisely. See [Sanity array validation](https://www.sanity.io/docs/studio/array-type).

This is a deliberate assurance level for a personal portfolio with a small editorial workflow. It helps Joe avoid accidental duplicate tags at the source, without silently deduplicating frontend output or adding enforcement infrastructure. It does not repair existing published content, merge Technology documents, or enforce a Content Lake database constraint. Direct API, MCP, and import writes can bypass Studio validation. Existing chat receipts also retain the data returned when their turn was generated.

For a mission-critical system, we would enforce technology identity by `_ref` at every supported write boundary, including APIs, imports, and agent/MCP ingestion. We would restrict write credentials to those controlled paths, use revision-checked mutations or appropriate transactions for concurrent read/modify/write operations, and use database uniqueness constraints where the chosen datastore supports them. We would also validate data before critical downstream use, define explicit rejection/recovery behavior, and add ingestion regression checks plus automated audits for existing or externally written violations. Audits detect violations; they do not substitute for write-time enforcement. These layers are candidates for a later portfolio iteration as its ingestion paths or consequences grow; they are intentionally outside this change. The Studio rule is an editorial guardrail, not a claim of end-to-end data integrity or LLM narrative accuracy.

## Colophon authoring and sharing

The reusable `page` schema supports Portable Text prose, tables, Mermaid, code, and SVG exhibits. Ordered sections have stable `anchorId` values; the TOC derives from the same collection. Preserve published anchors when changing headings. Native links target focusable headings, and copy controls provide an accessible fallback when clipboard access fails.

Sectioned pages use sections exclusively for rendering and AI projection. The retained legacy flat body is a compatibility snapshot, hidden in Studio rather than a second active source. Markdown imports create sections at h2 headings; re-import is replacement, so deliberately preserve established anchors when headings change. Pages without sections still support a flat body.

Closing actions copy the article root URL or invoke native browser sharing, falling back to copying. Query parameters and anchors are excluded. Cancellation leaves the UI unchanged; success uses quiet disabled confirmation. Browser-reported completion is not proof of delivery to a recipient. No custom sharing dialog or clipboard workaround is used.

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

## Documentation ownership

Keep this README, the [diagnostics contract](docs/visible-turn-diagnostics.md), the [manual evaluation checklist](tests/portfolio-evaluation.md), and local `AGENTS.md` aligned with accepted behavior. Use Git history for retired implementation details. Research reports, content snapshots, and imported article drafts are historical source artifacts, not operational instructions. The published colophon receives separate editorial review and should not be silently rewritten with each internal adjustment.
