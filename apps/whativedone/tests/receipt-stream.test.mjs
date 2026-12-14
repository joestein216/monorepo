import assert from "node:assert/strict";
import { test } from "node:test";
import { simulateReadableStream, readUIMessageStream, validateUIMessages } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { createPortfolioTools } from "../lib/portfolio-tools.ts";
import { guardPortfolioStream } from "../lib/chat-stream.ts";

import { streamPortfolioTurn } from "../lib/portfolio-generation.ts";
import { getPromptSuggestions } from "../lib/portfolio-navigation.ts";
import { portfolioFallbackModel } from "../lib/model-fallback.ts";
import { activeAttemptParts, textOnlyHistory } from "../lib/portfolio-history.ts";

const context = { about: null, technologies: [], projects: [], roles: [{
  _id: "role-example-company", company: "Example Company", title: "Lead Engineer", dateRange: "2015–2019", technologies: [],
  achievements: [{ _key: "booking", bullet: "Built standalone booking.", deepDive: "Decoupled legacy APIs.", technologies: [] }],
}] };

test("real SDK streaming preserves hydrated receipts when optional suggestions are absent or invalid", async () => {
  for (const invalidSuggestions of [false, true]) {
    const tools = createPortfolioTools(context);
    const model = new MockLanguageModelV4({ doStream: async () => ({ stream: simulateReadableStream({ chunks: [
      { type: "text-start", id: "summary" },
      { type: "text-delta", id: "summary", delta: "Pat decoupled booking from legacy APIs." },
      { type: "text-end", id: "summary" },
      { type: "tool-call", toolCallId: "receipts", toolName: "showReceipts", input: JSON.stringify({ receipts: [{
        id: "booking", type: "role", relevanceScore: 95, tailoredNarrative: "Pat built standalone booking. He decoupled the legacy APIs.",
      }] }) },
      ...(invalidSuggestions ? [{ type: "tool-call", toolCallId: "suggestions", toolName: "suggestFollowUps", input: JSON.stringify({ suggestions: "not-an-array" }) }] : []),
      { type: "finish", finishReason: { unified: "tool-calls", raw: undefined }, usage: {
        inputTokens: { total: 10, noCache: 10 }, outputTokens: { total: 20, text: 20 },
      } },
    ] }) }) });
    const stream = streamPortfolioTurn({ model, messages: [{ role: "user", content: "How does Pat modernize legacy platforms?" }], tools }, { onError: () => "Optional suggestions unavailable." });
    const chunks = await Array.fromAsync(stream
      .pipeThrough(guardPortfolioStream(new AbortController().signal)));
    assert.equal(chunks.some((chunk) => chunk.type === "error"), false);
    const receipts = chunks.find((chunk) => chunk.type === "tool-output-available" && chunk.toolCallId === "receipts").output;
    assert.equal(receipts.length, 1);
    assert.equal(receipts[0].type, "achievement");
    assert.equal(receipts[0].company, "Example Company");
    assert.equal(receipts[0].matchReason, undefined);
    assert.equal(model.doStreamCalls.length, 1, "no extra model call to obtain or repair suggestions");
    assert.equal(chunks.some((chunk) => chunk.type === "tool-input-error"), false, "invalid tool parts are withheld");

    // Failed optional calls must also remain loadable on the next conversation turn.
    const snapshots = await Array.fromAsync(readUIMessageStream({ stream: ReadableStream.from(chunks) }));
    const messages = await validateUIMessages({ messages: [snapshots.at(-1)], tools });
    assert.ok(messages[0].parts.some((part) => part.type === "text" && part.text.includes("Pat decoupled")));
  }
});

const summaryChunks = [
  { type: "text-start", id: "summary" },
  { type: "text-delta", id: "summary", delta: "Pat decoupled booking from legacy APIs." },
  { type: "text-end", id: "summary" },
];
const receiptChunk = { type: "tool-call", toolCallId: "receipt-recovery", toolName: "showReceipts", input: JSON.stringify({ receipts: [{
  id: "booking", relevanceScore: 95, tailoredNarrative: "Pat built standalone booking. He decoupled the legacy APIs.",
}] }) };
function response(chunks, reason = "stop") {
  return { stream: simulateReadableStream({ chunks: [...chunks, {
    type: "finish", finishReason: { unified: reason, raw: undefined }, usage: {
      inputTokens: { total: 10, noCache: 10 }, outputTokens: { total: 20, text: 20 },
    },
  }] }) };
}
async function runTurn(responses) {
  const model = new MockLanguageModelV4({ doStream: responses });
  const fallback = portfolioFallbackModel([{ id: "test-model", model }]);
  const stream = streamPortfolioTurn({ model: fallback.model, messages: [{ role: "user", content: "How does Pat modernize legacy platforms?" }],
    tools: createPortfolioTools(context) }, { getModelId: fallback.getModelId, restartModel: fallback.restart, onError: () => "Generation failed." });
  const chunks = await Array.fromAsync(stream.pipeThrough(guardPortfolioStream(new AbortController().signal)));
  const snapshots = await Array.fromAsync(readUIMessageStream({ stream: ReadableStream.from(chunks), onError: () => {} }));
  const rawMessage = snapshots.at(-1);
  const message = { ...rawMessage, parts: activeAttemptParts(rawMessage.parts) };
  return { model, chunks, message, rawMessage };
}

