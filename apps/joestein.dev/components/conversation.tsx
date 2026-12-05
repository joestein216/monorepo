import type { PortfolioMessage } from "@/lib/portfolio-tools";
import { PortfolioResponse, ResponseProgress } from "./portfolio-response";

export function Conversation({
  messages, busy, onResetConversation,
}: {
  messages: PortfolioMessage[];
  busy: boolean;
  onResetConversation: () => void;
}) {
  const latest = messages.at(-1);

  return (
    <section aria-label="Responses" data-slot="conversation-canvas">
      <h2 data-slot="visually-hidden">Conversation</h2>
      <section data-slot="turn-list" aria-label="Conversation turns">
        {messages.map((message) => {
          const isAssistant = message.role === "assistant";
          const isLatest = message.id === latest?.id;

          return (
            <article key={message.id} data-slot={isAssistant ? "assistant-turn" : "user-turn"}
              aria-busy={isAssistant ? busy && isLatest : undefined}>
              <PortfolioResponse message={message}
                streaming={busy && isLatest}
                onResetConversation={!busy && isAssistant && isLatest ? onResetConversation : undefined}
              />
            </article>
          );
        })}
        {busy && latest?.role !== "assistant" && <ResponseProgress />}
      </section>
    </section>
  );
}
