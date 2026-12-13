import assert from "node:assert/strict";
import { test } from "node:test";
import { createUIMessageStream, readUIMessageStream, simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { createTurnDiagnostics, diagnosticError } from "../lib/turn-diagnostics.ts";
import { textOnlyHistory } from "../lib/portfolio-history.ts";
import { createPortfolioTools } from "../lib/portfolio-tools.ts";
import { portfolioFallbackModel } from "../lib/model-fallback.ts";
import { streamPortfolioTurn } from "../lib/portfolio-generation.ts";
import { guardPortfolioStream } from "../lib/chat-stream.ts";

const context = { about: { contact: { email: "pat@example.com" } }, technologies: [], projects: [], roles: [{
  _id: "role", company: "Example Company", title: "Engineer", dateRange: "2013–2018", technologies: [],
  achievements: [{ _key: "booking", bullet: "Built booking", deepDive: "Decoupled APIs", technologies: [] }],
}] };
const finish = reason => ({ type: "finish", finishReason: { unified: reason, raw: undefined }, usage: { inputTokens: { total: 10 }, outputTokens: { total: 20 } } });
const text = [ { type: "text-start", id: "summary" }, { type: "text-delta", id: "summary", delta: "Pat built booking workflows." }, { type: "text-end", id: "summary" } ];

test("trace snapshots are ordered, immutable, and errors exclude transport secrets", () => {
  const events = [];
  const trace = createTurnDiagnostics(event => events.push(event), "turn");
  const input = { question: "Test" };
  trace.record("start", "Started", input, "running"); input.question = "mutated";
  trace.record("end", "Finished", { output: "Answer" });
  assert.equal(events[0].details.question, "Test");
  assert.deepEqual(events.map(event => event.id), ["turn:0", "turn:1"]);
  assert.deepEqual(events.map(event => event.sequence), [0, 1]);
  const safe = diagnosticError(Object.assign(new Error("?key=AIzaSecret Bearer token sb_secret_private"), { requestBody: "private", headers: { Authorization: "secret" }, statusCode: 429 }));
  assert.equal(safe.statusCode, 429);
  assert.equal(safe.headers, undefined);
  assert.doesNotMatch(JSON.stringify(safe), /AIzaSecret|sb_secret_private|Bearer token|requestBody/);
});

test("real SDK data parts expose raw proposals, rejection rules, fallback and delivered output", async () => {
  const rawReceipts = { receipts: [
    { id: "missing", relevanceScore: 99, tailoredNarrative: "Unknown evidence." },
    { id: "booking", relevanceScore: 90, tailoredNarrative: "Pat built booking. He decoupled APIs.", extra: "original provider field" },
  ] };
  const primary = new MockLanguageModelV4({ doStream: () => { throw Object.assign(new Error("Quota exceeded"), { statusCode: 429 }); } });
  const secondary = new MockLanguageModelV4({ doStream: async () => ({ stream: simulateReadableStream({ chunks: [...text,
    { type: "tool-call", toolCallId: "receipts", toolName: "showReceipts", input: JSON.stringify(rawReceipts) },
    { type: "tool-call", toolCallId: "suggestions", toolName: "suggestFollowUps", input: '{"suggestions":"not-an-array"}' }, finish("tool-calls"),
  ] }) }) });
  const stream = createUIMessageStream({ execute: async ({ writer }) => {
    writer.write({ type: "start" });
    writer.write({ type: "data-receiptPolicy", data: { maximum: 6 } });
    const trace = createTurnDiagnostics(event => writer.write({ type: "data-trace", id: event.id, data: event }));
    const tools = createPortfolioTools(context, trace.record);
    const fallback = portfolioFallbackModel([{ id: "primary", model: primary }, { id: "secondary", model: secondary }], trace.record);
    const answer = streamPortfolioTurn({ model: fallback.model, tools, messages: [{ role: "user", content: "Tell me about booking." }], maxRetries: 0, onError: () => {} },
      { onError: () => "Unavailable", getModelId: fallback.getModelId, record: trace.record, sendStart: false });
    for await (const chunk of answer.pipeThrough(guardPortfolioStream(new AbortController().signal, undefined, { record: trace.record }))) {
      if (chunk.type !== "finish") writer.write(chunk);
    }
    writer.write({ type: "finish", finishReason: "stop" });
  } });
  const chunks = await Array.fromAsync(stream);
  const message = (await Array.fromAsync(readUIMessageStream({ stream: ReadableStream.from(chunks) }))).at(-1);
  const events = message.parts.filter(part => part.type === "data-trace").map(part => part.data);
  assert.equal(message.parts.find(part => part.type === "data-receiptPolicy").data.maximum, 6);
  assert.equal(new Set(events.map(event => event.id)).size, events.length);
  assert.ok(events.some(event => event.event === "model.fallback" && event.details.nextModel === "secondary"));
  const provider = events.find(event => event.event === "model.returned");
  assert.ok(provider.details.output.some(part => part.type === "tool-call" && part.input.includes("original provider field")));
  const checked = events.find(event => event.event === "receipts.checked").details;
  assert.deepEqual(checked.classification.accepted, ["booking"]);
  assert.deepEqual(checked.classification.excluded, [{ id: "missing", reason: "unknown-or-ambiguous-id" }]);
  assert.equal(checked.output[0].company, "Example Company");
  assert.ok(events.some(event => event.event === "tool.withheld" && event.details.classification === "tool-input-error"));
  assert.ok(events.some(event => event.event === "generation.output" && event.details.toolCalls.some(call => call.invalid && call.error)));
  assert.equal(events.at(-1).event, "delivery.completed");
  assert.equal(events.at(-1).details.output.status, "answered");
  assert.equal(message.parts.filter(part => part.type === "text").map(part => part.text).join(""), text[1].delta);
  assert.equal(message.parts.some(part => part.state === "output-error"), false);
  assert.equal(chunks.some(chunk => chunk.type === "error"), false);
  assert.equal(chunks.filter(chunk => chunk.type === "start").length, 1);
  assert.equal(chunks.filter(chunk => chunk.type === "finish").length, 1);
  assert.equal(secondary.doStreamCalls.length, 1);
  const history = textOnlyHistory([message, { id: "next", role: "user", parts: [{ type: "text", text: "How can I contact Pat?" }] }]);
  assert.ok(history.every(item => item.parts.every(part => part.type === "text")));
  assert.equal(JSON.stringify(history).includes("receiptPolicy"), false);
  assert.equal(JSON.stringify(history).includes("original provider field"), false);
});
