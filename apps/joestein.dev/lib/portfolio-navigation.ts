import type { PortfolioMessage } from "./portfolio-tools";
import type { StarterTopic, FollowUpSuggestion } from "./portfolio-topics";

// Only consume suggestions from the response to this exact starter turn.
// Other conversation turns must not replace its contextual suggestions.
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
  starterTurns: Record<string, string>,
): PromptSuggestion[] {
  const turnOrder = new Map(messages.map((message, index) => [message.id, index]));
  const groups: { turnIndex: number; items: PromptSuggestion[] }[] = [];
  const remaining: PromptSuggestion[] = [];

  for (const starter of starters) {
    const turnId = starterTurns[starter.id];
    const suggestions = getTurnFollowUps(messages, turnId ?? null);
    if (!suggestions.length) {
      remaining.push({ id: starter.id, prompt: starter.question, tier: "starter" });
      continue;
    }
    // Preserve the wording actually clicked, even if CMS copy later changes.
    const originLabel = messages.find((message) => message.id === turnId && message.role === "user")?.parts
      .filter((part) => part.type === "text").map((part) => part.text).join("\n") || starter.question;
    groups.push({
      turnIndex: turnOrder.get(turnId) ?? -1,
      items: suggestions.map((suggestion, index) => ({
        id: `${starter.id}:${turnId}:${index}`,
        prompt: suggestion.question,
        tier: "contextual",
        originTopicId: starter.id,
        originLabel,
      })),
    });
  }

  // Latest contextual group first; retain model order within each group and
  // editorial order among remaining starters. No new lineage or tiers.
  return [...groups.sort((a, b) => b.turnIndex - a.turnIndex).flatMap(group => group.items), ...remaining];
}
