import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { socialMetadata } from "../lib/social-metadata.ts";

const config = JSON.parse(readFileSync(new URL("../assets/brand/social-cards.json", import.meta.url)));
const inventory = JSON.parse(readFileSync(new URL("../assets/brand/inventory.json", import.meta.url)));
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve("next/package.json"))("sharp");

test("portfolio and article metadata have distinct complete preview contracts and clean production canonicals", () => {
  const titles = {
    portfolio: "joestein.dev | An interactive engineering portfolio",
    colophon: "joestein.dev | The making of an interactive portfolio",
  };
  for (const kind of ["portfolio", "colophon"]) {
    const result = socialMetadata(kind);
    const card = config.cards[kind];
    assert.equal(result.metadataBase.href, "https://joestein.dev/");
    assert.equal(result.alternates.canonical, new URL(card.path, config.origin).href);
    assert.equal(result.openGraph.url, result.alternates.canonical);
    assert.equal(result.openGraph.type, kind === "colophon" ? "article" : "website");
    assert.equal(result.title, titles[kind]);
    assert.equal(result.openGraph.title, result.title);
    assert.equal(result.twitter.title, result.title);
    assert.equal(result.twitter.card, "summary_large_image");
    assert.equal(result.twitter.images[0].url, result.openGraph.images[0].url);
    assert.equal(result.openGraph.images[0].alt, card.alt);
  }
  const description = "How Joe built a conversational portfolio with structured content, grounded AI responses, and accessible interactions backed by server validation.";
  const article = socialMetadata("colophon", { description });
  assert.equal(article.title, titles.colophon);
  assert.equal(article.openGraph.title, article.title);
  assert.equal(article.twitter.description, description);
  assert.equal(article.openGraph.images[0].url, "https://joestein.dev/social/colophon-v2.png");
  assert.equal(socialMetadata("portfolio").openGraph.images[0].url, "https://joestein.dev/social/portfolio-v1.png");
  assert.equal(socialMetadata("colophon", { description: null }).description, config.cards.colophon.description);
  const shortSubtitle = socialMetadata("colophon", { description: "Structured content, conversational interfaces, and AI-assisted software engineering." });
  assert.equal(shortSubtitle.description, config.cards.colophon.description);
  assert.ok(shortSubtitle.description.length >= 100);
});

test("committed asset inventory matches real deliverables; social images are opaque and preview-sized", async () => {
  assert.equal(new Set(inventory.assets.map(asset => asset.file)).size, inventory.assets.length);
  for (const asset of inventory.assets) {
    const file = new URL(`../${asset.file}`, import.meta.url);
    assert.equal(statSync(file).size, asset.bytes, asset.file);
    if (asset.file.endsWith(".png")) {
      const metadata = await sharp(readFileSync(file)).metadata();
      assert.equal(metadata.width, asset.width);
      assert.equal(metadata.height, asset.height);
    }
  }
  for (const card of Object.values(config.cards)) {
    const file = new URL(`../public${card.src}`, import.meta.url);
    const metadata = await sharp(readFileSync(file)).metadata();
    assert.equal(metadata.width, 1200);
    assert.equal(metadata.height, 630);
    assert.equal(metadata.format, "png");
    const stats = await sharp(readFileSync(file)).stats();
    assert.equal(stats.isOpaque, true);
    assert.ok(statSync(file).size < 5 * 1024 * 1024);
    assert.ok(inventory.assets.some(asset => asset.file === `public${card.src}` && asset.alt === card.alt));
    if (card.source) {
      assert.ok(inventory.sources.includes(card.source));
      const source = new URL(`../${card.source}`, import.meta.url);
      assert.deepEqual(readFileSync(file), readFileSync(source), "curated artwork must be copied without changes");
    }
  }
});
