import assert from "node:assert/strict";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { Conversation } from "../components/conversation.tsx";
import { ReceiptCard } from "../components/portfolio-content.tsx";
import { PortfolioResponse } from "../components/portfolio-response.tsx";

test("identical summary parts render once, preserving distinct text and first-seen order", () => {
  const first = "Joe builds grounded systems.";
  const second = "His evidence stays in Sanity.";
  const message = {
    id: "duplicate-step-text", role: "assistant",
    parts: [first, first, second, ` ${first} `, "", "  ", second].map((text) => ({ type: "text", text })),
  };
  const html = renderToStaticMarkup(React.createElement(PortfolioResponse, { message }));
  assert.equal(html.split(first).length - 1, 1);
  assert.equal(html.split(second).length - 1, 1);
  assert.match(html, new RegExp(`${first}\\n\\n${second}`));
});


test("multiple receipt tool calls share the server's per-turn maximum", () => {
  const receipt = (id, relevanceScore) => ({ type: "project", id, relevanceScore, matchReason: "Direct evidence", tailoredNarrative: `Vignette ${id}.`, title: id, technologies: [] });
  const message = { id: "repeated-tools", role: "assistant", parts: [
    { type: "data-receiptPolicy", data: { maximum: 3 } },
    { type: "tool-showReceipts", toolCallId: "one", state: "output-available", input: { receipts: [] }, output: [receipt("one", 50), receipt("two", 60), receipt("three", 70)] },
    { type: "text", text: "Joe has relevant work." },
    { type: "tool-showReceipts", toolCallId: "two", state: "output-available", input: { receipts: [] }, output: [receipt("one", 90), receipt("four", 80)] },
  ] };
  const html = renderToStaticMarkup(React.createElement(PortfolioResponse, { message }));
  assert.equal((html.match(/data-slot="receipt-card"/g) ?? []).length, 3);
  assert.ok(html.indexOf("Joe has relevant work.") < html.indexOf('aria-label="Receipts"'));
  assert.ok(html.indexOf("Vignette one.") < html.indexOf("Vignette four."));
  assert.ok(html.indexOf("Vignette four.") < html.indexOf("Vignette three."));
  assert.equal(html.includes("Vignette two."), false);
  assert.equal(html.includes("Show all"), false);
  // The next turn can use a larger published maximum without reloading the page.
  message.parts[0].data.maximum = 6;
  const expanded = renderToStaticMarkup(React.createElement(PortfolioResponse, { message }));
  assert.equal((expanded.match(/data-slot="receipt-card"/g) ?? []).length, 4);
  assert.ok(expanded.includes("Vignette two."));
});

test("request progress stays visible during prose, tool hydration, and recovery gaps", () => {
  const message = { id: "stream", role: "assistant", parts: [
    { type: "text", text: "Joe built this system.", state: "streaming" },
    { type: "tool-showReceipts", toolCallId: "pending", state: "input-streaming" },
  ] };
  const prose = renderToStaticMarkup(React.createElement(PortfolioResponse, { message, streaming: true }));
  assert.ok(prose.includes('data-slot="stream-cursor"'));
  assert.ok(prose.includes("Pulling receipts…"));
  message.parts[0].state = "done";
  const tools = renderToStaticMarkup(React.createElement(PortfolioResponse, { message, streaming: true }));
  assert.equal(tools.includes('data-slot="stream-cursor"'), false);
  assert.ok(tools.includes("Pulling receipts…"));
  assert.equal(tools.includes('data-slot="receipt-list"'), false, "unfinished receipts have no empty section");
  // A recovery step can begin after a tool finishes, before any text arrives.
  message.parts = [{ type: "tool-showReceipts", toolCallId: "done", state: "output-available", input: { receipts: [] }, output: [] }];
  const recovery = renderToStaticMarkup(React.createElement(PortfolioResponse, { message, streaming: true }));
  assert.ok(recovery.includes("Pulling receipts…"));
  message.parts = [];
  assert.ok(renderToStaticMarkup(React.createElement(PortfolioResponse, { message, streaming: true })).includes("Pulling receipts…"));
  assert.equal(renderToStaticMarkup(React.createElement(PortfolioResponse, { message, streaming: false })).includes("Pulling receipts…"), false);
});


test("receipts without reasons retain the score and vignette but have no explanation trigger", () => {
  const receipt = { type: "project", id: "no-reason", title: "Portfolio", relevanceScore: 91, tailoredNarrative: "Joe built grounded systems.", technologies: [] };
  const html = renderToStaticMarkup(React.createElement(ReceiptCard, { receipt }));
  assert.ok(html.includes(receipt.tailoredNarrative));
  assert.ok(html.includes('Relevance score 91 out of 100.'));
  assert.equal(html.includes('data-slot="info-trigger"'), false);
  assert.equal(html.includes("Click for reasoning"), false);
});


test("Conversation renders in isolation with one reading sequence and completion action", () => {
  const receipt = { type: "project", id: "one", relevanceScore: 90, tailoredNarrative: "A receipt.", title: "Project", technologies: [] };
  const question = { id: "q", role: "user", parts: [{ type: "text", text: "A question?" }] };
  const answer = { id: "a", role: "assistant", parts: [
    { type: "text", text: "An answer." },
    { type: "tool-showReceipts", toolCallId: "one", state: "output-available", input: { receipts: [] }, output: [receipt] },
    { type: "data-trace", data: { id: "trace", sequence: 0, event: "delivery.completed", label: "Completed response", state: "complete", at: "2026-12-05T00:00:00.000Z", elapsedMs: 100, details: {} } },
  ] };
  const markup = (messages, busy) => renderToStaticMarkup(React.createElement(Conversation, { welcome: React.createElement("section", { "data-slot": "test-welcome" }, "Welcome"), messages, busy, onResetConversation() {} }));
  const dom = new JSDOM(markup([question, answer], false));
  try {
    const doc = dom.window.document;
    const turnList = doc.querySelector('[data-slot="turn-list"]');
    assert.equal(turnList.previousElementSibling.dataset.slot, "test-welcome");
    const turns = [...turnList.children];
    assert.deepEqual(turns.map(turn => turn.dataset.slot), ["user-turn", "assistant-turn"]);
    assert.equal(turns[0].querySelector("h2").tabIndex, -1);
    assert.equal(turns[1].getAttribute("aria-busy"), "false");
    assert.deepEqual([...turns[1].children].map(child => child.dataset.slot ?? child.getAttribute("aria-label")), [
      "summary-block", "Receipts", "conversation-actions", "processing-trail",
    ]);
    assert.equal(doc.querySelectorAll('[data-slot="conversation-actions"]').length, 1);
    assert.equal(doc.querySelector('[data-slot="control"]'), null);
  } finally { dom.window.close(); }
  const streaming = new JSDOM(markup([question, answer], true));
  try {
    const doc = streaming.window.document;
    assert.equal(doc.querySelector('[data-slot="assistant-turn"]').getAttribute("aria-busy"), "true");
    assert.equal(doc.querySelector('[data-slot="conversation-actions"]'), null);
    assert.ok(doc.querySelector('[data-slot="processing-activity"]'));
  } finally { streaming.window.close(); }
  const next = { ...question, id: "next" };
  const pending = new JSDOM(markup([question, answer, next], true));
  try {
    const doc = pending.window.document;
    assert.equal(doc.querySelector('[data-slot="assistant-turn"]').getAttribute("aria-busy"), "false");
    assert.equal(doc.querySelector('[data-slot="conversation-actions"]'), null);
    assert.ok(doc.querySelector('[data-slot="receipts-status"]'));
  } finally { pending.window.close(); }
});
