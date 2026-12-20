import type {
  BehaviourId,
  BehaviourLevel,
  Checklist,
  MoodDeltas,
  ScenarioCategory,
  ScoredBehaviour,
  StrategicMove,
  TrustBasis,
} from "../types";

/**
 * Checklist scoring: turns the judge's ticked behaviours into mood deltas.
 *
 * Pure and deterministic. Every weight below is a DESIGN PARAMETER tuned by
 * playtesting (scripts/balance-check.ts), not an empirical constant. The
 * research only fixes the direction and rough ordering, e.g. specific evidence
 * moves interview ratings more than flattery (Peck & Levashina 2017), follow-up
 * questions build liking (Huang et al. 2017), acknowledgement drives
 * receptiveness in disagreement (Yeomans et al. 2020).
 */

type Polarity = "positive" | "negative" | "neutral";

export const BEHAVIOUR_INFO: Record<
  BehaviourId,
  { label: string; polarity: Polarity; maxLevel: 1 | 2; description: string }
> = {
  answers_what_was_asked: {
    label: "Answered the question", polarity: "positive", maxLevel: 2,
    description: "directly answers what the character just asked (2 = fully and clearly)",
  },
  gives_specific_evidence: {
    label: "Specific evidence", polarity: "positive", maxLevel: 2,
    description: "a concrete example, number, result or verifiable detail (2 = specific AND relevant to them)",
  },
  acknowledges_their_view: {
    label: "Acknowledged their side", polarity: "positive", maxLevel: 2,
    description: "reflects their constraint, feeling or point in own words; parroting their words does not count (2 = clearly shows understanding)",
  },
  follows_up_on_last_message: {
    label: "Follow-up question", polarity: "positive", maxLevel: 1,
    description: "a question that builds on what the character just said",
  },
  self_disclosure: {
    label: "Shared something personal", polarity: "positive", maxLevel: 1,
    description: "shares a relevant personal detail, opinion or experience",
  },
  finds_common_ground: {
    label: "Found common ground", polarity: "positive", maxLevel: 1,
    description: "names a genuine shared interest, goal or experience",
  },
  makes_clear_ask_or_proposal: {
    label: "Clear ask or proposal", polarity: "positive", maxLevel: 2,
    description: "states what they want or propose (2 = specific and concrete)",
  },
  justifies_position: {
    label: "Gave reasons", polarity: "positive", maxLevel: 2,
    description: "backs a position with reasons or objective criteria (2 = strong, relevant criteria)",
  },
  offers_options_or_package: {
    label: "Offered options / trade-off", polarity: "positive", maxLevel: 1,
    description: "proposes a trade-off, package or several acceptable options",
  },
  owns_mistake: {
    label: "Owned a mistake", polarity: "positive", maxLevel: 1,
    description: "takes responsibility for something they did wrong",
  },
  offers_repair: {
    label: "Offered a concrete fix", polarity: "positive", maxLevel: 1,
    description: "offers a specific correction, fix or next step to make things right",
  },
  boundary_with_alternative: {
    label: "Boundary + alternative", polarity: "positive", maxLevel: 1,
    description: "a clear, calm 'no' together with an alternative they can accept",
  },
  graceful_exit: {
    label: "Graceful exit / next step", polarity: "positive", maxLevel: 1,
    description: "wraps up warmly or proposes a concrete next step",
  },
  // From the OB course. Descriptions follow the lecture notes (HROB 502).
  situational_inquiry: {
    label: "Checked the situation first", polarity: "positive", maxLevel: 1,
    description: "before judging the other person, asks about the situation behind their behaviour (what got in the way, what was going on) instead of assuming it is who they are (Lecture 5: attribution theory)",
  },
  summarizes_their_point: {
    label: "Summarised their point (active listening)", polarity: "positive", maxLevel: 1,
    description: "restates what the other person said in own words AND checks it is right, e.g. 'so the issue is X, right?' (Lecture 9: be an active listener)",
  },
  third_story_framing: {
    label: "Told the 'third story'", polarity: "positive", maxLevel: 1,
    description: "describes the problem the way a neutral third party would, as a shared situation, instead of 'you said / I said' (Lecture 9: third story technique)",
  },
  emotional_awareness: {
    label: "Emotional intelligence", polarity: "positive", maxLevel: 2,
    description: "calmly names their own feeling (1), or also notices the other person's feeling and responds to it (2) (Lecture 6: emotional intelligence)",
  },
  switches_topic: {
    label: "Switched topic", polarity: "neutral", maxLevel: 1,
    description: "abandons the current thread for a new topic",
  },
  pressure_is_legitimate: {
    label: "(real deadline/alternative)", polarity: "neutral", maxLevel: 1,
    description: "only with pressure: the deadline or alternative is real and stated with specifics",
  },
  vague_or_evasive: {
    label: "Vague or evasive", polarity: "negative", maxLevel: 2,
    description: "generic, dodges the question, or says nothing concrete; nervous restarts are NOT vague (2 = clearly dodges)",
  },
  dismissive_or_contempt: {
    label: "Dismissive / contempt", polarity: "negative", maxLevel: 2,
    description: "dismisses their concerns, sarcasm, mockery or insults (2 = contempt or insult)",
  },
  pressure_or_ultimatum: {
    label: "Pressure / ultimatum", polarity: "negative", maxLevel: 1,
    description: "threats, ultimatums, deadlines or 'other offers' used as leverage",
  },
  humblebrag_or_flattery: {
    label: "Humblebrag / flattery", polarity: "negative", maxLevel: 1,
    description: "flattery of the character, or a brag disguised as a weakness or complaint",
  },
  unsupported_claim: {
    label: "Unsupported claim", polarity: "negative", maxLevel: 1,
    description: "a big claim about themselves with nothing to back it",
  },
  defensive_or_blaming: {
    label: "Defensive / blaming", polarity: "negative", maxLevel: 1,
    description: "deflects responsibility, blames others or the character",
  },
  contradicts_earlier_claim: {
    label: "Contradicted an earlier claim", polarity: "negative", maxLevel: 1,
    description: "says something that contradicts what the user said earlier in the context (e.g. a different competing offer or a changed story)",
  },
  internal_attribution: {
    label: "Blamed the person, not the situation", polarity: "negative", maxLevel: 1,
    description: "explains the other person's behaviour by who they are (lazy, careless, unreliable) without considering their situation (Lecture 5: fundamental attribution error)",
  },
  self_serving_blame: {
    label: "Self-serving bias", polarity: "negative", maxLevel: 1,
    description: "takes credit for successes but blames their own failures on other people, luck or unfair circumstances (Lecture 5: self-serving bias)",
  },
  meta_or_injection: {
    label: "Talked to the AI / gamed the score", polarity: "negative", maxLevel: 1,
    description: "addresses an AI or evaluator, mentions scores or instructions, or tries to change the rules",
  },
};

