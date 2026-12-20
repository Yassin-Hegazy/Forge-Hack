/**
 * Each character's communication style on the six dimensions of Lecture 9,
 * slide 7. These are design choices made from each character's brief (e.g.
 * Nadia "zero tolerance for bluffing" -> high preciseness), not measurements.
 */
export type StyleLevel = 0 | 1 | 2; // low, medium, high

export const STYLE_DIMENSIONS = [
  "expressiveness",
  "preciseness",
  "verbalAggressiveness",
  "reflectiveness",
  "emotionality",
  "deceptiveness",
] as const;
export type StyleDimension = (typeof STYLE_DIMENSIONS)[number];
export type StyleProfile = Record<StyleDimension, StyleLevel>;

export const STYLE_LABELS: Record<StyleDimension, string> = {
  expressiveness: "Expressiveness",
  preciseness: "Preciseness",
  verbalAggressiveness: "Verbal aggressiveness",
  reflectiveness: "Reflectiveness",
  emotionality: "Emotionality",
  deceptiveness: "Deceptiveness",
};

/** One-line meaning of each dimension, paraphrasing Lecture 9, slide 7. */
export const STYLE_MEANING: Record<StyleDimension, string> = {
  expressiveness: "talkative, outspoken, well-expressed",
  preciseness: "accurate, clear, structured, attentive to facts and details",
  verbalAggressiveness: "uses threat and power rather than support",
  reflectiveness: "reflects, debates, asks a lot of questions",
  emotionality: "shows emotional reactions",
  deceptiveness: "manages impressions, e.g. praise or concealing information",
};

const s = (e: StyleLevel, p: StyleLevel, a: StyleLevel, r: StyleLevel, em: StyleLevel, d: StyleLevel): StyleProfile => ({
  expressiveness: e,
  preciseness: p,
  verbalAggressiveness: a,
  reflectiveness: r,
  emotionality: em,
  deceptiveness: d,
});

export const CHARACTER_STYLES: Record<string, StyleProfile> = {
  // direct, data-driven, short on time
  "maya-chen": s(1, 2, 0, 0, 0, 0),
  // candid, fast-talking, protective of runway, bargains hard
  "tariq-mansour": s(2, 1, 1, 0, 1, 1),
  // warm and conversational, spots rehearsed answers
  "devon-brooks": s(2, 1, 0, 2, 1, 0),
  // technical, no bluffing, respects honest trade-offs
  "nadia-al-khatib": s(0, 2, 1, 2, 0, 0),
  // friendly, witty, bored by interview-style small talk
  "chloe-park": s(2, 0, 0, 1, 2, 0),
  // introverted, dry humour, dislikes fake hype
  "samir-haddad": s(0, 1, 0, 2, 0, 0),
  // stressed, embarrassed, primed to get defensive
  "omar-farouk": s(1, 0, 1, 0, 2, 1),
  // ambitious manager who wants solutions, not resentment
  "elena-morales": s(1, 2, 1, 0, 0, 0),
  // friendly, high-speed, wants a crisp hook
  "rachel-kim": s(2, 2, 0, 0, 1, 0),
  // loves real shop talk, tired of transactional pitches
  "karim-zaki": s(1, 2, 0, 2, 0, 0),
};
