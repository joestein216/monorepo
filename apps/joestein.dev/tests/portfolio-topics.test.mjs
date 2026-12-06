import assert from "node:assert/strict";
import { test } from "node:test";
import { getStarterTopics, MAX_STARTER_TOPICS } from "../lib/portfolio-topics.ts";
import { getTurnFollowUps, getPromptSuggestions } from "../lib/portfolio-navigation.ts";
import { createPortfolioTools } from "../lib/portfolio-tools.ts";

const empty = () => ({ siteSettings: null, about: null, projects: [], roles: [], technologies: [] });
const suggestions = (prefix) => Array.from({ length: 3 }, (_, i) => ({ question: `What can Joe explain about ${prefix} detail ${i}?` }));
const assistant = (items) => ({ id: "reply", role: "assistant", parts: [{ type: "tool-suggestFollowUps", toolCallId: "follow", state: "output-available", output: items }] });

test("starter questions preserve the editor’s wording, order, and stable keys", () => {
  const context = { ...empty(), siteSettings: { promptExperience: { starterQuestions: [
    { _key: "payments", question: "How does Joe build reliable payment systems?" },
    { _key: "ai", question: "How does Joe build grounded AI systems?" },
  ] } } };
  assert.deepEqual(getStarterTopics(context), [
    { id: "payments", question: "How does Joe build reliable payment systems?" },
    { id: "ai", question: "How does Joe build grounded AI systems?" },
  ]);
  context.siteSettings.promptExperience.starterQuestions.reverse();
  assert.equal(getStarterTopics(context)[0].id, "ai");
});

test("editorial capacity supports thirteen valid questions without altering their order", () => {
  const starterQuestions = Array.from({ length: 14 }, (_, i) => ({ _key: `starter-${i}`, question: `Question ${i}?` }));
  const context = { ...empty(), siteSettings: { promptExperience: { starterQuestions } } };
  assert.equal(MAX_STARTER_TOPICS, 13);
  assert.deepEqual(getStarterTopics(context), starterQuestions.slice(0, 13).map(item => ({ id: item._key, question: item.question })));
});

test("absent or empty editorial questions never synthesize a replacement menu", () => {
  for (const siteSettings of [null, {}, { promptExperience: { starterQuestions: [] } }]) {
    assert.deepEqual(getStarterTopics({ ...empty(), siteSettings, about: { starterQuestions: [{ _key: "legacy", question: "Old menu" }] } }), []);
  }
});

test("invalid editorial entries are skipped without hiding valid questions", () => {
  const context = { ...empty(), siteSettings: { promptExperience: { starterQuestions: [
    { _key: "blank", question: " " }, { _key: "missing", question: null },
    { _key: "long", question: "A".repeat(66) },
    { _key: "valid", question: "How does Joe work with coding agents?" },
  ] } } };
  assert.deepEqual(getStarterTopics(context), [{ id: "valid", question: "How does Joe work with coding agents?" }]);
});

test("suggestFollowUps keeps zero to three questions without requiring a complete set", async () => {
  const events = [];
  const tool = createPortfolioTools(empty(), (...event) => events.push(event)).suggestFollowUps;
  const input = await tool.inputSchema.parseAsync({ suggestions: suggestions("Systems") });
  assert.deepEqual(await tool.execute(input, { toolCallId: "test", messages: [] }), input.suggestions);
  for (const count of [0, 1, 2, 3, 4]) {
    const candidates = Array.from({ length: count }, (_, index) => ({ question: `What can Joe explain about topic ${index}?` }));
    const parsed = tool.inputSchema.parse({ suggestions: candidates });
    assert.deepEqual(await tool.execute(parsed, { toolCallId: "test", messages: [] }), candidates.slice(0, 3));
  }
  const parsed = tool.inputSchema.parse({ suggestions: [null, { question: 123 }, { question: " " }, { question: "a".repeat(201) },
    { question: "  What can Joe share about consulting?  " }, { question: "How can visitors contact Joe?" }] });
  assert.deepEqual(await tool.execute(parsed, { toolCallId: "mixed", messages: [] }), [
    { question: "What can Joe share about consulting?" }, { question: "How can visitors contact Joe?" },
  ]);
  assert.equal(events.at(-1)[2].classification.excluded.length, 4);
  const longer = { question: "What can Joe share about building software across different teams and product domains?" };
  assert.deepEqual(await tool.execute(tool.inputSchema.parse({ suggestions: [longer] }), { toolCallId: "longer", messages: [] }), [longer]);
  assert.equal(tool.inputSchema.safeParse({ suggestions: "not-an-array" }).success, false);
});

test("every question exposes its own follow-ups, independently of entry point or starter availability", () => {
  const starters = [{ id: "payments", question: "How does Joe handle payments?" }, { id: "ai", question: "How does Joe use AI?" }];
  const editorial = starters.map(({ id, question: prompt }) => ({ id, prompt, tier: "starter" }));
  for (const prompt of [starters[0].question, "Who is Joe?", "What about the previous answer?", "An independently typed question?"]) {
    const question = { id: "turn", role: "user", parts: [{ type: "text", text: prompt }] };
    for (const count of [0, 1, 2, 3]) {
      const output = suggestions("Current").slice(0, count);
      const messages = [question, assistant(output)];
      const items = getPromptSuggestions(starters, messages);
      assert.deepEqual(items.slice(count), editorial);
      assert.deepEqual(items.slice(0, count).map(item => item.prompt), output.map(item => item.question));
      assert.ok(items.slice(0, count).every(item => item.originTopicId === question.id && item.originLabel === prompt));
      assert.equal(getPromptSuggestions([], messages).length, count, "contextual questions work without editorial starters");
    }
  }
});

test("only the latest turn supplies suggestions; absent, unfinished, and empty output never borrow older questions", () => {
  const old = { id: "old", role: "user", parts: [{ type: "text", text: "Old question?" }] };
  const next = { id: "next", role: "user", parts: [{ type: "text", text: "New question?" }] };
  const history = [old, assistant(suggestions("Old")), next];
  assert.deepEqual(getTurnFollowUps(history, "old"), suggestions("Old"));
  assert.deepEqual(getTurnFollowUps(history, "missing"), []);
  assert.deepEqual(getTurnFollowUps(history, null), []);
  for (const reply of [[], [assistant([])], [{ id: "pending", role: "assistant", parts: [{ type: "tool-suggestFollowUps", state: "input-available", input: {} }] }]]) {
    assert.deepEqual(getPromptSuggestions([], [...history, ...reply]), []);
  }
  const items = getPromptSuggestions([], [...history, assistant(suggestions("New"))]);
  assert.deepEqual(items.map(item => item.prompt), suggestions("New").map(item => item.question));
  assert.equal(new Set(items.map(item => item.id)).size, items.length);
  assert.ok(items.every(item => item.originTopicId === "next"));
  assert.deepEqual(getPromptSuggestions([], []), []);
});
