export const DEFAULT_MAX_RECEIPTS = 6;
// Keep a bounded receipt ceiling while allowing substantive demo answers.
export const MAX_RECEIPTS = 12;

export function resolveReceiptMaximum(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_RECEIPTS
    ? value : DEFAULT_MAX_RECEIPTS;
}

export function getReceiptPolicy(settings?: { promptExperience?: { maxReceipts?: number | null } | null } | null) {
  const maximum = resolveReceiptMaximum(settings?.promptExperience?.maxReceipts);
  return { maximum, maxOutputTokens: Math.max(5000, 4500 + maximum * 500) };
}

export function receiptSelectionGuidance(maximum: number) {
  return `Select up to ${maximum} distinct supporting receipts. Consider the complete catalog and look beyond the single strongest example. Include all meaningfully distinct connections to the question within the ceiling, including earlier work, candidate skills demonstrated through projects, coursework, and transferable experience. A relevant record can support part of the answer even when it lacks detailed implementation or quantified outcomes; do not require it to support the entire answer. Rank by relevance, not recency or completeness. Zero receipts is valid when nothing relates; do not invent or pad evidence. This is a ceiling, not a quota.`;
}
