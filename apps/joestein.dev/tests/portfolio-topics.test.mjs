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

test("one or two exploration prompts replace only their starter, including broader subjects", () => {
  const starters = [{ id: "payments", question: "How does Joe handle payments?" }, { id: "ai", question: "How does Joe use AI?" }];
  for (const questions of [[{ question: "How can I contact Joe?" }], [{ question: "How can I contact Joe?" }, { question: "What did Joe study?" }]]) {
    const messages = [{ id: "turn", role: "user", parts: [] }, assistant(questions)];
    const items = getPromptSuggestions(starters, messages, { payments: "turn" });
    assert.deepEqual(items.map(item => item.prompt), [...questions.map(item => item.question), starters[1].question]);
    assert.ok(items.slice(0, questions.length).every(item => item.tier === "contextual" && item.originTopicId === "payments"));
    assert.equal(items.at(-1).tier, "starter");
  }
});

test("contextual suggestions are scoped to their starter turn, not other conversation turns", () => {
  const messages = [
    { id: "old", role: "user", parts: [] }, assistant(suggestions("Old")),
    { id: "primary", role: "user", parts: [] }, assistant(suggestions("Primary")),
    { id: "secondary", role: "user", parts: [] }, assistant(suggestions("Secondary")),
    { id: "next-primary", role: "user", parts: [] },
  ];
  assert.deepEqual(getTurnFollowUps(messages, "primary"), suggestions("Primary"));
  assert.deepEqual(getTurnFollowUps(messages, "next-primary"), []);
  assert.deepEqual(getTurnFollowUps(messages, "missing"), []);
  assert.deepEqual(getTurnFollowUps(messages, null), []);
  assert.deepEqual(getTurnFollowUps([{ id: "primary", role: "user", parts: [] }, assistant([])], "primary"), []);
});


test("flat prompt suggestions retain stable lineage across independent starter replacements", () => {
  const starters = [{ id: "ai", question: "How does Joe use coding agents?" }, { id: "payments", question: "How does Joe handle payments?" }];
  const messages = [
    { id: "agents-turn", role: "user", parts: [{ type: "text", text: starters[0].question }] }, assistant(suggestions("Agents")),
    { id: "payments-turn", role: "user", parts: [] }, assistant(suggestions("Payments")),
  ];
  const items = getPromptSuggestions(starters, messages, { ai: "agents-turn", payments: "payments-turn" });
  assert.equal(items.length, 6);
  assert.equal(new Set(items.map((item) => item.id)).size, 6);
  assert.ok(items.every((item) => item.tier === "contextual"));
  assert.ok(items.slice(0, 3).every((item) => item.originTopicId === "payments" && item.originLabel === starters[1].question));
  assert.ok(items.slice(3).every((item) => item.originTopicId === "ai" && item.originLabel === starters[0].question));
  assert.deepEqual(items.map(item => item.prompt), [...suggestions("Payments"), ...suggestions("Agents")].map(item => item.question));
  assert.deepEqual(getPromptSuggestions(starters, messages, {}), starters.map(({ id, question }) => ({ id, prompt: question, tier: "starter" })));
  assert.deepEqual(getPromptSuggestions([], messages, {}), []);
  const editedStarters = [{ ...starters[0], question: "How does Joe collaborate with Codex?" }];
  assert.equal(getPromptSuggestions(editedStarters, messages, { ai: "agents-turn" })[0].originLabel, starters[0].question);
});

test("latest contextual group leads both older groups and remaining editorial starters", () => {
  const starters = ["first", "second", "third", "fourth"].map(id => ({ id, question: `Ask about ${id}?` }));
  const messages = [
    { id: "third-turn", role: "user", parts: [] }, assistant(suggestions("Third")),
    { id: "first-turn", role: "user", parts: [] }, assistant(suggestions("First")),
    { id: "manual", role: "user", parts: [] }, assistant(suggestions("Manual")),
  ];
  const items = getPromptSuggestions(starters, messages, { third: "third-turn", first: "first-turn" });
  assert.deepEqual(items.map(item => item.prompt), [
    ...suggestions("First").map(item => item.question),
    ...suggestions("Third").map(item => item.question),
    starters[1].question, starters[3].question,
  ]);
  assert.equal(items[0].id, "first:first-turn:0");
});
