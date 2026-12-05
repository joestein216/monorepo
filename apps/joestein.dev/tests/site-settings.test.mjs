import assert from "node:assert/strict";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { getSitePresentation, defaultSitePresentation } from "../lib/site-presentation.ts";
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
    const modes = [...doc.querySelectorAll('[data-slot="portfolio-navigation"] a')];
    assert.deepEqual(modes.map(link => [link.dataset.mode, link.textContent, link.getAttribute("href")]), [
      ["prompt", "Ask me", "/?mode=prompt"], ["overview", "Career index", "/?mode=overview"],
    ]);
    assert.equal(doc.querySelector('[data-slot="colophon-link"]'), null, "omit the current editorial destination");
    assert.equal(doc.querySelector('[data-slot="portfolio-navigation"]').dataset.placement, "header");
  } finally { dom.window.close(); }
});

test("header and footer each render two destinations separated by a non-interactive middle dot", () => {
  const presentation = getSitePresentation(settings);
  for (const [Component, placement] of [[PortfolioHeader, "header"], [PortfolioFooter, "footer"]]) {
    const cases = [
      { props: { mode: "prompt", onModeChange() {} }, destinations: [["A", "Behind the build", "/colophon"], ["BUTTON", "Browse the evidence", null]] },
      { props: { mode: "overview", onModeChange() {} }, destinations: [["A", "Behind the build", "/colophon"], ["BUTTON", "Start a conversation", null]] },
      { props: { colophon: true }, destinations: [["A", "Ask me", "/?mode=prompt"], ["A", "Career index", "/?mode=overview"]] },
    ];
    for (const { props, destinations } of cases) {
      const dom = markup(Component, { ...props, presentation });
      try {
        const doc = dom.window.document;
        const nav = doc.querySelector('[data-slot="portfolio-navigation"]');
        assert.equal(nav.dataset.placement, placement);
        assert.equal(doc.querySelectorAll("nav").length, 1);
        assert.equal(nav.children.length, 3);
        assert.deepEqual([...nav.querySelectorAll("a, button")].map(el => [el.tagName, el.textContent.trim(), el.getAttribute("href")]), destinations);
        const separator = nav.children[1];
        assert.equal(separator.tagName, "SPAN");
        assert.equal(separator.textContent, "·");
        assert.equal(separator.getAttribute("aria-hidden"), "true");
        assert.equal(separator.closest("a, button"), null);
        if (props.colophon) assert.equal(nav.querySelector('[data-slot="colophon-link"]'), null);
        const home = doc.querySelector('[data-slot="brand-home-link"]');
        assert.equal(home.getAttribute("href"), "/");
        assert.equal(home.textContent, settings.identity.brandName);
        assert.ok(home.querySelector('[data-slot="brand-mark"][aria-hidden="true"]'));
      } finally { dom.window.close(); }
    }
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
    assert.equal(doc.querySelector('[data-slot="hero-headline"]').textContent, "Get to know Joe.", "the temporary editorial welcome is independent of the CMS invitation");
    assert.equal(doc.querySelector("textarea").placeholder, settings.promptExperience.idlePlaceholder);
    assert.equal(doc.querySelector('[data-slot="submit-button"]').textContent, "Ask");
    const questions = doc.querySelector('[data-slot="welcome-questions"]');
    assert.equal(questions.tagName, "P");
    assert.equal(questions.textContent, "Explore who Joe is, what kind of systems he builds, how he approaches engineering, or how he can help your business.");
    assert.equal(questions.querySelectorAll("button").length, 4, "introductory questions do not depend on CMS starter availability");
    const banner = doc.querySelector('[data-slot="welcome-banner"]');
    assert.equal(banner.getAttribute("src"), "/brand/welcome-banner.svg");
    assert.equal(banner.getAttribute("width"), "873");
    assert.equal(banner.getAttribute("height"), "295");
    assert.ok(banner.alt);
    assert.equal(banner.closest('[data-slot="portfolio-welcome"]'), questions.parentElement);
    assert.equal(doc.querySelector('[data-slot="example-select"]').disabled, true);
    assert.equal(doc.querySelector('[data-slot="example-select"] option').textContent, settings.promptExperience.idleSelectLabel);
    assert.equal(doc.querySelector('[data-slot="example-picker"] label').textContent, settings.promptExperience.idleSelectLabel);
    assert.ok([...doc.querySelectorAll('[data-slot="brand-title"], [data-slot="portfolio-footer"] small')].every(item => item.textContent === settings.identity.brandName));
    const homeLinks = [...doc.querySelectorAll('[data-slot="brand-home-link"]')];
    assert.equal(homeLinks.length, 2);
    assert.ok(homeLinks.every(link => link.getAttribute("href") === "/" && link.textContent === settings.identity.brandName && link.querySelector('[data-slot="brand-mark"]')));
    assert.ok(doc.querySelector('h1 [data-slot="brand-home-link"]'));
  } finally { dom.window.close(); }
});