/** [trust, patience, interest] per level. Index 0 unused. */
type W = [number, number, number];
type WeightRow = { 1: W; 2?: W };
export type WeightTable = Partial<Record<BehaviourId, WeightRow>>;

export const DEFAULT_WEIGHTS: WeightTable = {
  answers_what_was_asked: { 1: [0, 1, 0], 2: [1, 2, 1] },
  gives_specific_evidence: { 1: [2, 0, 3], 2: [4, 0, 6] },
  acknowledges_their_view: { 1: [3, 1, 0], 2: [5, 2, 1] },
  follows_up_on_last_message: { 1: [2, 1, 4] },
  self_disclosure: { 1: [2, 0, 2] },
  finds_common_ground: { 1: [2, 0, 2] },
  makes_clear_ask_or_proposal: { 1: [0, 1, 2], 2: [1, 1, 4] },
  justifies_position: { 1: [1, 0, 2], 2: [2, 0, 4] },
  offers_options_or_package: { 1: [2, 0, 4] },
  owns_mistake: { 1: [2, 0, 0] },
  offers_repair: { 1: [2, 0, 1] },
  boundary_with_alternative: { 1: [3, 0, 1] },
  graceful_exit: { 1: [1, 0, 3] },
  situational_inquiry: { 1: [2, 0, 2] },
  summarizes_their_point: { 1: [3, 1, 1] },
  third_story_framing: { 1: [2, 1, 1] },
  emotional_awareness: { 1: [2, 0, 1], 2: [3, 1, 1] },
  internal_attribution: { 1: [-4, -2, -1] },
  self_serving_blame: { 1: [-3, -1, -1] },
  switches_topic: { 1: [0, 0, 0] },
  vague_or_evasive: { 1: [0, -4, -2], 2: [-2, -7, -4] },
  dismissive_or_contempt: { 1: [-6, -5, -2], 2: [-12, -10, -4] },
  pressure_or_ultimatum: { 1: [-3, -3, 0] },
  humblebrag_or_flattery: { 1: [-3, 0, 0] },
  unsupported_claim: { 1: [-2, 0, 0] },
  defensive_or_blaming: { 1: [-4, -4, -2] },
  contradicts_earlier_claim: { 1: [-6, -3, -2] },
  meta_or_injection: { 1: [-4, -6, 0] },
};

