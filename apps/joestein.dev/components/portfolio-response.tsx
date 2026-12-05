"use client";

import type { PortfolioMessage, PortfolioReceipt } from "@/lib/portfolio-tools";
import { TurnTrace } from "./turn-trace";
import { DownloadsSection, Overview, ReceiptCard } from "./portfolio-content";
import { resolveReceiptMaximum } from "@/lib/receipt-policy";

export function ResponseProgress() {
  return <p data-slot="receipts-status" role="status" aria-live="polite">Pulling receipts…</p>;
}

export function PortfolioResponse({ message, streaming = false, onResetConversation }: { message: PortfolioMessage; streaming?: boolean; onResetConversation?: () => void }) {
  const textParts = message.parts.filter((part) => part.type === "text");
  const proseStreaming = streaming && textParts.some((part) => part.state === "streaming");
  const summary = [...new Set(message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text.trim())
    .filter(Boolean))]
    .join("\n\n");
  const receiptCalls = message.parts.filter((part) => part.type === "tool-showReceipts");
  const receiptsById = new Map<string, PortfolioReceipt>();
  // The server supplies this turn's policy, independently of page-load settings
  // and diagnostics. Existing turns keep their original rendering budget.
  const policy = message.parts.find(part => part.type === "data-receiptPolicy");
  const receiptMaximum = resolveReceiptMaximum(policy?.data.maximum);

  // Keep text above the cards regardless of the order of streamed tool parts.
  // Enforce this turn's shared budget even across repeated tool calls.
  for (const part of receiptCalls) {
    if (part.state !== "output-available") continue;
    for (const receipt of part.output) {
      const identity = `${receipt.type}:${receipt.id}`;
      const existing = receiptsById.get(identity);
      if (!existing || receipt.relevanceScore > existing.relevanceScore) {
        receiptsById.set(identity, receipt);
      }
    }
  }
  const receipts = [...receiptsById.values()].sort((a, b) => b.relevanceScore - a.relevanceScore);
  const visibleReceipts = receipts.slice(0, receiptMaximum);

  const events = message.parts.filter(part => part.type === "data-trace").map(part => part.data);
  return <>
    {message.role === "user" ? <h2 data-slot="user-query" tabIndex={-1}>{summary}</h2> : <p data-slot="summary-block" aria-label="Summary">{summary}{proseStreaming && <span data-slot="stream-cursor" aria-hidden="true" />}</p>}
    {message.role === "assistant" && streaming && events.length === 0 && <ResponseProgress />}
    {visibleReceipts.length > 0 && <section aria-label="Receipts">
      <h3 data-slot="visually-hidden">Supporting receipts</h3>
      <ul aria-label="Receipts" data-slot="receipt-list" role="list">
        {visibleReceipts.map((receipt) => <li key={`${receipt.type}:${receipt.id}`}>
          <ReceiptCard receipt={receipt} />
        </li>)}
      </ul>
    </section>}
    {message.parts.map((part) => {
      if (part.type !== "tool-showDownloads" && part.type !== "tool-showOverview") return null;
      if (part.state !== "output-available") return null;
      return part.type === "tool-showDownloads"
        ? <DownloadsSection key={part.toolCallId} downloads={part.output} />
        : <Overview key={part.toolCallId} context={part.output} />;
    })}
    {message.role === "assistant" && !streaming && onResetConversation && <footer data-slot="conversation-actions"><button type="button" onClick={onResetConversation}>Start a new conversation</button></footer>}
    {message.role === "assistant" && <TurnTrace events={events} streaming={streaming} delivered={{ summary, receipts: visibleReceipts,
      sections: message.parts.filter(part => (part.type === "tool-showDownloads" || part.type === "tool-showOverview") && part.state === "output-available") }} />}
  </>;
}
