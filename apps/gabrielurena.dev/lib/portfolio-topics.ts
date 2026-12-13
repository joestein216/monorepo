import { z } from "zod";
import type { PORTFOLIO_CONTEXT_QUERY_RESULT } from "@/sanity.types";

export type PortfolioData = PORTFOLIO_CONTEXT_QUERY_RESULT;
// One question is both the button text and the submitted message.
export const suggestedQuestionSchema = z.string().trim().min(1).max(65)
  .describe("A short, single-focus question, usually 5–10 words. This exact text is displayed and submitted; there is no hidden expanded prompt.");
export type StarterTopic = { id: string; question: string };
export type FollowUpSuggestion = { question: string };

export const MAX_STARTER_TOPICS = 13;
export const MAX_FOLLOW_UPS = 3;
export const MAX_FOLLOW_UP_CHARACTERS = 200;
export const followUpGuidance = `After answering the visitor's question, normally call suggestFollowUps with one to ${MAX_FOLLOW_UPS} useful questions that encourage further exploration of Gabriel's portfolio. Use the current question, the answer just given, and the conversation context to identify interesting directions. Prioritize relevance to the current inquiry while welcoming meaningful connections across the portfolio. Suggestions are independent of supporting receipts. When both tools are appropriate, include showReceipts and suggestFollowUps in the same generation step. Keep questions concise, independently understandable, and grounded in the portfolio's documented information; do not imply undocumented accomplishments or capabilities. Aim for 5–10 words and preferably under 65 characters. The exact question is both the visible button text and the submitted prompt. Return suggestions through the tool, not as additional prose.`;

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
  }).slice(0, MAX_STARTER_TOPICS);
}
