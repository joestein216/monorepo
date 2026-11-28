import assert from "node:assert/strict";
import { test } from "node:test";
import { guardPortfolioStream, recoveryMessage } from "../lib/chat-stream.ts";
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
