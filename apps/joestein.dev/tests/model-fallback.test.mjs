import assert from "node:assert/strict";
import { test } from "node:test";
import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { portfolioModelIds, isRateLimitError, isServiceUnavailableError, classifyModelFailure, ModelsUnavailableError, portfolioFallbackModel } from "../lib/model-fallback.ts";
import { streamPortfolioTurn } from "../lib/portfolio-generation.ts";
import { createPortfolioTools } from "../lib/portfolio-tools.ts";
import { guardPortfolioStream, rateLimitMessage, recoveryMessage } from "../lib/chat-stream.ts";
import { activeAttemptParts } from "../lib/portfolio-history.ts";

const params = { prompt: [] };
const limited = () => Object.assign(new Error("Quota exceeded"), { statusCode: 429 });
const unavailable = () => Object.assign(new Error("This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later."), { statusCode: 503 });
const finish = { type: "finish", finishReason: { unified: "stop", raw: undefined }, usage: {
  inputTokens: { total: 1, noCache: 1 }, outputTokens: { total: 1, text: 1 },
} };
function candidate(id, output) {
  const model = new MockLanguageModelV4({ modelId: id, doStream: async options => {
    if (typeof output === "function") return output(options);
    return { stream: simulateReadableStream({ chunks: output }) };
  } });
  return { id, model };
}
const text = [ { type: "text-start", id: "summary" }, { type: "text-delta", id: "summary", delta: "Joe builds grounded systems." }, { type: "text-end", id: "summary" }, finish ];
const read = async model => Array.fromAsync((await model.doStream(params)).stream);

