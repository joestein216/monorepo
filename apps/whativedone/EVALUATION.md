# Iteration one live evaluation — December 13, 2026

Local Next.js app on port 3008, using the application's configured Google key, no visitor authentication, and no configured GitHub token. Profile entry points were `https://github.com/joestein216` and `https://www.linkedin.com/in/joestein216`. No local curated portfolio content was supplied as ingestion input; public linked professional material was eligible for discovery. No automated comparison with joestein.dev was performed.

| Trial | Evidence | Observed result |
| --- | --- | --- |
| Combined, Chrome | 74 sources | Portfolio ready in 23 seconds. Overview rendered distinct projects, experience, and skills. A browser question produced a prose answer and three source-linked receipts in about 1.6 seconds. Opened a receipt's Sources disclosure and verified commit-pinned document links. A suggested follow-up automatically submitted and returned another answer with receipts. A separate tab started with empty inputs while the first retained its conversation. |
| LinkedIn only, HTTP | Four directly extracted public sections | Discovery, synthesis, and chat completed in about 8 seconds. Produced a personalized introduction, project/context records, candidate skills, supporting receipts, and follow-up suggestions. |
| GitHub only, public-page fallback, HTTP | 44 sources in that trial | Discovery, synthesis, and chat completed in about 17 seconds despite anonymous GitHub API exhaustion. Produced five projects, three role records, ten skills, five supporting receipts, and suggestions. This trial exposed incomplete nested-page parsing, fixed and separately rechecked afterward (69 sources, including 21 application documents). |

These are single-run observations, not performance guarantees or evidence of exhaustive factual coverage. Source selection and generated content vary between runs. Raw discovered contexts, generated biographies, and conversations were not saved as evaluation fixtures.

## Fixes driven by live trials

- The initial model from the installed SDK examples was listed by Google but rejected for new users. The working default is now `gemini-3.5-flash-lite`.
- Applied the existing four-model fallback to research and synthesis, and extended model-unavailability handling for explicit retirement errors. Invalid credentials/configuration do not trigger pointless model loops.
- Gemini rejected the original deeply bounded generation schema as too complex. Provider-facing schemas now describe structure, while full local validation retains content bounds. Invalid optional suggested questions no longer discard useful portfolio evidence.
- Web research for the same URL had been concatenated into structured GitHub JSON. Deduplication now separates retrieval methods and public-section locators, retaining valid metadata and attributable summaries independently.
- Increased document inspection from 12 to 40 files per repository after finding 29 relevant files in the evaluation monorepo.
- Added direct public LinkedIn extraction because Google URL Context could not reliably read the profile. Masked fields stay absent; public sections and posts are retained separately.
- Added fixed-origin public GitHub HTML fallback after repeated trial runs exhausted the unauthenticated REST allowance. Both root and directory-page payload shapes are supported, and raw documents are read at immutable commits.
- Added safe operational error categories and a partial-discovery status. Collapsed turn diagnostics behind an ordinary disclosure so the conversation remains readable.

## Remaining retrieval limits

Google Search grounding returned 429 quota errors for all four configured fallback models, even though regular generation and URL Context worked. Direct source extraction and URL-only fallback make the demo usable with this key, but open-web discovery breadth remains constrained until grounding quota/access is available. This is separate from Codex usage and ordinary chat model quota.

Public LinkedIn data is incomplete and can be masked, restricted, or intermittently unavailable. Google's page retrieval also returned mixed success across related sites. The demo retains supported context and records retrieval status rather than fabricating inaccessible page content.

GitHub public HTML fallback is less stable than its API and currently inventories the profile page's listed repositories rather than exhaustively paginating an account. An optional application-level GitHub token improves API allowance without visitor authorization.

Provenance IDs, links, and server hydration are validated. Generated narratives and inferred skills still require human judgment; this trial established useful personalization and working interaction, not an accuracy benchmark.