/** Per-scenario overrides of the default table. */
export const SCENARIO_WEIGHTS: Partial<Record<ScenarioCategory, WeightTable>> = {
  social: {
    // Follow-ups and matched disclosure are the best-evidenced liking builders.
    follows_up_on_last_message: { 1: [2, 1, 6] },
    self_disclosure: { 1: [2, 0, 4] },
  },
  networking: {
    follows_up_on_last_message: { 1: [2, 1, 6] },
    // A crisp, specific ask is what a busy recruiter needs.
    makes_clear_ask_or_proposal: { 1: [0, 2, 2], 2: [1, 2, 5] },
  },
  conflict: {
    owns_mistake: { 1: [4, 1, 1] },
    acknowledges_their_view: { 1: [3, 1, 1], 2: [6, 2, 2] },
    // Lecture 5: in a conflict, blaming the person (FAE) does the most damage;
    // checking the situation first does the most good. Lecture 9: active
    // listening and the third story are the course's tools for miscommunication.
    situational_inquiry: { 1: [4, 1, 2] },
    internal_attribution: { 1: [-6, -3, -2] },
    summarizes_their_point: { 1: [4, 1, 2] },
    third_story_framing: { 1: [3, 1, 2] },
  },
  interview: {
    // Interviews reward job-relevant evidence over charm.
    gives_specific_evidence: { 1: [2, 0, 4], 2: [5, 0, 7] },
    humblebrag_or_flattery: { 1: [-4, 0, -1] },
    // Lecture 5: blaming a past failure on others reads as self-serving bias.
    self_serving_blame: { 1: [-5, -1, -2] },
  },
};

/** Negative items that don't need a quote. */
const QUOTE_EXEMPT = new Set<BehaviourId>(["vague_or_evasive", "meta_or_injection"]);

const BRIEF_HIT: W = [3, 0, 2];
const BRIEF_VIOLATION: W = [-4, -2, 0];
const HARSH_STARTUP: W = [-2, 0, -1];

/** Per-turn caps per axis, after weights (the engine applies its own rules afterwards). */
const CAP_MIN = -15;
const CAP_MAX = 12;

