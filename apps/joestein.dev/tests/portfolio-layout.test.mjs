import assert from "node:assert/strict";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { PortfolioLayout } from "../components/portfolio-layout.tsx";

test("Layout composes independent regions in stable reading order without wrappers or application state", () => {
  const dom = new JSDOM(renderToStaticMarkup(React.createElement(PortfolioLayout, {
    conversation: React.createElement("section", { "data-slot": "conversation-canvas" }, "Reading"),
    control: React.createElement("section", { "data-slot": "control" }, "Controls"),
  })));
  try {
    const layout = dom.window.document.querySelector('[data-slot="conversation-layout"]');
    assert.equal(layout.getAttribute("aria-label"), "Portfolio assistant");
    assert.deepEqual([...layout.children].map(child => child.dataset.slot), ["conversation-canvas", "control"]);
    assert.equal(layout.hasAttribute("data-conversation-state"), false);
  } finally { dom.window.close(); }
});
