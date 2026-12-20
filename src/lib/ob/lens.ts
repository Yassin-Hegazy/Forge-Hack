/**
 * The OB lens: reads a finished session through the HROB 502 concepts.
 * Pure functions over the turn records, so the replay and tests share them.
 */
import { BEHAVIOUR_CONCEPT, OB_CONCEPTS, type ObConceptId } from "@/data/ob/concepts";
import {
  CHARACTER_STYLES,
  STYLE_DIMENSIONS,
  type StyleDimension,
  type StyleLevel,
  type StyleProfile,
} from "@/data/ob/characterStyles";
import { faceStateFor } from "@/lib/face/expression";
import { faceExpressiveness } from "@/data/ob/personality";
import type { ScenarioCategory, ScoredBehaviour, TurnRecord } from "@/lib/types";

export interface ConceptSighting {
  concept: ObConceptId;
  turnNumber: number;
  /** Did it help (you used the tool) or hurt (you fell into the bias)? */
  effect: "helped" | "hurt" | "context";
  note: string;
  quote?: string;
}

const credited = (t: TurnRecord, id: string): ScoredBehaviour | undefined =>
  (t.behaviours ?? []).find((b) => b.id === id && b.credited);

/** Course concepts the user showed or fell into, turn by turn. */
export function conceptSightings(
  turns: TurnRecord[],
  opts: { category: ScenarioCategory; prediction?: { target?: number; walkAway?: number } | null }
): ConceptSighting[] {
  const out: ConceptSighting[] = [];
  const user = turns.filter((t) => t.turnNumber > 0);

  for (const t of user) {
    for (const b of t.behaviours ?? []) {
      const concept = BEHAVIOUR_CONCEPT[b.id];
      if (!concept || !b.credited) continue;
      const hurt = b.polarity === "negative";
      out.push({
        concept,
        turnNumber: t.turnNumber,
        effect: hurt ? "hurt" : "helped",
        note: b.label,
        quote: b.quote,
      });
    }
  }

  // Anchoring (L5 s37–38): the first number in a negotiation, and whether the
  // user set their own range first.
  if (opts.category === "negotiation") {
    const firstAsk = user.find((t) => t.negotiation?.ask && Object.keys(t.negotiation.ask).length > 0);
    if (firstAsk) {
      const ranged = opts.prediction?.target !== undefined && opts.prediction?.walkAway !== undefined;
      out.push({
        concept: "anchoring_bias",
        turnNumber: firstAsk.turnNumber,
        effect: ranged ? "helped" : "context",
        note: ranged
          ? "You put the first number on the table after setting your own target and walk-away, as the lecture advises."
          : "Your first number became the anchor for the rest of the talk. Next time, set your target and walk-away before you start.",
      });
    }
  }

  // First impressions in the interview (L5 s24).
  if (opts.category === "interview" && user[0]) {
    const first = user[0];
    const hurt = first.kind === "silence" || (first.behaviours ?? []).some((b) => b.polarity === "negative" && b.credited);
    const helped = (first.behaviours ?? []).some((b) => b.polarity === "positive" && b.credited);
    out.push({
      concept: "interview_first_impressions",
      turnNumber: first.turnNumber,
      effect: hurt ? "hurt" : helped ? "helped" : "context",
      note: first.kind === "silence"
        ? "You opened with a long silence, and early impressions stick."
        : hurt
        ? "Your first answer had something that put them off, and early impressions stick."
        : helped
          ? "Your first answer landed, and early impressions stick."
          : "Your first answer was neutral, so the first impression was left open.",
    });
  }

  return out.sort((a, b) => a.turnNumber - b.turnNumber);
}

const lvl = (b: ScoredBehaviour | undefined): number => (b ? b.level : 0);

/**
 * Per-turn style score (0..2 per dimension) estimated from what the judge
 * credited, following the definitions in Lecture 9, slide 7.
 */
