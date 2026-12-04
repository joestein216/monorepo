import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import * as React from "react";

test("section copy uses the current page and stable anchor; clipboard failure offers a native link", async () => {
  const dom = new JSDOM("<main id='root'></main>", { url: "https://example.com/colophon?preview=yes#old", pretendToBeVisual: true });
  const names = ["window", "document", "HTMLElement", "Node", "navigator", "IS_REACT_ACT_ENVIRONMENT"];
  const previous = names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  for (const [name, value] of Object.entries({ window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Node: dom.window.Node, navigator: dom.window.navigator, IS_REACT_ACT_ENVIRONMENT: true })) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  let copied;
  Object.defineProperty(navigator, "clipboard", { value: { writeText: async value => { copied = value; } }, configurable: true });
  const { createRoot } = await import("react-dom/client");
  const { SectionLink } = await import("../components/section-link.tsx");
  const root = createRoot(document.querySelector("#root"));
  try {
    await React.act(() => root.render(React.createElement(SectionLink, { anchorId: "architecture", heading: "Architecture" })));
    const button = document.querySelector("button");
    assert.equal(button.getAttribute("aria-label"), "Copy link to Architecture");
    await React.act(async () => button.click());
    assert.equal(copied, "https://example.com/colophon#architecture");
    assert.equal(document.querySelector('[role="status"]').textContent, "Section link copied.");
    assert.equal(window.location.hash, "#old", "copying must not move the reader");
    await React.act(() => root.render(React.createElement(SectionLink, { anchorId: "architecture", heading: "Renamed heading" })));
    await React.act(async () => button.click());
    assert.equal(copied, "https://example.com/colophon#architecture");
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    await React.act(async () => button.click());
    assert.equal(document.querySelector("a").getAttribute("href"), "#architecture");
    assert.match(document.querySelector('[role="status"]').textContent, /Could not copy/);
  } finally {
    await React.act(() => root.unmount()); dom.window.close();
    for (const [name, descriptor] of previous) { if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name]; }
  }
});
