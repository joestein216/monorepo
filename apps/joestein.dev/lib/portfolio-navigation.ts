import type { PortfolioMessage } from "./portfolio-tools";
import type { StarterTopic, FollowUpSuggestion } from "./portfolio-topics";

// Associate supporting suggestions with the exact question that produced them.
// Never borrow output from another turn.
export function getTurnFollowUps(messages: PortfolioMessage[], turnId: string | null): FollowUpSuggestion[] {
  if (!turnId) return [];
  const start = messages.findIndex((message) => message.id === turnId && message.role === "user");
  if (start < 0) return [];
  let suggestions: FollowUpSuggestion[] = [];
  for (const message of messages.slice(start + 1)) {
    if (message.role === "user") break;
    for (const part of message.parts) {
      if (part.type === "tool-suggestFollowUps" && part.state === "output-available" && part.output.length > 0) {
        suggestions = part.output;
      }
    }
  }
  return suggestions;
}


export type PromptSuggestion = {
  id: string;
  prompt: string;
  tier: "starter" | "contextual";
  originTopicId?: string;
  originLabel?: string;
};

export function getPromptSuggestions(
  starters: StarterTopic[],
  messages: PortfolioMessage[],
): PromptSuggestion[] {
  const question = messages.findLast(message => message.role === "user");
  const originLabel = question?.parts.filter(part => part.type === "text").map(part => part.text).join("\n");
  const contextual: PromptSuggestion[] = question ? getTurnFollowUps(messages, question.id).map((item, index) => ({
    id: `${question.id}:follow-up:${index}`,
    prompt: item.question,
    tier: "contextual",
    originTopicId: question.id,
    originLabel,
  })) : [];
  // Every question has the same lifecycle. Only its returned follow-ups lead;
  // editorial starters stay available, in order, without replacement state.
  return [...contextual, ...starters.map(({ id, question: prompt }) => ({ id, prompt, tier: "starter" as const }))];
}
