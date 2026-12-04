import { z } from "zod";
import type { PORTFOLIO_CONTEXT_QUERY_RESULT } from "@/sanity.types";

export type PortfolioData = PORTFOLIO_CONTEXT_QUERY_RESULT;
// One question is both the button text and the submitted message.
export const suggestedQuestionSchema = z.string().trim().min(1).max(65)
  .describe("A short, single-focus question, usually 5–10 words. This exact text is displayed and submitted; there is no hidden expanded prompt.");
export type StarterTopic = { id: string; question: string };
export type FollowUpSuggestion = { question: string };

export const MAX_FOLLOW_UPS = 3;
export const MAX_FOLLOW_UP_CHARACTERS = 200;
export const followUpGuidance = `Call suggestFollowUps when possible in the same generation step with up to ${MAX_FOLLOW_UPS} useful questions the visitor can also ask. One or two are welcome; there is no minimum. Start from CURRENT_QUESTION_JSON and the summary just written: deeper questions and related subjects are useful, and suggestions about other areas of SANITY_PORTFOLIO_JSON are also welcome to encourage exploration. These are first-class prompts with an origin, not required subtopics or children. Suggest questions within the portfolio's scope, including work, projects, education, consulting, contact, or how the site was built; they do not need a supporting receipt. Do not imply undocumented accomplishments or capabilities. Keep each question independently understandable and focused, usually 5–10 words and preferably under 65 characters. The exact question is both the visible button text and submitted prompt. Missing suggestions must never delay the answer or cause another generation step. Do not print suggestions as additional prose.`;

export const followUpsSchema = z.object({
  // Keep the provider-facing object/string contract. A malformed entry becomes
  // an empty candidate so execution can retain its valid siblings individually.
  suggestions: z.array(z.object({ question: z.string() }).catch({ question: "" }))
    .describe(`Up to ${MAX_FOLLOW_UPS} short portfolio-exploration questions. Fewer are fine; an empty array is also valid.`),
});

// Editorial order and stable array keys come directly from Site Settings.
// Missing questions mean no starter navigation, not an AI or hardcoded menu.
export function getStarterTopics(context: PortfolioData): StarterTopic[] {
  return (context.siteSettings?.promptExperience?.starterQuestions ?? []).flatMap((item) => {
    const question = suggestedQuestionSchema.safeParse(item.question);
    return question.success ? [{ id: item._key, question: question.data }] : [];
  }).slice(0, 8);
}
