import assert from "node:assert/strict";
import { test } from "node:test";
import { guardPortfolioStream, recoveryMessage } from "../lib/chat-stream.ts";
import { activeAttemptParts, textOnlyHistory } from "../lib/portfolio-history.ts";
const text = { type: "text-delta", id: "text", delta: "Joe built a grounded system." };
const call = name => [
  { type: "tool-input-available", toolName: name, toolCallId: name, input: {} },
  { type: "tool-output-available", toolCallId: name, output: [] },
];
async function guarded(chunks, signal = new AbortController().signal, options) {
  return Array.fromAsync(ReadableStream.from(chunks).pipeThrough(guardPortfolioStream(signal, undefined, options)));
}
const prose = chunks => chunks.filter(chunk => chunk.type === "text-delta").map(chunk => chunk.delta).join("");

test("summary-only answers are complete without evidence or extra operational prose", async () => {
  const output = await guarded([text, { type: "finish", finishReason: "stop" }]);
  assert.equal(prose(output), text.delta);
  assert.equal(output.some(chunk => chunk.type === "error"), false);
});
test("empty streams and provider errors become one normal operational summary", async () => {
  for (const chunks of [[], [{ type: "finish", finishReason: "stop" }],
    [{ type: "error", errorText: "private provider detail" }, { type: "finish", finishReason: "error" }]]) {
    const output = await guarded(chunks);
    assert.equal(prose(output), recoveryMessage);
    assert.equal(output.some(chunk => chunk.type === "error"), false);
    assert.equal(output.filter(chunk => chunk.type === "finish").length, 1);
  }
});
test("partial prose survives interruption with an honest status", async () => {
  for (const tail of [[{ type: "abort" }], [{ type: "finish", finishReason: "length" }], []]) {
    const output = await guarded([text, ...tail]);
    assert.ok(prose(output).startsWith(text.delta));
    assert.match(prose(output), /may be incomplete/);
    assert.equal(output.some(chunk => chunk.type === "error"), false);
  }
});
test("intentional cancellation never invents an answer", async () => {
  const controller = new AbortController(); controller.abort();
  assert.equal(prose(await guarded([{ type: "abort" }], controller.signal)), "");
});
test("invalid and unfinished tools are withheld without invalidating prose", async () => {
  for (const toolName of ["suggestFollowUps", "showReceipts", "showDownloads", "showOverview"]) {
    for (const tail of [[], [{ type: "tool-input-error", toolCallId: toolName, toolName, input: {}, errorText: "invalid" }],
      [{ type: "tool-output-error", toolCallId: toolName, errorText: "unavailable" }]]) {
      const events = [];
      const output = await guarded([text, { type: "tool-input-start", toolName, toolCallId: toolName }, ...tail,
        { type: "finish", finishReason: "tool-calls" }], undefined, { record: (event, label, details) => events.push({ event, details }) });
      assert.equal(prose(output), text.delta);
      assert.equal(output.some(chunk => chunk.type.startsWith("tool-")), false);
      assert.ok(events.some(item => item.event === "tool.withheld"));
    }
  }
});
test("valid tools survive and final classification describes delivered output", async () => {
  let delivered;
  const output = await guarded([text, ...call("showReceipts"), { type: "finish", finishReason: "tool-calls" }], undefined,
    { onComplete: result => { delivered = result; } });
  assert.equal(output.filter(chunk => chunk.type.startsWith("tool-")).length, 2);
  assert.equal(delivered.status, "answered");
  assert.equal(delivered.summary, text.delta);
  assert.deepEqual(delivered.completedTools, ["showReceipts"]);
});