test("receipts-first turns discard provisional receipts and retry the complete answer", async () => {
  const newReceipt = { ...receiptChunk, toolCallId: "fresh-receipt" };
  const { model, chunks, message } = await runTurn([response([receiptChunk], "tool-calls"), response([...summaryChunks, newReceipt], "tool-calls")]);
  assert.equal(model.doStreamCalls.length, 2);
  assert.notDeepEqual(model.doStreamCalls[1].toolChoice, { type: "none" });
  assert.equal(chunks.filter(chunk => chunk.type === "data-answerAttempt").length, 1);
  assert.equal(chunks.some(chunk => chunk.toolCallId === receiptChunk.toolCallId), false);
  assert.equal(chunks.filter(chunk => chunk.type === "tool-output-available").length, 1);
  assert.equal(chunks.filter(chunk => chunk.type === "start").length, 1);
  assert.equal(chunks.filter(chunk => chunk.type === "finish").length, 1);
  assert.equal(chunks.some(chunk => chunk.type === "error"), false);
  assert.equal(message.parts.filter(part => part.type === "text").map(part => part.text).join(""), summaryChunks[1].delta);
  assert.equal(message.parts.find(part => part.type === "tool-showReceipts").toolCallId, "fresh-receipt");
  assert.deepEqual(model.doStreamCalls[1].prompt, model.doStreamCalls[0].prompt, "fresh retry uses original context");
});

test("prose-only turns allow one optional enrichment call without forcing receipts", async () => {
  const { model, chunks, message } = await runTurn([response(summaryChunks), response([])]);
  assert.equal(model.doStreamCalls.length, 2);
  assert.equal(chunks.filter(chunk => chunk.type === "start").length, 1);
  assert.equal(chunks.filter(chunk => chunk.type === "finish").length, 1);
  assert.equal(chunks.some(chunk => chunk.type === "error" || chunk.type === "tool-output-available"), false);
  assert.equal(message.parts.filter(part => part.type === "text").length, 1);
  assert.equal(message.parts.find(part => part.type === "text").text, summaryChunks[1].delta);
});
test("empty recovery stops at two calls with an operational summary", async () => {
  const { model, chunks, message } = await runTurn([response([]), response([])]);
  assert.equal(model.doStreamCalls.length, 2);
  assert.equal(chunks.some(chunk => chunk.type === "error"), false);
  assert.match(message.parts.find(part => part.type === "text").text, /couldn’t complete/);
});
test("unconfirmed truncated prose is discarded and replaced by a fresh answer", async () => {
  const truncated = summaryChunks.map(chunk => chunk.type === "text-delta" ? { ...chunk, delta: "Unconfirmed fragment" } : chunk);
  const { model, chunks, message, rawMessage } = await runTurn([response(truncated, "length"), response([...summaryChunks, receiptChunk], "tool-calls")]);
  assert.equal(model.doStreamCalls.length, 2);
  assert.equal(chunks.filter(chunk => chunk.type === "data-answerAttempt").length, 1);
  assert.equal(chunks.some(chunk => chunk.type === "error"), false);
  assert.equal(message.parts.filter(part => part.type === "text").map(part => part.text).join(""), summaryChunks[1].delta);
  assert.deepEqual(textOnlyHistory([rawMessage])[0].parts, [{ type: "text", text: summaryChunks[1].delta }]);
});

