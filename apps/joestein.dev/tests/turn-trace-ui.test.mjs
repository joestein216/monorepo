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
    assert.ok(document.querySelector('[data-slot="processing-activity"]'));
    assert.equal(document.querySelector('[data-slot="copy-diagnostics"]'), null);
    assert.equal(document.querySelector('[data-slot="processing-export"]'), null);
    await React.act(async () => disclosure.querySelector("summary").click());
    assert.equal(disclosure.open, true);
    const updated = [...events, { ...events[0], id: "turn:1", sequence: 1, label: "Completed response" }];
    await React.act(async () => root.render(React.createElement(TurnTrace, { events: updated, delivered: { summary: "Joe builds software." }, streaming: true })));
    const steps = [...document.querySelectorAll('[data-slot="processing-step"]')];
    assert.match(steps[0].querySelector("summary").textContent, /Completed response/);
    assert.equal(steps[1].querySelector("details"), disclosure);
    assert.equal(disclosure.open, true);
    assert.ok(steps[0].querySelector('[data-slot="processing-activity"]'));
    assert.equal(steps[1].querySelector('[data-slot="processing-activity"]'), null);
    await React.act(async () => root.render(React.createElement(TurnTrace, { events: updated, delivered: { summary: "Joe builds software." }, streaming: false })));
    assert.equal(document.querySelector('[data-slot="processing-activity"]'), null);
    assert.equal(document.querySelector('[data-slot="processing-export"]'), null);
    const copy = steps[0].querySelector('[data-slot="copy-diagnostics"]');
    assert.equal(copy.dataset.copyStatus, "idle");
    assert.equal(copy.getAttribute("aria-label"), "Copy turn diagnostics");
    await React.act(async () => copy.click());
    assert.equal(copy.dataset.copyStatus, "copied");
    assert.equal(copy.closest("li").querySelector("details").open, false, "copy does not toggle the native disclosure");
    assert.equal(disclosure.open, true);
    const bundle = JSON.parse(copied);
    assert.equal(bundle.events.length, 2);
    assert.equal(bundle.events[0].details.rule, "missing-summary");
    assert.equal(bundle.rendered.summary, "Joe builds software.");
    assert.match(document.body.textContent, /Diagnostics copied/);
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    await React.act(async () => document.querySelector('[data-slot="copy-diagnostics"]').click());
    assert.match(copy.getAttribute("aria-label"), /Couldn't copy diagnostics/);
    assert.equal(copy.dataset.copyStatus, "failed");
    assert.equal(document.querySelector('[data-slot="copy-diagnostics"]'), copy);
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async value => { copied = value; } }, configurable: true });
    await React.act(async () => copy.click());
    assert.equal(copy.dataset.copyStatus, "copied", "the same button permits retry");
    assert.equal(document.querySelector('[data-slot="processing-export"]'), null);
  } finally {
    await React.act(async () => root.unmount()); dom.window.close();
    for (const [name, descriptor] of previous) { if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name]; }
  }
});
