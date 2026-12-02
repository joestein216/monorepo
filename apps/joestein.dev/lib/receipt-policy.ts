export const DEFAULT_MAX_RECEIPTS = 6;
// A bounded editorial range keeps per-turn generation cost and size predictable.
export const MAX_RECEIPTS = 12;

export function resolveReceiptMaximum(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_RECEIPTS
    ? value : DEFAULT_MAX_RECEIPTS;
}

export function getReceiptPolicy(settings?: { promptExperience?: { maxReceipts?: number | null } | null } | null) {
  const maximum = resolveReceiptMaximum(settings?.promptExperience?.maxReceipts);
  return { maximum, maxOutputTokens: Math.max(3000, 1500 + maximum * 500) };
}

export function receiptSelectionGuidance(maximum: number) {
  return `Select up to ${maximum} distinct supporting receipts. Look beyond the single strongest example for other meaningful connections to the question, including relevant coursework and transferable experience. Include each when it adds a useful perspective; never fill slots merely to reach ${maximum}. Zero receipts is valid. This is a ceiling, not a quota.`;
}