test("live tool parts expose contextual prompts ahead of every editorial starter", async () => {
  const questions = ["How does Pat decouple booking?", "How does Pat modernize legacy APIs?", "How does Pat isolate platform changes?"];
  const { model, chunks, message } = await runTurn([response([...summaryChunks, receiptChunk, {
    type: "tool-call", toolCallId: "follow-ups", toolName: "suggestFollowUps",
    input: JSON.stringify({ suggestions: questions.map(question => ({ question })) }),
  }], "tool-calls")]);
  const suggestions = getPromptSuggestions([
    { id: "legacy", question: "How does Pat modernize legacy platforms?" },
    { id: "payments", question: "How does Pat build payment systems?" },
  ], [{ id: "starter-turn", role: "user", parts: [{ type: "text", text: "How does Pat modernize legacy platforms?" }] }, message]);
  assert.equal(model.doStreamCalls.length, 1);
  assert.equal(chunks.some(chunk => chunk.type === "error"), false);
  assert.deepEqual(suggestions.map(item => item.prompt), [...questions, "How does Pat modernize legacy platforms?", "How does Pat build payment systems?"]);
  assert.deepEqual(suggestions.map(item => item.tier), ["contextual", "contextual", "contextual", "starter", "starter"]);
});

test("invalid optional suggestions do not block a fresh answer retry", async () => {
  const { model, chunks, message } = await runTurn([response([receiptChunk, {
    type: "tool-call", toolCallId: "bad-suggestions", toolName: "suggestFollowUps", input: JSON.stringify({ suggestions: "not-an-array" }),
  }], "tool-calls"), response(summaryChunks), response([])]);
  assert.equal(model.doStreamCalls.length, 3);
  assert.equal(chunks.some(chunk => chunk.type === "error" || chunk.type === "tool-output-available"), false);
  assert.equal(message.parts.find(part => part.type === "text").text, summaryChunks[1].delta);
});

test("real SDK preserves a partial exploration set through tool execution, UI validation, and the shared suggestion list", async () => {
  const questions = ["How can I contact Pat?", "What did Pat study?"];
  const { model, chunks, message } = await runTurn([response([...summaryChunks, {
    type: "tool-call", toolCallId: "explore", toolName: "suggestFollowUps", input: JSON.stringify({ suggestions: [null, { question: " " }, ...questions.map(question => ({ question }))] }),
  }], "tool-calls"), response([])]);
  assert.equal(model.doStreamCalls.length, 2);
  assert.equal(model.doStreamCalls[1].tools.some(tool => tool.name === "suggestFollowUps"), false, "enrichment must not replace accepted suggestions");
  const part = message.parts.find(part => part.type === "tool-suggestFollowUps");
  assert.deepEqual(part.output, questions.map(question => ({ question })));
  assert.equal(chunks.some(chunk => chunk.type === "tool-input-error" || chunk.type === "error"), false);
  await validateUIMessages({ messages: [message], tools: createPortfolioTools(context) });
  const items = getPromptSuggestions([{ id: "legacy", question: "How does Pat modernize legacy systems?" }], [{ id: "turn", role: "user", parts: [] }, message]);
  assert.deepEqual(items.map(item => item.prompt), [...questions, "How does Pat modernize legacy systems?"]);
});

test("model receipt assessments are observational and enrichment can still find validated evidence", async () => {
  const events = [];
  const tools = createPortfolioTools(context, (...event) => events.push(event));
  const model = new MockLanguageModelV4({ doStream: [
    response([...summaryChunks, { type: "tool-call", toolCallId: "assessment", toolName: "showReceipts", input: JSON.stringify({ receipts: [], selectionDecision: "not-needed", selectionNote: "The summary answers the question directly." }) }], "tool-calls"),
    response([receiptChunk], "tool-calls"),
  ] });
  const fallback = portfolioFallbackModel([{ id: "test", model }]);
  const stream = streamPortfolioTurn({ model: fallback.model, messages: [{ role: "user", content: "How does Pat modernize legacy systems?" }], tools, maxRetries: 0 },
    { restartModel: fallback.restart, onError: () => "Unavailable", record: (...event) => events.push(event) });
  const chunks = await Array.fromAsync(stream.pipeThrough(guardPortfolioStream(new AbortController().signal)));
  assert.equal(model.doStreamCalls.length, 2);
  assert.equal(events.find(event => event[0] === "receipts.checked")[2].modelSelection.decision, "not-needed");
  const evaluation = events.find(event => event[0] === "enrichment.evaluated")[2];
  assert.equal(evaluation.initialDecision, "not-needed");
  assert.equal(evaluation.acceptedReceipts, 1);
  assert.equal(evaluation.outcome, "added-receipts");
  assert.equal(chunks.find(chunk => chunk.type === "tool-output-available" && chunk.toolCallId === "receipt-recovery").output[0].company, "Example Company");
  const parsed = tools.showReceipts.inputSchema.parse({ receipts: JSON.parse(receiptChunk.input).receipts, selectionDecision: "invalid diagnostic value", selectionNote: 123 });
  assert.equal((await tools.showReceipts.execute(parsed, { toolCallId: "test", messages: [] })).length, 1, "optional diagnostic fields cannot reject valid receipts");
});
