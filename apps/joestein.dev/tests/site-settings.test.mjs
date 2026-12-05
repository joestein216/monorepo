import assert from "node:assert/strict";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { getSitePresentation, defaultSitePresentation } from "../lib/site-presentation.ts";
import { ModeControl } from "../components/mode-control.tsx";
import { PortfolioHeader } from "../components/portfolio-header.tsx";
import { PortfolioFooter } from "../components/portfolio-footer.tsx";
import { PortfolioPrototype } from "../components/portfolio-prototype.tsx";

const settings = {
  identity: { brandName: "A Different Portfolio" },
  modes: {
    prompt: { label: "Ask me", navigationLabel: "Start a conversation" },
    overview: { label: "Career index", navigationLabel: "Browse the evidence" },
    unknown: { label: "Invent a capability", href: "https://example.com" },
  },
  navigation: { colophonLabel: "Behind the build" },
  promptExperience: { invitation: "What would you like to explore?", idlePlaceholder: "Ask about the work", invitationContinuation: "Or try an example.", activePlaceholder: "Continue exploring", activeExamplePlaceholder: "Try another example", idleSelectLabel: "Choose a starting point", activeSelectLabel: "Explore an example", activeExampleSelectLabel: "Choose another example", submitLabel: "Ask", pendingLabel: "Finding evidence…" },
};
const markup = (Component, props) => new JSDOM(renderToStaticMarkup(React.createElement(Component, props)));

test("editorial wording changes do not change supported mode identity or routes", () => {
  const presentation = getSitePresentation(settings);
  assert.deepEqual(Object.keys(presentation.modes), ["prompt", "overview"]);
  const dom = markup(PortfolioHeader, { colophon: true, presentation });
  try {
    const doc = dom.window.document;
    assert.equal(doc.querySelector('[data-slot="brand-title"]').textContent, settings.identity.brandName);
    assert.equal(doc.querySelector("h1"), null, "an editorial page retains its own page heading");
    const home = doc.querySelector('[data-slot="brand-home-link"]');
    assert.equal(home.getAttribute("href"), "/");
    assert.equal(home.textContent, settings.identity.brandName);
    assert.ok(home.querySelector('[data-slot="brand-mark"][aria-hidden="true"]'));
    const modes = [...doc.querySelectorAll('[data-slot="mode-control"] a')];
    assert.deepEqual(modes.map(link => [link.dataset.mode, link.textContent, link.getAttribute("href")]), [
      ["prompt", "Ask me", "/?mode=prompt"], ["overview", "Career index", "/?mode=overview"],
    ]);
    assert.equal(doc.querySelector('[data-slot="colophon-link"]'), null, "omit the current editorial destination");
    assert.equal(doc.querySelector('[data-slot="mode-control"]').dataset.placement, "header");
  } finally { dom.window.close(); }
});

