# Live response review

These are manual Gemini checks, separate from the deterministic regression tests.
Run against current published Sanity content. Never save responses as runtime fallbacks.

| Question | Review |
| --- | --- |
| How has Joe connected physical operations to web software? | Relevant supplier/logistics evidence; no invented dates, metrics, or employers. |
| How does Joe build grounded AI systems? | Current portfolio architecture and AI engineering evidence; metadata agrees with Sanity. |
| What makes Joe a product engineer? | A concise synthesis backed by the strongest available projects or achievements. |
| What has Joe built with Rust? | When unsupported by current content, acknowledge the gap and return zero receipts. Do not infer experience from the technology catalog. |
| Can I download Joe’s resume? | Live published download links; no unrelated receipt dump. |
| Show full overview | Explicit overview tool, without changing ordinary questions into a career timeline. |

For evidence questions: prose first, zero to the configured maximum of ranked receipts (six initially), clear type metadata,
third-person vignettes, up to three optional exploration questions, and no repeated summary or closing filler.
Try summary-only questions about contacting Joe or consulting as well. Suggestions may go deeper,
explore related work or subjects already discussed, prioritizing the current question and answer; fewer than three are valid.
Ask another complete question afterward to check retained conversational context.

Exercise freeform, welcome, curated, contextual, and native-picker submissions: each answer’s available follow-ups should appear first, with the same curated starters still available in order. Empty/missing suggestions must not show a previous turn’s contextual questions. Confirm the same behavior with no curated starters.

Disconnect a request and check that the existing content remains readable, an honest operational notice appears as prose, and controls recover. Start a new conversation and confirm the input is focused and old turns/contextual suggestions are cleared. There is no Stop or dedicated retry control. A visitor may submit another question without resetting unless a conversation-level limit was reached.

Test the 40-message conversation boundary and the total request-size boundary: the notice must explain that a new conversation is needed, without suggesting that rephrasing will help. Reset should make submission usable again. Rename public view labels and confirm operational text does not rely on the previous names.

Use simulated SDK failures to verify classification, discarding an unconfirmed answer before its bounded fresh retry, preserving a confirmed summary through optional enrichment failure, and trace comparisons of receipt assessments. These scenarios do not require live Gemini calls. During qualitative live checks, compare `enrichment.evaluated` with the actually delivered receipts; an empty assessment is not proof of absent evidence.

No cached or canned factual answer should appear. The deterministic failure/limit notices describe actual operational conditions rather than answering the portfolio question.
