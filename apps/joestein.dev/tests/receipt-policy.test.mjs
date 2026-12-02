import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
import { getReceiptPolicy } from "../lib/receipt-policy.ts";
import { PORTFOLIO_CONTEXT_QUERY, SITE_SETTINGS_QUERY } from "../sanity/lib/queries.ts";
const require = createRequire(import.meta.url);
const { parse, evaluate } = createRequire(require.resolve("sanity/package.json"))("groq-js");

test("receipt policy defaults to six, validates configuration and bounds generation cost", () => {
  for (const maxReceipts of [undefined, null, 0, -1, 13, 1.5, Infinity, NaN, "6"]) {
    assert.equal(getReceiptPolicy({ promptExperience: { maxReceipts } }).maximum, 6);
  }
  assert.equal(getReceiptPolicy().maximum, 6);
  assert.deepEqual(getReceiptPolicy({ promptExperience: { maxReceipts: 1 } }), { maximum: 1, maxOutputTokens: 3000 });
  assert.deepEqual(getReceiptPolicy({ promptExperience: { maxReceipts: 6 } }), { maximum: 6, maxOutputTokens: 4500 });
  assert.deepEqual(getReceiptPolicy({ promptExperience: { maxReceipts: 12 } }), { maximum: 12, maxOutputTokens: 7500 });
});

test("both real settings queries project the receipt maximum", async () => {
  const dataset = [{ _type: "siteSettings", _id: "site-settings", promptExperience: { maxReceipts: 8 } }];
  for (const query of [PORTFOLIO_CONTEXT_QUERY, SITE_SETTINGS_QUERY]) {
    const result = await (await evaluate(parse(query), { dataset })).get();
    const settings = query === PORTFOLIO_CONTEXT_QUERY ? result.siteSettings : result;
    assert.equal(settings.promptExperience.maxReceipts, 8);
    assert.equal(getReceiptPolicy(settings).maximum, 8);
  }
});
