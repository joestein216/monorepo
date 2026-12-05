import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import * as React from "react";
import { rateLimitMessage, recoveryMessage } from "../lib/chat-stream.ts";

const tick = () => new Promise((resolve) => setTimeout(resolve, 20));

test("flat prompt replacement preserves origin, order, turn isolation, reset, and freeform submission", async () => {
  const dom = new JSDOM("<!doctype html><html><body><main id='test-root'></main></body></html>", { url: "http://localhost", pretendToBeVisual: true });
  // Exercise the nonanimated, reduced-motion suggestion path in this suite.
  dom.window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  const previous = Object.fromEntries(["window", "self", "document", "HTMLElement", "Node", "requestAnimationFrame", "cancelAnimationFrame", "IS_REACT_ACT_ENVIRONMENT", "fetch"].map((key) => [key, globalThis[key]]));
  Object.assign(globalThis, { window: dom.window, self: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Node: dom.window.Node,
    requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window), cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window), IS_REACT_ACT_ENVIRONMENT: true });
  const requests = [];
  let includeSuggestions = true;
  let responseFailure = false;
  let quotaFailure = false;
  globalThis.fetch = async (_url, options) => {
    requests.push(JSON.parse(options.body));
    if (quotaFailure) return new Response(`data: ${JSON.stringify({ type: "start", messageId: "quota-answer" })}\n\ndata: ${JSON.stringify({ type: "error", errorText: rateLimitMessage })}\n\ndata: [DONE]\n\n`,
      { headers: { "Content-Type": "text/event-stream", "x-vercel-ai-ui-message-stream": "v1" } });
    if (responseFailure) return new Response("Provider failed: internal detail", { status: 503 });
    const count = requests.length;
    const suggestions = Array.from({ length: 3 }, (_, index) => ({ question: `What is turn ${count} detail ${index}?` }));
    const chunks = [
      { type: "start", messageId: `answer-${count}` },
      { type: "data-trace", id: `trace-${count}`, data: { id: `trace-${count}`, sequence: 0, event: "delivery.completed", label: "Completed response", state: "complete", at: new Date().toISOString(), elapsedMs: 100, details: { marker: "diagnostic-only-do-not-send-back" } } },
      { type: "start-step" },
      { type: "text-start", id: `text-${count}` },
      { type: "text-delta", id: `text-${count}`, delta: "Joe has relevant experience." },
      { type: "text-end", id: `text-${count}` },
      ...(includeSuggestions ? [
        { type: "tool-input-available", toolCallId: `follow-${count}`, toolName: "suggestFollowUps", input: { suggestions } },
        { type: "tool-output-available", toolCallId: `follow-${count}`, output: suggestions },
      ] : []),
      { type: "finish-step" },
      { type: "finish", finishReason: "stop" },
    ];
    return new Response(chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join("") + "data: [DONE]\n\n", { headers: { "Content-Type": "text/event-stream", "x-vercel-ai-ui-message-stream": "v1" } });
  };
  const { createRoot } = await import("react-dom/client");
  const { PortfolioPrototype } = await import("../components/portfolio-prototype.tsx");
  const container = document.querySelector("#test-root");
  const root = createRoot(container);
  const context = { about: null, roles: [], projects: [], technologies: [], starterTopics: Array.from({ length: 8 }, (_, index) => ({ id: `chapter-${index}`, question: `What is chapter ${index}?` })) };
  const click = async (element) => { assert.ok(element); await React.act(async () => { element.click(); await tick(); }); };
  const findButton = (label) => [...container.querySelectorAll("button")].find((button) => button.textContent === label);
  const chooseAndSend = async (label) => {
    const before = requests.length;
    const option = findButton(label);
    if (option?.closest("li")?.hidden) await click(container.querySelector('[data-slot="examples-toggle"]'));
    await click(option);
    assert.equal(requests.length, before + 1, "reduced-motion examples submit immediately without a second click");
  };
  try {
    await React.act(async () => root.render(React.createElement(PortfolioPrototype, { context })));
    assert.equal(container.querySelector('[data-slot="control"]').getAttribute("data-conversation-state"), "idle");
    assert.equal(container.querySelectorAll('[data-slot="topic-item"][data-tier="starter"]').length, 8);
    assert.equal(container.querySelectorAll('[data-slot="topic-item"]:not([hidden])').length, 8);
    assert.ok(container.querySelector('[data-slot="examples-toggle"]'));
    const welcome = container.querySelector('[data-slot="portfolio-welcome"]');
    assert.equal(welcome.querySelectorAll("button").length, 4);
    assert.equal(welcome.nextElementSibling.dataset.slot, "turn-list");
    const originalTextarea = container.querySelector("textarea");
    findButton("What is chapter 0?").focus();
    await chooseAndSend("What is chapter 0?");
    assert.equal(document.activeElement, container.querySelector('[data-slot="user-query"]'));
    assert.equal(document.activeElement.tabIndex, -1, "the reading destination is not an extra Tab stop");
    assert.equal(container.querySelector("textarea"), originalTextarea, "composer node survives engagement");
    assert.equal(requests.at(-1).messages.at(-1).parts[0].text, "What is chapter 0?");
    assert.equal(container.querySelector('[data-slot="control"]').getAttribute("data-conversation-state"), "active");
    assert.equal(container.querySelectorAll('[data-slot="topic-item"][data-tier="starter"]').length, 7);
    assert.equal(container.querySelectorAll('[data-slot="topic-item"][data-tier="contextual"]').length, 3);
    const nav = container.querySelector('nav[aria-label="Example questions"]');
    assert.equal(nav.querySelectorAll("ul").length, 1);
    assert.equal(nav.querySelectorAll("ul ul").length, 0);
    assert.equal(nav.querySelector("ul").children.length, 10);
    const contextual = [...nav.querySelectorAll('[data-tier="contextual"]')];
    assert.ok(contextual.every((item) => item.dataset.originId === "chapter-0"));
    assert.equal(contextual[0].querySelector("button").getAttribute("aria-label"),
      "Follow-up on What is chapter 0?: What is turn 1 detail 0?");
    assert.equal(contextual[0].querySelector("button").textContent, "What is turn 1 detail 0?");
    assert.deepEqual([...nav.querySelector("ul").children].slice(0, 4).map((item) => item.textContent), [
      "What is turn 1 detail 0?", "What is turn 1 detail 1?", "What is turn 1 detail 2?", "What is chapter 1?",
    ]);
    const trace = container.querySelector('[data-slot="processing-trail"]');
    assert.ok(trace);
    assert.equal(trace.previousElementSibling.dataset.slot, "conversation-actions");
    assert.ok(trace.querySelector('[data-slot="copy-diagnostics"]'));
    await chooseAndSend("What is turn 1 detail 0?");
    assert.equal(container.querySelectorAll('[data-slot="conversation-actions"]').length, 1);
    assert.equal(container.querySelectorAll('[data-slot="processing-trail"]').length, 2);
    assert.equal(container.querySelectorAll('[data-slot="copy-diagnostics"]').length, 2);
    assert.equal(container.querySelector('[data-slot="conversation-actions"]').closest("article"), container.querySelectorAll('[data-slot="assistant-turn"]')[1]);
    assert.equal(originalTextarea.placeholder, "Ask a follow-up or try another example question.", "contextual examples count as selected questions");
    assert.ok(requests.at(-1).messages.every(message => message.parts.every(part => part.type === "text")));
    assert.equal(JSON.stringify(requests.at(-1)).includes("diagnostic-only-do-not-send-back"), false);
    assert.equal(requests.at(-1).messages.at(-1).parts[0].text, "What is turn 1 detail 0?");
    assert.equal(nav.querySelectorAll("ul").length, 1);
    assert.ok(findButton("What is turn 1 detail 0?"));
    assert.equal(findButton("What is turn 2 detail 0?"), undefined);
    await chooseAndSend("What is chapter 1?");
    assert.equal(container.querySelectorAll('[data-slot="topic-item"][data-tier="starter"]').length, 6);
    assert.equal(container.querySelectorAll('[data-slot="topic-item"][data-tier="contextual"]').length, 6);
    assert.equal(nav.querySelector('[data-topic-id="chapter-0"]'), null);
    assert.equal(container.querySelector('[data-slot="portfolio-welcome"]'), welcome);
    assert.equal(welcome.querySelectorAll("button").length, 4, "introductory questions remain available when contextual replacements arrive");
    assert.equal(findButton("What is chapter 0?"), undefined, "the welcome is independent of the starter catalogue");
    assert.ok(findButton("What is turn 1 detail 0?"));
    assert.ok(findButton("What is turn 3 detail 0?"));
    assert.equal(nav.querySelectorAll('[data-origin-id="chapter-0"]').length, 3);
    assert.equal(nav.querySelectorAll('[data-origin-id="chapter-1"]').length, 3);
    assert.equal(nav.querySelectorAll("ul").length, 1);
    assert.equal(nav.querySelector("ul").children.length, 12);
    // Introductory questions use the shared path without replacing a CMS starter.
    await chooseAndSend("Who is Joe?");
    assert.equal(requests.at(-1).messages.at(-1).parts[0].text, "Who is Joe?");
    assert.ok(findButton("What is turn 1 detail 0?"));
    assert.equal(findButton("What is turn 4 detail 0?"), undefined);
    assert.equal(nav.querySelectorAll('[data-origin-id="chapter-0"]').length, 3);
    assert.equal(nav.querySelector("ul").children.length, 12);
    assert.equal(originalTextarea.placeholder, "Ask a follow-up or try another example question.");
    assert.equal(container.querySelector('[data-slot="portfolio-welcome"]'), welcome);
    await click(findButton("Start a new conversation"));
    assert.equal(container.querySelector('[data-slot="control"]').getAttribute("data-conversation-state"), "idle");
    assert.equal(container.querySelectorAll('[data-slot="topic-item"][data-tier="starter"]').length, 8);
    assert.equal(originalTextarea.placeholder, "Ask about Joe’s experience, technology, or education.");
    assert.ok(container.querySelector('[data-slot="examples-toggle"]'));
    const picker = container.querySelector('[data-slot="example-select"]');
    const beforePicker = requests.length;
    await React.act(async () => {
      picker.focus(); picker.value = "chapter-2";
      picker.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
      await tick();
    });
    assert.equal(requests.length, beforePicker + 1, "native examples use the same auto-submit path");
    assert.equal(requests.at(-1).messages.at(-1).parts[0].text, "What is chapter 2?");
    assert.equal(container.querySelectorAll('[data-slot="topic-item"][data-tier="starter"]').length, 7);
    await click(findButton("Start a new conversation"));
    includeSuggestions = false;
    await chooseAndSend("What is chapter 2?");
    assert.equal(container.querySelectorAll('[data-slot="topic-item"][data-tier="starter"]').length, 8);
    assert.equal(container.querySelectorAll('[data-slot="topic-item"][data-tier="contextual"]').length, 0);
    await React.act(async () => root.render(React.createElement(PortfolioPrototype, { context: { ...context, starterTopics: [] }, key: "empty-topics" })));
    assert.equal(container.querySelector('nav[aria-label="Example questions"]'), null);
    assert.equal(container.querySelector('[data-slot="example-select"]').disabled, true);
    const textarea = container.querySelector("textarea");
    assert.equal(textarea.hasAttribute("maxlength"), false);
    await React.act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, "value").set.call(textarea, "Explain Joe’s work.\nInclude trade-offs.");
      textarea.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    const count = requests.length;
    const shifted = new dom.window.KeyboardEvent("keydown", { key: "Enter", shiftKey: true, bubbles: true, cancelable: true });
    await React.act(async () => textarea.dispatchEvent(shifted));
    assert.equal(shifted.defaultPrevented, false);
    assert.equal(requests.length, count);
    await React.act(async () => { textarea.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); await tick(); });
    assert.equal(requests.length, count + 1);
    assert.equal(requests.at(-1).messages.at(-1).parts[0].text, "Explain Joe’s work.\nInclude trade-offs.");
    assert.equal(textarea.value, "", "completed requests restore the placeholder");
    assert.equal(textarea.placeholder, "Ask a follow-up question.", "no invitation to unavailable examples");
    assert.equal(container.querySelector('[role="alert"]'), null);
    quotaFailure = true;
    await React.act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, "value").set.call(textarea, "Show Joe’s engineering work.");
      textarea.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    await React.act(async () => { textarea.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); await tick(); });
    assert.equal(container.querySelector('[role="alert"]'), null);
    assert.ok([...container.querySelectorAll('[data-slot="summary-block"]')].at(-1).textContent.includes(recoveryMessage));
    assert.equal(findButton("Try that question again"), undefined);
    quotaFailure = false;
    assert.equal(container.querySelector('[data-slot="conversation-canvas"]').hasAttribute("aria-live"), false);
    assert.ok(container.querySelector('[data-slot="summary-block"]'));
    responseFailure = true;
    await React.act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, "value").set.call(textarea, "What about ERP?");
      textarea.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    await React.act(async () => { textarea.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); await tick(); });
    assert.equal(container.querySelector('[role="alert"]'), null);
    assert.match([...container.querySelectorAll('[data-slot="summary-block"]')].at(-1).textContent, /couldn’t complete/);
    assert.equal(container.textContent.includes("internal detail"), false);
    assert.equal(textarea.matches(":disabled"), false);
    assert.ok(container.textContent.includes("Joe has relevant experience."), "previous live answer survives later failure");
    responseFailure = false;
    const previousCount = requests.length;
    await React.act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, "value").set.call(textarea, "How does Joe approach ERP integration?");
      textarea.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    await React.act(async () => { textarea.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); await tick(); });
    assert.equal(requests.length, previousCount + 1, "a new question works after a failed transport");
    assert.equal(requests.at(-1).messages.at(-1).parts[0].text, "How does Joe approach ERP integration?");
    assert.equal(container.querySelector('[role="alert"]'), null);
  } finally {
    await React.act(async () => root.unmount());
    Object.assign(globalThis, previous);
    dom.window.close();
  }
});