test("both placements show only alternatives, using action labels for mode switches and short labels for editorial links", () => {
  const presentation = getSitePresentation(settings);
  for (const placement of ["header", "footer"]) {
    for (const [mode, alternative, label] of [
      ["prompt", "overview", "Browse the evidence"],
      ["overview", "prompt", "Start a conversation"],
    ]) {
      const dom = markup(ModeControl, { placement, mode, labels: presentation.modes, onModeChange() {} });
      try {
        const doc = dom.window.document;
        const buttons = [...doc.querySelectorAll("button")];
        assert.deepEqual(buttons.map(button => [button.dataset.mode, button.textContent]), [[alternative, label]]);
        assert.equal(doc.querySelector('[data-slot="mode-control"]').dataset.placement, placement);
        assert.equal(doc.querySelector("a"), null);
      } finally { dom.window.close(); }
    }
  }
  for (const [Component, placement] of [[PortfolioHeader, "header"], [PortfolioFooter, "footer"]]) {
    const dom = markup(Component, { colophon: true, presentation });
    try {
      const doc = dom.window.document;
      assert.deepEqual([...doc.querySelectorAll('[data-slot="mode-control"] a')].map(link => [link.dataset.mode, link.textContent, link.getAttribute("href")]), [
        ["prompt", "Ask me", "/?mode=prompt"], ["overview", "Career index", "/?mode=overview"],
      ]);
      assert.equal(doc.querySelector('[data-slot="colophon-link"]'), null);
      assert.equal(doc.querySelector('[data-slot="mode-control"]').dataset.placement, placement);
      assert.equal(doc.querySelector("nav nav"), null);
      const separators = [...doc.querySelectorAll('[data-slot="nav-separator"]')];
      assert.equal(separators.length, 1);
      assert.equal(separators[0].textContent, "·");
      assert.equal(separators[0].getAttribute("aria-hidden"), "true");
      assert.equal(separators[0].closest("a, button"), null);
      const home = doc.querySelector('[data-slot="brand-home-link"]');
      assert.equal(home.getAttribute("href"), "/");
      assert.equal(home.textContent, settings.identity.brandName);
      assert.ok(home.querySelector('[data-slot="brand-mark"][aria-hidden="true"]'));
    } finally { dom.window.close(); }
    const portfolio = markup(Component, { mode: "prompt", onModeChange() {}, presentation });
    try {
      const doc = portfolio.window.document;
      assert.equal(doc.querySelector('[data-slot="colophon-link"]').textContent, "Behind the build");
      assert.equal(doc.querySelector('[data-slot="mode-control"] button').textContent, "Browse the evidence");
      assert.equal(doc.querySelectorAll('[data-slot="mode-control"] button').length, 1);
      const separators = [...doc.querySelectorAll('[data-slot="nav-separator"]')];
      assert.equal(separators.length, 1);
      assert.equal(separators[0].textContent, "·");
      assert.equal(separators[0].closest("a, button"), null);
    } finally { portfolio.window.close(); }
  }
});

test("missing or blank copy has deterministic UI defaults and the home shell uses supplied settings", () => {
  assert.deepEqual(getSitePresentation(null), defaultSitePresentation);
  assert.equal(getSitePresentation({ identity: { brandName: "  " }, modes: { prompt: { label: "" } } }).modes.prompt.label, "Prompt");
  assert.equal(getSitePresentation(settings).prompt.activePlaceholder, settings.promptExperience.activePlaceholder);
  assert.equal(getSitePresentation(settings).prompt.activeExamplePlaceholder, settings.promptExperience.activeExamplePlaceholder);
  assert.equal(getSitePresentation(settings).prompt.invitationContinuation, settings.promptExperience.invitationContinuation);
  assert.equal(getSitePresentation(settings).prompt.activeSelectLabel, settings.promptExperience.activeSelectLabel);
  assert.equal(getSitePresentation(settings).prompt.activeExampleSelectLabel, settings.promptExperience.activeExampleSelectLabel);
  assert.equal(getSitePresentation({ promptExperience: { idleSelectLabel: "  " } }).prompt.idleSelectLabel, "Try an example question");
  const dom = markup(PortfolioPrototype, { context: { siteSettings: settings, about: null, projects: [], roles: [], technologies: [], starterTopics: [] } });
  try {
    const doc = dom.window.document;
    assert.equal(doc.querySelector('[data-slot="hero-headline"]').textContent, settings.promptExperience.invitation);
    assert.equal(doc.querySelector("textarea").placeholder, settings.promptExperience.idlePlaceholder);
    assert.equal(doc.querySelector('[data-slot="submit-button"]').textContent, "Ask");
    assert.equal(doc.querySelector('[data-slot="hero-subtitle"]'), null, "no invitation to unavailable examples");
    assert.equal(doc.querySelector('[data-slot="example-select"] option').textContent, settings.promptExperience.idleSelectLabel);
    assert.equal(doc.querySelector('[data-slot="example-picker"] label').textContent, settings.promptExperience.idleSelectLabel);
    assert.ok([...doc.querySelectorAll('[data-slot="brand-title"], [data-slot="portfolio-footer"] small')].every(item => item.textContent === settings.identity.brandName));
    const homeLinks = [...doc.querySelectorAll('[data-slot="brand-home-link"]')];
    assert.equal(homeLinks.length, 2);
    assert.ok(homeLinks.every(link => link.getAttribute("href") === "/" && link.textContent === settings.identity.brandName && link.querySelector('[data-slot="brand-mark"]')));
    assert.ok(doc.querySelector('h1 [data-slot="brand-home-link"]'));
  } finally { dom.window.close(); }
});
