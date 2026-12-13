// Rules for the admin tap-to-edit wording feature. Overrides are keyed by the original wording,
// so one edit applies everywhere that same wording appears.

export const MAX_ORIGINAL = 2000;
export const MAX_REPLACEMENT = 4000;

/** Collapses whitespace so the same wording matches however it is laid out in the markup. */
export function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/**
 * Wording that must never be edited: numbers (prices, balances, amounts, dates, IDs) and email
 * addresses (customer records). Text with no letters is not wording either.
 */
export function isEditableWording(value: string): boolean {
  const text = normalizeText(value);
  if (!text || text.length > MAX_ORIGINAL) return false;
  if (!/\p{L}/u.test(text)) return false;
  if (/\d/.test(text)) return false;
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(text)) return false;
  return true;
}

/** Keeps the original's leading and trailing spaces around the replacement so layout is unchanged. */
export function applyReplacement(original: string, replacement: string): string {
  const lead = /^\s*/.exec(original)?.[0] ?? "";
  const trail = /\s*$/.exec(original)?.[0] ?? "";
  return lead + replacement + trail;
}

/** Elements whose contents are never editable: data displays, form values, code and the editor itself. */
export const SKIP_SELECTOR =
  "script,style,noscript,textarea,input,select,option,svg,tbody,code,pre,[contenteditable],[data-no-edit],[data-site-text-ui]";
