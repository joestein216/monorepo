import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import * as React from "react";

test("article actions use the root URL, share natively, respect cancellation, and copy when sharing is unavailable", async () => {
  const dom = new JSDOM("<main id='root'></main>", { url: "https://example.com/colophon?preview=yes#architecture", pretendToBeVisual: true });
  const names = ["window", "document", "HTMLElement", "Node", "navigator", "IS_REACT_ACT_ENVIRONMENT"];
  const previous = names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  for (const [name, value] of Object.entries({ window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Node: dom.window.Node, navigator: dom.window.navigator, IS_REACT_ACT_ENVIRONMENT: true })) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  const copied = [];
  const shared = [];
  const configure = (name, value) => Object.defineProperty(navigator, name, { value, configurable: true });
  configure("clipboard", { writeText: async value => { copied.push(value); } });
  const { createRoot } = await import("react-dom/client");
  const { ArticleActions } = await import("../components/article-actions.tsx");
  const root = createRoot(document.querySelector("#root"));
  let key = 0;
  async function reset() { await React.act(() => root.render(React.createElement(ArticleActions, { key: key++, title: "The Making of Joe" }))); }
  const button = index => document.querySelectorAll("button")[index];
  try {
    await reset();
    await React.act(async () => button(0).click());
    assert.deepEqual(copied, ["https://example.com/colophon"]);
    assert.equal(button(0).disabled, true);
    assert.match(button(0).textContent, /✓ Link Copied/);
    assert.equal(window.location.hash, "#architecture");
    configure("share", async data => { shared.push(data); });
    await React.act(async () => button(1).click());
    assert.deepEqual(shared, [{ title: "The Making of Joe", url: "https://example.com/colophon" }]);
    assert.match(button(1).textContent, /✓ Article Shared/);
    assert.equal(button(1).disabled, true);

    await reset();
    configure("share", async () => { throw new DOMException("Cancelled", "AbortError"); });
    const before = document.querySelector("#root").innerHTML;
    await React.act(async () => button(1).click());
    assert.equal(document.querySelector("#root").innerHTML, before);
    assert.equal(copied.length, 1, "cancellation must never trigger clipboard fallback");

    configure("share", undefined);
    await React.act(async () => button(1).click());
    assert.equal(copied.length, 2);
    assert.match(button(1).textContent, /✓ Link Copied/);
    await reset();
    configure("share", async () => { throw new DOMException("Blocked", "NotAllowedError"); });
    await React.act(async () => button(1).click());
    assert.equal(copied.length, 3);
    assert.match(button(1).textContent, /✓ Link Copied/);

    await reset();
    configure("clipboard", undefined);
    await React.act(async () => button(0).click());
    assert.equal(button(0).disabled, false);
    assert.equal(button(0).textContent, "Copy Article Link");
    assert.equal(document.querySelector("a").getAttribute("href"), "/colophon");
    assert.match(document.querySelector('[role="status"]').textContent, /Could not copy/);
  } finally {
    await React.act(() => root.unmount()); dom.window.close();
    for (const [name, descriptor] of previous) { if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name]; }
  }
});
