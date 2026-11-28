import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import * as React from "react";

test("native trace disclosures stay open during updates and copy the complete turn", async () => {
  const dom = new JSDOM("<main id='root'></main>", { url: "http://localhost", pretendToBeVisual: true });
  const names = ["window", "document", "HTMLElement", "Node", "navigator", "IS_REACT_ACT_ENVIRONMENT"];
  const previous = names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  for (const [name, value] of Object.entries({ window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Node: dom.window.Node, navigator: dom.window.navigator, IS_REACT_ACT_ENVIRONMENT: true })) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  let copied;
  Object.defineProperty(navigator, "clipboard", { value: { writeText: async value => { copied = value; } }, configurable: true });
  const { createRoot } = await import("react-dom/client");
  const { TurnTrace } = await import("../components/turn-trace.tsx");
  const root = createRoot(document.querySelector("#root"));
  const events = [{ id: "turn:0", sequence: 0, event: "generation.decision", label: "Requested the missing summary", state: "complete", at: new Date().toISOString(), elapsedMs: 100, details: { rule: "missing-summary", action: "one-completion" } }];
  try {
    await React.act(async () => root.render(React.createElement(TurnTrace, { events, delivered: { summary: "Joe builds software." }, streaming: true })));
    const disclosure = document.querySelector('[data-slot="processing-disclosure"]');
    await React.act(async () => disclosure.querySelector("summary").click());
    assert.equal(disclosure.open, true);
    await React.act(async () => root.render(React.createElement(TurnTrace, { events: [...events, { ...events[0], id: "turn:1", sequence: 1, label: "Completed response" }], delivered: { summary: "Joe builds software." }, streaming: false })));
    assert.equal(document.querySelector('[data-slot="processing-disclosure"]'), disclosure);
    assert.equal(disclosure.open, true);
    await React.act(async () => document.querySelector('[data-slot="copy-diagnostics"]').click());
    const bundle = JSON.parse(copied);
    assert.equal(bundle.events.length, 2);
    assert.equal(bundle.events[0].details.rule, "missing-summary");
    assert.equal(bundle.rendered.summary, "Joe builds software.");
    assert.match(document.body.textContent, /Diagnostics copied/);
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    await React.act(async () => document.querySelector('[data-slot="copy-diagnostics"]').click());
    assert.match(document.body.textContent, /copy the text manually/);
    assert.ok(document.querySelector('[data-slot="processing-export"] pre').textContent.includes("one-completion"));
  } finally {
    await React.act(async () => root.unmount()); dom.window.close();
    for (const [name, descriptor] of previous) { if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name]; }
  }
});