test("requested fallback order is stable and primary model is never tried twice", () => {
  assert.deepEqual(portfolioModelIds(), ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash", "gemini-3.6-flash"]);
  assert.deepEqual(portfolioModelIds("gemini-3.8-flash"), ["gemini-3.8-flash", "gemini-3.1-flash-lite", "gemini-3.6-flash"]);
});

test("classifies numeric, structured, and wrapped quota errors without treating other failures as quotas", () => {
  for (const error of [limited(), new Error("RESOURCE_EXHAUSTED"), new Error("Rate limit reached"),
    { responseBody: JSON.stringify({ error: { status: "RESOURCE_EXHAUSTED" } }) }, { cause: limited() }, { errors: [limited()] }]) assert.equal(isRateLimitError(error), true);
  for (const error of [new Error("Network failure"), { statusCode: 503, message: "High demand" }, { statusCode: 401 }, null]) assert.equal(isRateLimitError(error), false);
});

test("thrown quota and pre-output error chunks advance in order without leaking failed chunks", async () => {
  const first = candidate("primary", () => { throw limited(); });
  const second = candidate("secondary", [{ type: "stream-start", warnings: [] }, { type: "error", error: limited() }]);
  const third = candidate("third", text);
  const fallback = portfolioFallbackModel([first, second, third]);
  assert.deepEqual(await read(fallback.model), text);
  assert.equal(fallback.getModelId(), "third");
  for (const item of [first, second, third]) assert.equal(item.model.doStreamCalls.length, 1);
});

test("successful primary makes no fallback calls; unrelated errors fail immediately", async () => {
  const unused = candidate("unused", text);
  const successful = portfolioFallbackModel([candidate("primary", text), unused]);
  assert.deepEqual(await read(successful.model), text);
  for (const statusCode of [400, 401, 403, 404, 500, 502, 504]) {
    const error = Object.assign(new Error("Request failed"), { statusCode });
    const broken = portfolioFallbackModel([candidate("primary", () => { throw error; }), unused]);
    await assert.rejects(() => read(broken.model), received => received === error);
  }
  assert.equal(unused.model.doStreamCalls.length, 0);
});

test("service unavailability classification handles structured and wrapped errors without widening to generic failures", () => {
  for (const error of [unavailable(), { status: 503 }, { code: 503 }, { status: "UNAVAILABLE" },
    { responseBody: JSON.stringify({ error: { code: 503, status: "UNAVAILABLE" } }) },
    { cause: unavailable() }, { error: unavailable() }, { lastError: unavailable() }, { errors: [unavailable()] },
    new Error("Service unavailable"), new Error("UNAVAILABLE: Please try again later")]) assert.equal(isServiceUnavailableError(error), true);
  const cyclic = {}; cyclic.cause = cyclic;
  for (const error of [limited(), cyclic, null, new Error("Feature unavailable"), new Error("Network failure"), { statusCode: 401 }, { statusCode: 500 }]) assert.equal(isServiceUnavailableError(error), false);
});

test("503 and pre-output UNAVAILABLE stream chunks fall back once per model with distinct diagnostics", async () => {
  const events = [];
  const first = candidate("primary", () => { throw unavailable(); });
  const second = candidate("secondary", [{ type: "stream-start", warnings: [] }, { type: "error", error: { status: "UNAVAILABLE" } }]);
  const third = candidate("third", text);
  const fallback = portfolioFallbackModel([first, second, third], (...event) => events.push(event));
  const signal = new AbortController().signal;
  assert.deepEqual(await Array.fromAsync((await fallback.model.doStream({ ...params, abortSignal: signal })).stream), text);
  assert.equal(fallback.getModelId(), "third");
  for (const item of [first, second, third]) {
    assert.equal(item.model.doStreamCalls.length, 1);
    assert.equal(item.model.doStreamCalls[0].abortSignal, signal, "all candidates share the original deadline/cancellation signal");
  }
  const failures = events.filter(event => event[0] === "model.failure");
  assert.ok(failures.every(event => event[2].classification.serviceUnavailable && !event[2].classification.rateLimited));
  assert.ok(events.filter(event => event[0] === "model.fallback").every(event => event[2].reason === "service-unavailable"));
});

test("503 after text or tool output and during a subsequent completion never switches models", async () => {
  for (const output of [[text[0], text[1]], [{ type: "tool-call", toolCallId: "receipts", toolName: "showReceipts", input: '{"receipts":[]}' }]]) {
    const primary = candidate("primary", [...output, { type: "error", error: unavailable() }]);
    const unused = candidate("unused", text);
    const fallback = portfolioFallbackModel([primary, unused]);
    const chunks = await read(fallback.model);
    assert.equal(chunks.at(-1).type, "error");
    assert.equal(unused.model.doStreamCalls.length, 0);
    primary.model.doStream = async () => { throw unavailable(); };
    await assert.rejects(() => read(fallback.model), isServiceUnavailableError);
    assert.equal(unused.model.doStreamCalls.length, 0);
  }
});

test("quota after text starts never restarts the answer or switches a completion step", async () => {
  const primary = candidate("primary", [text[0], text[1], { type: "error", error: limited() }]);
  const unused = candidate("unused", text);
  const fallback = portfolioFallbackModel([primary, unused]);
  const chunks = await read(fallback.model);
  assert.equal(chunks.at(-1).type, "error");
  assert.equal(unused.model.doStreamCalls.length, 0);
  // Even before new chunks, a completion call cannot switch the model once a
  // previous step has already exposed text or tools in this same turn.
  primary.model.doStream = async () => { throw limited(); };
  await assert.rejects(() => read(fallback.model), isRateLimitError);
  assert.equal(unused.model.doStreamCalls.length, 0);
});

test("all-model exhaustion becomes an operational summary instead of an error banner", async () => {
  const candidates = portfolioModelIds().map((id, index) => candidate(id, () => { throw index % 2 ? unavailable() : limited(); }));
  const fallback = portfolioFallbackModel(candidates);
  const stream = streamPortfolioTurn({ model: fallback.model, messages: [{ role: "user", content: "Test portfolio rendering." }],
    tools: createPortfolioTools({ about: null, roles: [], projects: [], technologies: [] }), maxRetries: 0, onError: () => {},
  }, { getModelId: fallback.getModelId, onError: error => error instanceof ModelsUnavailableError ? rateLimitMessage : "Unexpected error" });
  const chunks = await Array.fromAsync(stream.pipeThrough(guardPortfolioStream(new AbortController().signal)));
  assert.equal(chunks.some(chunk => chunk.type === "error"), false);
  assert.equal(chunks.filter(chunk => chunk.type === "text-delta").map(chunk => chunk.delta).join(""), recoveryMessage);
  for (const item of candidates) assert.equal(item.model.doStreamCalls.length, 1);
});

test("successful fallback streams one summary and executes its receipt renderer exactly once", async () => {
  const primary = candidate("primary", () => { throw unavailable(); });
  const secondary = candidate("secondary", [...text.slice(0, -1), {
    type: "tool-call", toolCallId: "receipts", toolName: "showReceipts", input: JSON.stringify({ receipts: [] }),
  }, { ...finish, finishReason: { unified: "tool-calls", raw: undefined } }]);
  const fallback = portfolioFallbackModel([primary, secondary]);
  const tools = createPortfolioTools({ about: null, roles: [], projects: [], technologies: [] });
  let executions = 0;
  const execute = tools.showReceipts.execute;
  // This orchestration test isolates a successful, nonempty validated tool result.
  tools.showReceipts.execute = async (...args) => { executions++; await execute(...args); return [{ id: "accepted-receipt" }]; };
  const stream = streamPortfolioTurn({ model: fallback.model, messages: [{ role: "user", content: "Show Joe’s engineering work." }],
    tools, maxRetries: 0, onError: () => {},
  }, { getModelId: fallback.getModelId, onError: () => "Unexpected error" });
  const chunks = await Array.fromAsync(stream.pipeThrough(guardPortfolioStream(new AbortController().signal)));
  assert.equal(chunks.filter(chunk => chunk.type === "text-delta").length, 1);
  assert.equal(chunks.filter(chunk => chunk.type === "tool-output-available").length, 1);
  assert.equal(chunks.filter(chunk => chunk.type === "start").length, 1);
  assert.equal(chunks.filter(chunk => chunk.type === "finish").length, 1);
  assert.equal(chunks.some(chunk => chunk.type === "error"), false);
  assert.equal(executions, 1);
  assert.equal(fallback.getModelId(), "secondary");
});

test("shared cancellation prevents additional model attempts", async () => {
  for (const failure of [limited, unavailable]) {
    const controller = new AbortController();
    const unused = candidate("unused", text);
    const primary = candidate("primary", () => { controller.abort(); throw failure(); });
    const fallback = portfolioFallbackModel([primary, unused]);
    await assert.rejects(() => fallback.model.doStream({ ...params, abortSignal: controller.signal }));
    assert.equal(unused.model.doStreamCalls.length, 0);
  }
});

function turn(fallback, tools = createPortfolioTools({ about: null, roles: [], projects: [], technologies: [] })) {
  return streamPortfolioTurn({ model: fallback.model, messages: [{ role: "user", content: "Test portfolio rendering." }],
    tools, maxRetries: 0, onError: () => {},
  }, { getModelId: fallback.getModelId, restartModel: fallback.restart, onError: () => "Unexpected error" });
}
const deliveredProse = chunks => activeAttemptParts(chunks).filter(chunk => chunk.type === "text-delta").map(chunk => chunk.delta).join("");

test("discarding a tool-only attempt releases model affinity for a fresh answer", async () => {
  let calls = 0;
  const first = candidate("primary", () => {
    if (++calls > 1) throw unavailable();
    return { stream: simulateReadableStream({ chunks: [
      { type: "tool-call", toolCallId: "orphan", toolName: "showReceipts", input: '{"receipts":[]}' },
      { ...finish, finishReason: { unified: "tool-calls", raw: undefined } },
    ] }) };
  });
  const second = candidate("secondary", text);
  const fallback = portfolioFallbackModel([first, second]);
  const chunks = await Array.fromAsync(turn(fallback).pipeThrough(guardPortfolioStream(new AbortController().signal)));
  assert.equal(deliveredProse(chunks), text[1].delta);
  assert.equal(chunks.filter(chunk => chunk.type === "data-answerAttempt").length, 1);
  assert.equal(chunks.some(chunk => chunk.toolCallId === "orphan"), false);
  assert.equal(fallback.getModelId(), "secondary");
});

test("interrupted unconfirmed prose is superseded, and evidence enrichment retains the successful model", async () => {
  let calls = 0;
  const first = candidate("primary", () => {
    if (++calls === 1) return { stream: simulateReadableStream({ chunks: [text[0], { ...text[1], delta: "Incomplete..." }, { type: "error", error: Object.assign(new Error("Internal server error"), { statusCode: 500 }) }] }) };
    if (calls === 2) return { stream: simulateReadableStream({ chunks: text }) };
    throw unavailable();
  });
  const unused = candidate("unused", text);
  const fallback = portfolioFallbackModel([first, unused]);
  const chunks = await Array.fromAsync(turn(fallback).pipeThrough(guardPortfolioStream(new AbortController().signal)));
  assert.equal(deliveredProse(chunks), text[1].delta);
  assert.equal(calls, 3);
  assert.equal(unused.model.doStreamCalls.length, 0);
  assert.equal(chunks.some(chunk => chunk.type === "error"), false);
});

test("a native receipt phase confirms the summary even if supplementary output fails", async () => {
  let calls = 0;
  const first = candidate("primary", () => {
    if (++calls > 1) throw unavailable();
    return { stream: simulateReadableStream({ chunks: [
      ...text.slice(0, -1),
      { type: "tool-call", toolCallId: "receipt", toolName: "showReceipts", input: '{"receipts":[]}' },
      { type: "error", error: unavailable() },
    ] }) };
  });
  const unused = candidate("unused", text);
  const fallback = portfolioFallbackModel([first, unused]);
  const chunks = await Array.fromAsync(turn(fallback).pipeThrough(guardPortfolioStream(new AbortController().signal)));
  assert.equal(deliveredProse(chunks), text[1].delta);
  assert.equal(chunks.some(chunk => chunk.type === "data-answerAttempt"), false);
  assert.equal(calls, 2);
  assert.equal(unused.model.doStreamCalls.length, 0);
});

test("one enrichment step uses the fixed summary and does not repeat prose or suggestions", async () => {
  let calls = 0;
  const primary = candidate("primary", () => ({ stream: simulateReadableStream({ chunks: ++calls === 1 ? text : [
    ...text.slice(0, -1).map(part => part.type === "text-delta" ? { ...part, delta: "Do not publish this second summary." } : part),
    { type: "tool-call", toolCallId: "enriched", toolName: "showReceipts", input: '{"receipts":[]}' },
    { ...finish, finishReason: { unified: "tool-calls", raw: undefined } },
  ] }) }));
  const fallback = portfolioFallbackModel([primary]);
  const tools = createPortfolioTools({ about: null, roles: [], projects: [], technologies: [] });
  tools.showReceipts.execute = async () => [{ id: "accepted-receipt" }];
  const chunks = await Array.fromAsync(turn(fallback, tools).pipeThrough(guardPortfolioStream(new AbortController().signal)));
  assert.equal(deliveredProse(chunks), text[1].delta);
  assert.equal(calls, 2);
  assert.equal(chunks.filter(chunk => chunk.type === "tool-output-available").length, 1);
  assert.ok(JSON.stringify(primary.model.doStreamCalls[1].prompt).includes(text[1].delta));
});

test("failure policy distinguishes permanent, transient, availability, cancellation and unknown errors", () => {
  assert.deepEqual(classifyModelFailure({ statusCode: 403, message: "quota permission denied" }), { kind: "permanent", retry: "none" });
  for (const statusCode of [408, 500, 502, 504]) assert.deepEqual(classifyModelFailure({ statusCode }), { kind: "transient", retry: "same-model" });
  assert.deepEqual(classifyModelFailure({ cause: { code: "ECONNRESET" } }), { kind: "transient", retry: "same-model" });
  assert.deepEqual(classifyModelFailure(unavailable()), { kind: "service-unavailable", retry: "next-model" });
  assert.deepEqual(classifyModelFailure(limited()), { kind: "rate-limit", retry: "next-model" });
  assert.deepEqual(classifyModelFailure(new Error("Unknown failure")), { kind: "unknown", retry: "none" });
  assert.equal(classifyModelFailure(unavailable(), true).retry, "none");
  assert.equal(classifyModelFailure(new ModelsUnavailableError()).retry, "none");
});

test("permanent and unknown failures do not trigger an answer retry or another model", async () => {
  for (const error of [400, 401, 403, 404].map(statusCode => Object.assign(new Error("Invalid request"), { statusCode })).concat(new Error("Unknown failure"))) {
    const primary = candidate("primary", () => { throw error; });
    const unused = candidate("unused", text);
    const fallback = portfolioFallbackModel([primary, unused]);
    const chunks = await Array.fromAsync(turn(fallback).pipeThrough(guardPortfolioStream(new AbortController().signal)));
    assert.equal(primary.model.doStreamCalls.length, 1);
    assert.equal(unused.model.doStreamCalls.length, 0);
    assert.equal(deliveredProse(chunks), recoveryMessage);
  }
});

test("an unconfirmed 503 answer is discarded before retrying on the next model", async () => {
  const primary = candidate("primary", [text[0], { ...text[1], delta: "Discard this fragment" }, { type: "error", error: unavailable() }]);
  const secondary = candidate("secondary", text);
  const events = [];
  const fallback = portfolioFallbackModel([primary, secondary], (...event) => events.push(event));
  const chunks = await Array.fromAsync(turn(fallback).pipeThrough(guardPortfolioStream(new AbortController().signal)));
  assert.equal(primary.model.doStreamCalls.length, 1);
  assert.equal(secondary.model.doStreamCalls.length, 2, "fresh answer followed by optional enrichment on the accepted model");
  assert.equal(deliveredProse(chunks), text[1].delta);
  assert.equal(chunks.filter(chunk => chunk.type === "data-answerAttempt").length, 1);
  assert.ok(events.some(event => event[0] === "model.retry-selection" && event[2].nextModel === "secondary"));
});

test("permanent failure after a confirmed summary preserves prose without requesting enrichment", async () => {
  const primary = candidate("primary", [...text.slice(0, -1),
    { type: "tool-call", toolCallId: "assessment", toolName: "showReceipts", input: '{"receipts":[],"selectionDecision":"not-needed"}' },
    { type: "error", error: Object.assign(new Error("Access denied"), { statusCode: 403 }) },
  ]);
  const fallback = portfolioFallbackModel([primary]);
  const chunks = await Array.fromAsync(turn(fallback).pipeThrough(guardPortfolioStream(new AbortController().signal)));
  assert.equal(deliveredProse(chunks), text[1].delta);
  assert.equal(primary.model.doStreamCalls.length, 1);
  assert.equal(chunks.some(chunk => chunk.type === "data-answerAttempt"), false);
});
