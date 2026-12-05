import assert from "node:assert/strict";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { Control } from "../components/control.tsx";
import { defaultSitePresentation } from "../lib/site-presentation.ts";

test("Control independently renders one composer and one companion from the same suggestions", () => {
  const suggestions = [
    { id: "starter", prompt: "How was it built?", tier: "starter" },
    { id: "follow-up", prompt: "What about testing?", tier: "contextual", originTopicId: "starter", originLabel: "How was it built?" },
  ];
  const noop = () => {};
  const props = {
    copy: defaultSitePresentation.prompt, input: "", visibleInput: "", busy: false,
    idle: true, lastSubmissionWasExample: false, suggestions, expanded: false,
    promptRef: React.createRef(), selectRef: React.createRef(), scrollRef: React.createRef(),
    onChange: noop, onChoose: noop, onSubmit: noop, onExpandedChange: noop,
  };
  for (const state of [{ idle: true }, { idle: false }, { idle: false, expanded: true }, { idle: false, busy: true }]) {
    const dom = new JSDOM(renderToStaticMarkup(React.createElement(Control, { ...props, ...state })));
    try {
      const doc = dom.window.document;
      const control = doc.querySelector('[data-slot="control"]');
      assert.equal(control.dataset.conversationState, state.idle ? "idle" : "active");
      assert.deepEqual([...control.querySelector('[data-slot="control-widgets"]').children].map(node => node.dataset.slot), ["prompt-composer", "example-prompts"]);
      assert.equal(doc.querySelectorAll("textarea").length, 1);
      assert.deepEqual([...doc.querySelectorAll("select option")].slice(1).map(option => option.value), suggestions.map(item => item.id));
      assert.deepEqual([...doc.querySelectorAll('[data-slot="topic-item"]')].map(item => item.dataset.topicId), suggestions.map(item => item.id));
      assert.equal(doc.querySelector("textarea").disabled, Boolean(state.busy));
      assert.equal(doc.querySelector('[data-slot="example-select"]').disabled, Boolean(state.busy));
      assert.equal(doc.querySelector('[data-slot="example-prompts"]').dataset.expanded, String(Boolean(state.expanded)));
      assert.ok(doc.querySelector('[data-slot="examples-toggle"]'), "the companion has the same disclosure before and after submission");
      assert.equal(doc.querySelector('[data-slot="conversation-canvas"]'), null);
    } finally { dom.window.close(); }
  }
  const empty = new JSDOM(renderToStaticMarkup(React.createElement(Control, { ...props, suggestions: [] })));
  try {
    assert.equal(empty.window.document.querySelector('[data-slot="example-prompts"]'), null);
    assert.equal(empty.window.document.querySelector("select").disabled, true);
    assert.equal(empty.window.document.querySelector("textarea").disabled, false);
  } finally { empty.window.close(); }
});