export function turnStyle(t: TurnRecord): StyleProfile {
  const c = (id: string) => credited(t, id);
  const msg = t.userMessage ?? "";
  const words = msg.trim().split(/\s+/).filter(Boolean).length;
  const questions = (msg.match(/\?/g) ?? []).length;
  const clamp = (n: number) => Math.max(0, Math.min(2, n)) as StyleLevel;
  return {
    expressiveness: clamp((words >= 25 ? 1 : 0) + (words >= 60 ? 1 : 0) + (c("self_disclosure") ? 1 : 0)),
    preciseness: clamp(lvl(c("gives_specific_evidence")) + (lvl(c("makes_clear_ask_or_proposal")) === 2 ? 1 : 0) + (lvl(c("answers_what_was_asked")) === 2 ? 1 : 0) - lvl(c("vague_or_evasive"))),
    verbalAggressiveness: clamp(lvl(c("dismissive_or_contempt")) + (c("pressure_or_ultimatum") ? 1 : 0) + (c("internal_attribution") ? 1 : 0) + (c("harsh_startup") ? 1 : 0)),
    reflectiveness: clamp((c("follows_up_on_last_message") ? 1 : 0) + (c("summarizes_their_point") ? 1 : 0) + (c("situational_inquiry") ? 1 : 0) + (questions >= 2 ? 1 : 0)),
    emotionality: clamp(lvl(c("emotional_awareness")) + (c("defensive_or_blaming") ? 1 : 0) + (/!/.test(msg) ? 1 : 0)),
    deceptiveness: clamp((c("humblebrag_or_flattery") ? 1 : 0) + (c("contradicts_earlier_claim") ? 2 : 0) + (lvl(c("vague_or_evasive")) === 2 ? 1 : 0)),
  };
}

export interface StyleComparison {
  user: Record<StyleDimension, number>; // 0..2 average
  userLevel: StyleProfile;
  character: StyleProfile;
  /** Dimensions where you were two levels apart (low vs high). */
  gaps: StyleDimension[];
  /** Dimensions where you matched. */
  matches: StyleDimension[];
}

/** Your session style vs the character's, for the "style fit" idea in Lecture 9, slide 7. */
export function compareStyles(turns: TurnRecord[], characterId: string): StyleComparison | null {
  const character = CHARACTER_STYLES[characterId];
  const user = turns.filter((t) => t.turnNumber > 0 && t.kind !== "silence");
  if (!character || user.length === 0) return null;
  const sum = Object.fromEntries(STYLE_DIMENSIONS.map((d) => [d, 0])) as Record<StyleDimension, number>;
  for (const t of user) {
    const ts = turnStyle(t);
    for (const d of STYLE_DIMENSIONS) sum[d] += ts[d];
  }
  const avg = Object.fromEntries(STYLE_DIMENSIONS.map((d) => [d, Math.round((sum[d] / user.length) * 10) / 10])) as Record<StyleDimension, number>;
  const userLevel = Object.fromEntries(
    STYLE_DIMENSIONS.map((d) => [d, (avg[d] >= 1.34 ? 2 : avg[d] >= 0.5 ? 1 : 0) as StyleLevel])
  ) as StyleProfile;
  return {
    user: avg,
    userLevel,
    character,
    gaps: STYLE_DIMENSIONS.filter((d) => Math.abs(userLevel[d] - character[d]) >= 2),
    matches: STYLE_DIMENSIONS.filter((d) => userLevel[d] === character[d]),
  };
}

export interface DissonanceSummary {
  /** Turns where they felt unconvinced or worse. */
  turns: number[];
  hardToRead: boolean;
}

/**
 * Emotional labour (Lecture 6, slides 21–25): turns where the character felt
 * negative. For high self-monitors (Lecture 3, slide 23) their face showed
 * far less of it than they felt: surface acting, a poker face.
 */
export function emotionalDissonance(turns: TurnRecord[], characterId: string, difficulty: "Easy" | "Medium" | "Hard"): DissonanceSummary {
  const negative = turns
    .filter((t) => t.turnNumber > 0)
    .filter((t) => ["cold", "impatient", "doubtful"].includes(faceStateFor(t.stateAfter, t.awkwardness ?? 0)))
    .map((t) => t.turnNumber);
  return { turns: negative, hardToRead: faceExpressiveness(characterId, difficulty) <= 0.5 };
}

export { OB_CONCEPTS };