test("simulated calls never flash onscreen even when their marker is split across chunks", async () => {
  const suffix = '<function=showReceipts{receipts:[]}></function><function=default_api:suggestFollowUps{suggestions:[]}></function>';
  for (let split = 0; split <= suffix.length; split++) {
    const events = [];
    let delivered;
    const output = await guarded([
      { type: "text-start", id: "text" },
      { ...text, delta: text.delta + suffix.slice(0, split) },
      { ...text, delta: suffix.slice(split) },
      { type: "text-end", id: "text" },
      { type: "finish", finishReason: "stop" },
    ], undefined, { record: (event, label, details) => events.push({ event, details }), onComplete: result => { delivered = result; } });
    assert.equal(prose(output), text.delta);
    assert.equal(delivered.summary, text.delta);
    assert.equal(delivered.status, "answered");
    assert.deepEqual(delivered.completedTools, []);
    assert.equal(events.find(event => event.event === "summary.filtered").details.discardedText, suffix);
    assert.equal(output.some(chunk => chunk.type.startsWith("tool-")), false);
  }
});

test("filter preserves ordinary technical prose and flushes incomplete marker prefixes", async () => {
  for (const sentence of ['Joe uses functions, TypeScript generics like Array<T>, and comparisons: x < y.', 'An example: <fun']) {
    const chunks = [...sentence].map(delta => ({ ...text, delta }));
    const output = await guarded([{ type: "text-start", id: "text" }, ...chunks,
      { type: "text-end", id: "text" }, { type: "finish", finishReason: "stop" }]);
    assert.equal(prose(output), sentence);
  }
});

test("all-simulated prose gets the existing unavailable summary; genuine tool events still work", async () => {
  const output = await guarded([
    { type: "text-start", id: "text" }, { ...text, delta: '<FUNCTION=showReceipts{}></function>' },
    { type: "text-end", id: "text" }, ...call("showReceipts"), { type: "finish", finishReason: "stop" },
  ]);
  assert.equal(prose(output), recoveryMessage);
  assert.equal(output.filter(chunk => chunk.type.startsWith("tool-")).length, 2);
});

test("old malformed assistant history is cleaned while visitor text and diagnostics stay separate", () => {
  const marker = '<function=showReceipts{}></function>';
  const history = textOnlyHistory([
    { id: "old", role: "assistant", parts: [
      { type: "text", text: 'Joe builds systems.<fun' }, { type: "text", text: 'ction=showReceipts{}></function>' },
      { type: "data-trace", data: { raw: marker } },
    ] },
    { id: "empty", role: "assistant", parts: [{ type: "text", text: marker }] },
    { id: "visitor", role: "user", parts: [{ type: "text", text: `Why did it print ${marker}?` }] },
  ]);
  assert.deepEqual(history, [
    { id: "old", role: "assistant", parts: [{ type: "text", text: 'Joe builds systems.' }] },
    { id: "visitor", role: "user", parts: [{ type: "text", text: `Why did it print ${marker}?` }] },
  ]);
});

test("answer boundaries supersede earlier response parts but preserve diagnostics and policy", async () => {
  const trace = { type: "data-trace", data: { event: "generation.decision" } };
  const policy = { type: "data-receiptPolicy", data: { maximum: 3 } };
  const reset = { type: "data-answerAttempt", data: { attempt: 2 } };
  const old = { type: "text", text: "Discarded fragment" };
  const fresh = { type: "text", text: "Confirmed answer" };
  const parts = [policy, old, trace, reset, fresh];
  assert.deepEqual(activeAttemptParts(parts), [policy, trace, reset, fresh]);
  assert.deepEqual(textOnlyHistory([{ id: "a", role: "assistant", parts }])[0].parts, [fresh]);
  let delivered;
  const output = await guarded([{ type: "text-start", id: "old" }, { type: "text-delta", id: "old", delta: "Discarded fragment" },
    reset, { type: "text-start", id: "text" }, text, { type: "text-end", id: "text" },
    { type: "finish", finishReason: "stop" }], undefined, { onComplete: result => { delivered = result; } });
  assert.equal(prose(activeAttemptParts(output)), text.delta);
  assert.equal(delivered.summary, text.delta);
});
