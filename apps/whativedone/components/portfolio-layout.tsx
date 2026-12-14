import type { ReactNode } from "react";

export function PortfolioLayout({
  conversation, control,
}: {
  conversation: ReactNode;
  control: ReactNode;
}) {
  return (
    <section aria-label="Portfolio assistant" data-slot="conversation-layout">
      {conversation}
      {control}
    </section>
  );
}
