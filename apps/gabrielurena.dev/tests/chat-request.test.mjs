import assert from "node:assert/strict";
import { test } from "node:test";
import { execFileSync } from "node:child_process";
import { ConversationLimitError, conversationLimitResponse, portfolioChatFetch } from "../lib/chat-request.ts";

test("only allowlisted conversation rejections become actionable public notices", async () => {
  const original = globalThis.fetch;
  try {
    for (const [code, status] of [["conversation-message-limit", 400], ["conversation-size-limit", 413]]) {
      globalThis.fetch = async () => conversationLimitResponse(code);
      const response = await globalThis.fetch();
      assert.equal(response.status, status);
      assert.equal((await response.json()).code, code);
      await assert.rejects(portfolioChatFetch("/api/chat"), error => error instanceof ConversationLimitError && error.code === code);
    }
    for (const response of [
      Response.json({ error: "private provider details" }, { status: 400 }),
      Response.json({ code: "unrecognized", error: "private details" }, { status: 413 }),
      new Response("not-json", { status: 413 }),
      Response.json({ code: "conversation-message-limit" }, { status: 503 }),
      new Response("stream", { status: 200 }),
    ]) {
      globalThis.fetch = async () => response;
      assert.equal(await portfolioChatFetch("/api/chat"), response, "ordinary responses pass through to SDK handling unchanged");
      assert.equal(response.bodyUsed, false, "inspection must not consume the original response");
    }
  } finally { globalThis.fetch = original; }
});

test("the actual POST route rejects oversized history before any content or provider calls", () => {
  // The route's server-only imports need the React server condition. Dummy
  // configuration and a failing fetch guarantee this check stays offline.
  const result = execFileSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "--input-type=module", "-e", `
    globalThis.fetch = () => { throw new Error("Unexpected network access"); };
    const route = await import("./app/api/chat/route.ts");
    const { POST } = route.default ?? route;
    const results = [];
    for (const body of [JSON.stringify({ messages: Array.from({ length: 41 }, (_, id) => ({ id: String(id), role: "user", parts: [{ type: "text", text: "Question?" }] })) }), "x".repeat(200001)]) {
      const response = await POST(new Request("http://localhost/api/chat", { method: "POST", body }));
      results.push({ status: response.status, body: await response.json() });
    }
    console.log(JSON.stringify(results));
  `], { cwd: new URL("..", import.meta.url), encoding: "utf8", env: { ...process.env,
    NEXT_PUBLIC_SANITY_PROJECT_ID: "test-project", NEXT_PUBLIC_SANITY_DATASET: "production",
    NEXT_PUBLIC_SANITY_API_VERSION: "2026-01-01", SANITY_API_READ_TOKEN: "test-token",
  } });
  const results = JSON.parse(result);
  assert.deepEqual(results.map(item => [item.status, item.body.code]), [[400, "conversation-message-limit"], [413, "conversation-size-limit"]]);
  assert.ok(results.every(item => item.body.error.includes("Start a new conversation")));
});
