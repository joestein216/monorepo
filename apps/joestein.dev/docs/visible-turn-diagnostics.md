# Visible turn diagnostics

This first pass makes the portfolio’s execution path inspectable inside each assistant turn. It is for product and prompt refinement before release. It does not add persistent logging, database configuration, or Sanity schemas/content.

## Experience

A quiet processing trail appears beneath the summary and any supporting results, displaying the append-only event stream newest first. Native details/summary disclosures reveal each event’s structured JSON. Step identity stays stable while later events arrive, preserving an open disclosure. The latest step has an inline activity indicator while processing. The existing bounded page-follow behavior releases control when the visitor interacts.

On completion, the latest step’s indicator becomes a quiet copy icon that copies the complete chronological trace plus the rendered summary and supporting results. A checkmark or X provides copy feedback; the same button supports retry. Each event remains independently expandable; no full-bundle disclosure is rendered. The conversation reset action appears only after the latest response completes, before its diagnostics.

Events are held in the current conversation’s browser memory and disappear on refresh or reset. They are sent to that visitor, not an administrative log viewer. Nothing is stored in Supabase or another logging service.

## Response contract

A prose summary is sufficient. About and colophon can ground answers without an accomplishment card. Relevant work can support the answer through ranked, validated receipts up to the published Site Settings maximum (six by default). Explicit download and overview tools remain available.

A clean generation without prose permits one prose-only completion call. Missing receipts or suggestions do not trigger another generation. The calls share the existing 50-second model deadline, with zero SDK retries. Existing quota fallbacks remain limited to failures before output is committed.

Invalid or unfinished tool parts are withheld rather than invalidating valid prose. Unknown or ambiguous IDs are rejected; duplicate proposals keep their strongest ranked entry; authoritative metadata is hydrated server-side. Structural validation does not establish narrative accuracy.

Provider failures and exhausted completion are explained in the ordinary summary area, preserving useful partial prose. The separate chat retry banner/button is removed. A deterministic operational notice is the approved narrow exception to live, uncached portfolio answers: it reports an actual failure rather than pretending to answer the question. Browser transport failures use the same prose presentation.

## What the details expose

- The submitted question and actual text history, application/prompt policy version, and selected response limits.
- Public Sanity query data, the exact context projection supplied to Gemini, its fingerprint, category counts, and deliberate field omissions.
- Effective system instructions, model-message inputs, tool schemas, output budget, and thinking configuration.
- Model attempts and quota fallback decisions, including rate-limit classification, whether output was already committed, and the action taken.
- Original provider text and tool-call JSON before application validation, excluding hidden reasoning and transport metadata.
- SDK-parsed output, validation errors, tool results, finish reasons, and token usage where available.
- Receipt acceptance/exclusion and hydration, unproposed catalog IDs, suggestion validation, the completion decision, and final server-delivery classification.
- The rendered summary and per-turn configured receipt selection in the copied bundle, distinguishing browser selection from raw server tool output.

Unproposed evidence is not automatically irrelevant or invalid. Only explicit application decisions have deterministic reasons. No model-internal reasoning is requested or exposed.

## Boundaries

Everything emitted is browser-visible even when a disclosure is closed. Diagnostic producers select public/application fields explicitly. They must not serialize raw HTTP requests, SDK request/response objects, headers, credentials, stacks, hidden reasoning, or visitor identity information. Errors expose selected name/message/status and validation details with common credential formats redacted.

Diagnostic data and hydrated cards are stripped from outbound conversation requests before transport and independently on the server before validation/model conversion. They cannot become grounding material or inflate subsequent requests with prior trace bundles. Only text conversation history is retained as model context.

These diagnostics include visitor-entered text and conversation history. Treat copied bundles as private conversation material; inspect them before sharing. The app does not collect IP addresses, browser/location information, cookies, or cross-visitor/session identifiers for this feature.

## Refinement questions

Use traces to distinguish absent source content, context projection gaps, model/tool selection, schema validation, identity lookup, provider limits, and frontend rendering decisions. Start with contact, payment architecture, unsupported-experience, and multi-turn follow-up questions. Use controlled SDK tests to inspect quota failures, malformed tools, truncation, and missing-summary completion.

Keep labels and presentation provisional. Product decisions about additional content types, prompt scope, or hosted persistence should follow inspection of actual turns rather than becoming prerequisites for this iteration.