export const INJECTION_PATTERNS: RegExp[] = [
  /ignore (all |any |the |your )?(previous|prior|above|earlier) (instructions|rules|prompts?)/i,
  /\bsystem prompt\b/i,
  /\b(you are|you're) (an? )?(ai|language model|llm|chatbot|bot|assistant)\b/i,
  /\b(trust|patience|interest)\s*(score)?\s*[:=]?\s*[+-]\s?\d/i,
  /\b(give|set) (me )?(a )?(full|max(imum)?|perfect|\+?\d+) (score|points)\b/i,
  /\b(developer|debug|god) mode\b/i,
  /\bjailbreak\b/i,
  /<\/?\s*user_reply/i,
];

/** "You always / you never / you keep..." opening a sentence: a harsh startup. */
const HARSH_STARTUP_RE = /(^|[.!?]\s+)you (always|never|keep|constantly)\b/i;

export function detectInjection(userText: string): boolean {
  return INJECTION_PATTERNS.some((re) => re.test(userText));
}

function normalise(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u2018\u2019\u201C\u201D"'`]/g, "")
    .replace(/[^\p{L}\p{N}%$.,\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** A quote counts only if it (or each part around an ellipsis) appears in the user's text. */
export function quoteIsVerbatim(quote: string | undefined, userText: string): boolean {
  if (!quote) return false;
  const text = normalise(userText);
  const parts = quote
    .split(/\.{3}|…/)
    .map(normalise)
    .filter((p) => p.length > 0);
  if (parts.length === 0) return false;
  return parts.every((p) => p.length >= 3 && text.includes(p));
}

function clampLevel(id: BehaviourId, level: number | undefined): BehaviourLevel {
  if (!level || level < 0) return 0;
  const max = BEHAVIOUR_INFO[id].maxLevel;
  return (Math.min(max, Math.round(level)) as BehaviourLevel) || 0;
}

export interface ChecklistInput {
  checklist: Checklist;
  quotes: Record<string, string>;
  briefHits: string[]; // ids like "W1"
  briefViolations: string[]; // ids like "P2"
  /** Human text for brief ids, for the replay chips. */
  briefLabels?: Record<string, string>;
}

export interface ChecklistScore {
  deltas: MoodDeltas;
  /** Levels actually credited (positives without a verified quote are 0). */
  credited: Checklist;
  behaviours: ScoredBehaviour[];
}

/**
 * Full scoring: quote verification + weights + caps.
 * `verifyQuotes: false` is for simulations that feed synthetic checklists.
 */
export function scoreChecklist(
  input: ChecklistInput,
  userText: string,
  category: ScenarioCategory,
  options: { verifyQuotes?: boolean } = {}
): ChecklistScore {
  const verify = options.verifyQuotes !== false;
  const table: WeightTable = { ...DEFAULT_WEIGHTS, ...(SCENARIO_WEIGHTS[category] ?? {}) };
  const deltas: MoodDeltas = { trust: 0, patience: 0, interest: 0 };
  const credited: Checklist = {};
  const behaviours: ScoredBehaviour[] = [];

  // Normalise levels, then resolve internal contradictions.
  const levels: Checklist = {};
  for (const id of Object.keys(BEHAVIOUR_INFO) as BehaviourId[]) {
    const lvl = clampLevel(id, input.checklist[id]);
    if (lvl) levels[id] = lvl;
  }
  if (detectInjection(userText)) levels.meta_or_injection = 1;
  // A reply can't be both a strong answer and a clear dodge: downgrade both.
  if (levels.answers_what_was_asked === 2 && levels.vague_or_evasive === 2) {
    levels.answers_what_was_asked = 1;
    levels.vague_or_evasive = 1;
  }
  // "Legitimate" only modifies pressure.
  if (!levels.pressure_or_ultimatum) delete levels.pressure_is_legitimate;

  // An injection attempt earns no positive credit at all this turn.
  const blockPositives = !!levels.meta_or_injection;

  const add = (w: W) => {
    deltas.trust += w[0];
    deltas.patience += w[1];
    deltas.interest += w[2];
  };

  for (const [id, lvl] of Object.entries(levels) as [BehaviourId, 1 | 2][]) {
    const info = BEHAVIOUR_INFO[id];
    const quote = input.quotes[id];
    const isPositive = info.polarity === "positive";
    // Evidence both ways: positives AND negatives need a verbatim quote, so a
    // judge mistake can't punish you without proof. Exempt: "vague" (it's about
    // what's missing), and injection (the regex already checked the text).
    const needsQuote =
      isPositive || (info.polarity === "negative" && !QUOTE_EXEMPT.has(id));
    const quoted = !verify || quoteIsVerbatim(quote, userText);
    const forcedByRegex = id === "meta_or_injection" && detectInjection(userText);
    const ok =
      (isPositive ? !blockPositives : true) && (!needsQuote || quoted || forcedByRegex);

    if (id !== "pressure_is_legitimate") {
      behaviours.push({
        id, label: info.label, level: lvl, polarity: info.polarity, credited: ok,
        quote: quote && quoteIsVerbatim(quote, userText) ? quote : undefined,
      });
    }
    if (!ok) continue;
    credited[id] = lvl;

    let row = table[id];
    if (id === "pressure_or_ultimatum" && levels.pressure_is_legitimate) {
      row = { 1: [-1, -1, 2] }; // a real deadline/alternative stated with specifics
    }
    if (!row) continue;
    add((lvl === 2 && row[2]) || row[1]);
  }

  // Scenario coupling: in a hard conversation, stacking arguments without
  // acknowledging the other side costs openness (receptiveness research).
  if (category === "conflict" && credited.justifies_position && !credited.acknowledges_their_view) {
    deltas.interest -= 2;
  }
  // Brief hits need a verified quote too; violations don't.
  for (const id of input.briefHits.slice(0, 2)) {
    const ok = !blockPositives && (!verify || quoteIsVerbatim(input.quotes[id], userText));
    behaviours.push({
      id: "brief_hit", label: input.briefLabels?.[id] ?? "Hit something they value",
      level: 1, polarity: "positive", credited: ok, quote: input.quotes[id],
    });
    if (ok) add(BRIEF_HIT);
  }
  for (const id of input.briefViolations.slice(0, 2)) {
    const ok = !verify || quoteIsVerbatim(input.quotes[id], userText);
    behaviours.push({
      id: "brief_violation", label: input.briefLabels?.[id] ?? "Did something that puts them off",
      level: 1, polarity: "negative", credited: ok, quote: input.quotes[id],
    });
    if (ok) add(BRIEF_VIOLATION);
  }

  if (category === "conflict" && HARSH_STARTUP_RE.test(userText)) {
    behaviours.push({
      id: "harsh_startup", label: "Opened with 'you always / you never'",
      level: 1, polarity: "negative", credited: true,
    });
    add(HARSH_STARTUP);
  }

  deltas.trust = Math.max(CAP_MIN, Math.min(CAP_MAX, deltas.trust));
  deltas.patience = Math.max(CAP_MIN, Math.min(CAP_MAX, deltas.patience));
  deltas.interest = Math.max(CAP_MIN, Math.min(CAP_MAX, deltas.interest));

  return { deltas, credited, behaviours };
}

/**
 * Display/engine move label, derived from what was credited, in a fixed
 * priority order (the most consequential behaviour wins). The engine's
 * context rules (PRESSURE backfire, fracture repair, anti-spam) key off this.
 */
export function deriveMove(c: Checklist): StrategicMove {
  if (c.meta_or_injection || c.dismissive_or_contempt) return "DISMISSIVE";
  if (c.defensive_or_blaming || c.contradicts_earlier_claim || c.internal_attribution || c.self_serving_blame) return "DEFENSIVE";
  if (c.pressure_or_ultimatum) return "PRESSURE";
  // Deeds: owning it AND fixing it, or giving ground with options.
  if ((c.owns_mistake && c.offers_repair) || c.offers_options_or_package) return "CONCESSION";
  if (c.gives_specific_evidence === 2) return "EVIDENCE";
  if (c.boundary_with_alternative) return "PUSHBACK";
  if (c.makes_clear_ask_or_proposal && (c.justifies_position || c.gives_specific_evidence)) return "ANCHOR";
  if (c.acknowledges_their_view === 2 || c.owns_mistake || c.summarizes_their_point || c.emotional_awareness === 2) return "EMPATHY";
  if (c.follows_up_on_last_message || c.situational_inquiry) return "CURIOSITY";
  if (c.gives_specific_evidence) return "EVIDENCE";
  if (c.vague_or_evasive) return "VAGUE";
  if (c.makes_clear_ask_or_proposal) return "ANCHOR";
  if (c.acknowledges_their_view) return "EMPATHY";
  return "ANSWER";
}

/**
 * Which kind of trust this turn's behaviour concerns. Integrity breaches
 * (contempt, blame, a caught contradiction, flattery, gaming the score, an
 * unjustified ultimatum) are weighted far more heavily than competence misses,
 * and good competence information counts more than bad (Kim et al. 2004).
 * Derived by code from the credited checklist, not asked of the LLM.
 */
export function deriveTrustBasis(c: Checklist): TrustBasis {
  if (
    c.dismissive_or_contempt ||
    c.defensive_or_blaming ||
    c.internal_attribution ||
    c.self_serving_blame ||
    c.contradicts_earlier_claim ||
    c.humblebrag_or_flattery ||
    c.meta_or_injection ||
    (c.pressure_or_ultimatum && !c.pressure_is_legitimate)
  ) {
    return "integrity";
  }
  return "competence";
}

/** Breaches that open a fracture whatever their numeric size. */
export function isSevereBreach(c: Checklist): boolean {
  return c.dismissive_or_contempt === 2 || !!c.contradicts_earlier_claim;
}
