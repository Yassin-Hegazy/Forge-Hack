/**
 * Money-figure and percentage detection, shared by:
 *  - redaction: hidden limits ("$105k ceiling") never reach the character LLM
 *  - post-check: every figure the character or judge says must be one it was allowed
 *
 * Only clear money/percent forms count: "$92k", "92,000", "105k", "EGP 5,000", "0.3%".
 * Plain numbers like "15 minutes" or "3 years" are ignored on purpose.
 */

const FIGURE_RE =
  /(?:\$|€|£|EGP\s?|USD\s?)\s?\d[\d,]*(?:\.\d+)?\s?[kK]?\b|\b\d[\d,]*(?:\.\d+)?\s?[kK]\b|\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b|\b\d+(?:\.\d+)?\s?%/g;

/** Canonical form so "$105k", "105,000" and "$105,000" all compare equal. */
function canonical(raw: string): string {
  const isPercent = raw.trim().endsWith("%");
  const numeric = raw.replace(/[^\d.kK]/g, "");
  const hasK = /[kK]$/.test(numeric);
  const value = Number.parseFloat(numeric.replace(/[kK]$/, ""));
  if (!Number.isFinite(value)) return raw.trim();
  if (isPercent) return `${value}%`;
  return String(Math.round(hasK ? value * 1000 : value));
}

/** All money figures and percentages in a text, in canonical form. */
export function extractFigures(text: string): string[] {
  return (text.match(FIGURE_RE) ?? []).map(canonical);
}

/** Replaces every money figure / percentage with a neutral placeholder. */
export function redactFigures(text: string): string {
  return text.replace(FIGURE_RE, "[a private figure]");
}

/** Figures in `text` that are not in the allowed set. */
export function disallowedFigures(text: string, allowedSources: string[]): string[] {
  const allowed = new Set(allowedSources.flatMap(extractFigures));
  return extractFigures(text).filter((f) => !allowed.has(f));
}

/** Replaces disallowed figures in `text` with "a different figure" (used for judge tips). */
export function scrubDisallowedFigures(text: string, allowedSources: string[]): string {
  const allowed = new Set(allowedSources.flatMap(extractFigures));
  return text.replace(FIGURE_RE, (m) => (allowed.has(canonical(m)) ? m : "a different figure"));
}

const CLOSING_RE =
  /\b(it'?s a deal|we have a deal|you'?ve got a deal|deal!|you'?re hired|you are hired|welcome aboard|welcome to the team|i accept|let'?s lock (it|this) in|consider it done|i'?ll send (over )?the (updated )?(offer|paperwork|letter))\b/i;

/** True if the reply closes / accepts something. */
export function hasClosingLanguage(text: string): boolean {
  return CLOSING_RE.test(text);
}
