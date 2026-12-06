# Visible turn diagnostics

The portfolio exposes its execution path inside each assistant turn for visitor exploration and product/prompt refinement. Diagnostics remain in browser memory; they do not introduce persistent logging or a database dependency.

## Experience

A quiet processing trail appears beneath the summary and any supporting results, displaying the append-only event stream newest first. Native details/summary disclosures reveal each event’s structured JSON. Step identity stays stable while later events arrive, preserving an open disclosure. The latest step has an inline activity indicator while processing. The existing bounded page-follow behavior releases control when the visitor interacts.

On completion, the latest step’s indicator becomes a quiet copy icon that copies the complete chronological trace plus the rendered summary and supporting results. A checkmark or X provides copy feedback; the same button can repeat the copy action. Each event remains independently expandable; no full-bundle disclosure is rendered. The conversation reset action appears only after the latest response completes, before its diagnostics.

Events are held in the current conversation’s browser memory and disappear on refresh or reset. They are sent to that visitor, not an administrative log viewer. Nothing is stored in Supabase or another logging service.

## Response contract

A prose summary is sufficient. About and colophon can ground answers without an accomplishment card. Relevant work can support the answer through ranked, validated receipts up to the published Site Settings maximum (six by default). Explicit download and overview tools remain available.

A summary is structurally confirmed when nonempty filtered prose closes before a native tool phase, or generation finishes cleanly with prose. Until then, supporting output is provisional. An eligible incomplete answer can be discarded and retried once using the original question/history/context. The superseded prose and tools do not enter the replacement answer or subsequent history; diagnostics and the per-turn receipt policy survive the `data-answerAttempt` boundary.

After confirmation, the summary is immutable. Missing receipts permit one optional same-model evidence-enrichment generation with supporting tools only; enrichment prose is suppressed. Existing suggestions are not requested again. Explicit download/full-document requests skip enrichment, and missing suggestions alone never justify another generation. `selected`, `not-needed`, and `no-match` assessments are observational: they do not gate enrichment while its usefulness is evaluated.

Up to three generations (initial, eligible fresh-answer retry, optional enrichment) share a 100-second cooperative model deadline beginning after content loading, inside a 120-second route allowance. SDK retries are zero. Model-provider attempts may exceed the generation count when pre-output availability fallback advances the chain. A confirmed answer and its enrichment retain model affinity; only discarding an unconfirmed attempt permits a fresh answer to change models.

Failures determine recovery: permanent request/auth/access failures stop; 429/quota and 503/unavailability can advance models before output; known transient interruptions or clean missing/truncated summaries can permit the one fresh same-model retry. Unknown, cancelled, deadline-exceeded, and exhausted failures do not justify another retry. A supplementary failure does not invalidate a confirmed summary. See the README classification table for the current policy.

Invalid or unfinished tool parts are withheld rather than invalidating valid prose. Unknown or ambiguous IDs are rejected; duplicate proposals keep their strongest ranked entry; authoritative metadata is hydrated server-side. Structural validation does not establish narrative accuracy.

If no confirmed summary can be produced, operational status appears in the ordinary summary area. Unconfirmed fragments are discarded; confirmed prose remains intact through supplementary failures. There is no separate chat retry banner/button or Stop control. A deterministic operational notice is the approved narrow exception to live, uncached portfolio answers: it reports an actual failure rather than pretending to answer the question. Browser transport failures use the same prose presentation and preserve already delivered content. Operational wording describes the complete document view without depending on configurable navigation labels.

Conversation-level rejection is distinct from provider failure: the API allows 40 messages and 200,000 serialized request characters. Explicit `conversation-message-limit` / `conversation-size-limit` codes produce a specific prose notice directing the visitor to Start a new conversation. It does not suggest rephrasing as a remedy. No automatic retry, reset, or truncation occurs; arbitrary HTTP bodies remain undisclosed. This happens before server generation/tracing and is recorded client-side as `request.limited`.

## What the details expose

- The submitted question and actual text history, application/prompt policy version, and selected response limits.
- Public Sanity query data, the exact context projection supplied to Gemini, its fingerprint, category counts, and deliberate field omissions.
- Effective system instructions, model-message inputs, tool schemas, output budget, and thinking configuration.
- Model attempts and quota fallback decisions, including rate-limit classification, whether output was already committed, and the action taken.
- Original provider text and tool-call JSON before application validation, excluding hidden reasoning and transport metadata.
- SDK-parsed output, validation errors, tool results, finish reasons, and token usage where available.
- Receipt acceptance/exclusion and hydration, unproposed catalog IDs, optional model selection assessments, suggestion validation, summary confirmation/discard, retry/enrichment decisions, and final server-delivery classification.
- `enrichment.evaluated` compares initial and enrichment assessments, accepted receipt counts, added suggestions, finish reason, and failure classification. This helps evaluate an extra call without treating an empty model assessment as proof that no evidence exists.
- The rendered summary and per-turn configured receipt selection in the copied bundle, distinguishing browser selection from raw server tool output.

Unproposed evidence is not automatically irrelevant or invalid. Only explicit application decisions have deterministic reasons. No model-internal reasoning is requested or exposed.

## Boundaries

Everything emitted is browser-visible even when a disclosure is closed. Diagnostic producers select public/application fields explicitly. They must not serialize raw HTTP requests, SDK request/response objects, headers, credentials, stacks, hidden reasoning, or visitor identity information. Errors expose selected name/message/status and validation details with common credential formats redacted.

Diagnostic data and hydrated cards are stripped from outbound conversation requests before transport and independently on the server before validation/model conversion. They cannot become grounding material or inflate subsequent requests with prior trace bundles. Only text conversation history is retained as model context.

These diagnostics include visitor-entered text and conversation history. Treat copied bundles as private conversation material; inspect them before sharing. The app does not collect IP addresses, browser/location information, cookies, or cross-visitor/session identifiers for this feature.

## Refinement questions

Use traces to distinguish absent source content, context projection gaps, model/tool selection, schema validation, identity lookup, provider limits, and frontend rendering decisions. Start with contact, payment architecture, unsupported-experience, and multi-turn follow-up questions. Use controlled SDK tests to inspect quota failures, malformed tools, truncation, and missing-summary completion.

For every entry point, the latest question’s available follow-ups lead the picker and companion, followed by all curated starters. Origin attributes identify that actual user turn and question. Empty/missing output leaves starters available; earlier contextual groups are not reused. Diagnostics can contain older suggestions, but only the latest turn supplies the visible contextual group.

Product decisions about additional content types, prompt scope, or hosted persistence should follow inspection of actual turns. Keep this contract synchronized with the application rather than retaining retired behavior as instructions.
