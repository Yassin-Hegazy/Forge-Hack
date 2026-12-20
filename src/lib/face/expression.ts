/**
 * Facial expression model: the hidden mood leaks onto the character's face the
 * way it would in real life, coarsely and imperfectly.
 *
 * Three layers, mixed in this order:
 *   1. Baseline: a named expression picked from the mood (a few broad states,
 *      never a readout of the numbers).
 *   2. Reaction beat: a 1-2 second flash right after your message lands
 *      (eyebrow up at real evidence, a flinch at something dismissive).
 *   3. Idle cues: during a silence they glance away, then look down at a phone.
 *
 * Expressiveness scales everything toward a neutral face: high self-monitors
 * (OB Lecture 3, slide 23) keep a poker face, so their mood is harder to read.
 * The per-character value lives in src/data/ob/personality.ts.
 * Pure functions only; the component animates between the results.
 */
import type { MoodState, OutcomeStatus, ScoredBehaviour, StrategicMove } from "@/lib/types";

export interface Expression {
  /** Brow height: -1 lowered .. 1 raised. */
  brow: number;
  /** Inner brows pulled together (concern, irritation): 0..1. */
  knit: number;
  /** One brow up, one down (skepticism): -1..1. */
  browAsym: number;
  /** Eye openness: about 0.55 narrowed .. 1.2 wide. */
  lid: number;
  /** Mouth curve: -1 frown .. 1 smile. */
  smile: number;
  /** Where they look: -1..1 on each axis (positive y = down). */
  gazeX: number;
  gazeY: number;
  /** Head tilt in degrees. */
  tilt: number;
}

export type FaceState =
  | "neutral"
  | "interested"
  | "warm"
  | "doubtful"
  | "impatient"
  | "cold"
  | "uneasy";

export type BeatKind = "spark" | "skeptic" | "flinch" | "puzzled";
export type IdleKind = "none" | "glance" | "phone" | "thinking";

export const NEUTRAL: Expression = {
  brow: 0, knit: 0, browAsym: 0, lid: 1, smile: 0.05, gazeX: 0, gazeY: 0, tilt: 0,
};

const PRESETS: Record<FaceState, Expression> = {
  neutral: NEUTRAL,
  interested: { brow: 0.3, knit: 0, browAsym: 0, lid: 1.08, smile: 0.25, gazeX: 0, gazeY: 0, tilt: 4 },
  warm: { brow: 0.2, knit: 0, browAsym: 0, lid: 0.95, smile: 0.7, gazeX: 0, gazeY: 0, tilt: 3 },
  doubtful: { brow: -0.1, knit: 0.2, browAsym: 0.55, lid: 0.85, smile: -0.1, gazeX: 0, gazeY: 0, tilt: -3 },
  impatient: { brow: -0.2, knit: 0.35, browAsym: 0, lid: 0.82, smile: -0.25, gazeX: 0.25, gazeY: 0, tilt: 0 },
  cold: { brow: -0.45, knit: 0.55, browAsym: 0, lid: 0.72, smile: -0.35, gazeX: 0, gazeY: 0, tilt: 0 },
  uneasy: { brow: 0.25, knit: 0.35, browAsym: 0, lid: 0.95, smile: 0.08, gazeX: 0.35, gazeY: 0.3, tilt: -2 },
};

const BEATS: Record<BeatKind, Partial<Expression>> = {
  spark: { brow: 0.75, lid: 1.18, smile: 0.3 },
  skeptic: { browAsym: 0.8, lid: 0.8, smile: -0.15, tilt: -5 },
  flinch: { brow: -0.6, knit: 0.85, lid: 0.7, smile: -0.5 },
  puzzled: { brow: 0.45, knit: 0.45, tilt: -8, smile: -0.05 },
};

const IDLES: Record<Exclude<IdleKind, "none">, Partial<Expression>> = {
  glance: { gazeX: 0.85, gazeY: -0.1 },
  phone: { gazeX: 0.3, gazeY: 0.9, lid: 0.68, brow: -0.1 },
  thinking: { gazeX: -0.45, gazeY: -0.55 },
};

/** Fallback by difficulty, for characters without a personality profile. */
export function expressivenessFor(difficulty: "Easy" | "Medium" | "Hard"): number {
  return difficulty === "Easy" ? 1 : difficulty === "Medium" ? 0.8 : 0.5;
}

/** The broad expression the current mood shows. Order matters: strongest signal wins. */
export function faceStateFor(mood: MoodState, awkwardness = 0, outcome: OutcomeStatus = "ONGOING"): FaceState {
  if (outcome === "STRONG_WIN" || outcome === "WIN") return "warm";
  if (outcome === "LOSS") return "cold";
  if (outcome === "PARTIAL") return "neutral";
  if (mood.trust < 30) return "cold";
  if (mood.patience < 30) return "impatient";
  if (awkwardness >= 55) return "uneasy";
  if (mood.trust < 42) return "doubtful";
  if (mood.interest >= 65 && mood.trust >= 55) return "warm";
  if (mood.interest >= 55) return "interested";
  if (mood.patience < 42) return "impatient";
  return "neutral";
}

/** The quick reaction to your last message, if it had one. */
export function beatFor(turn: {
  behaviours?: ScoredBehaviour[];
  move?: StrategicMove;
  backfired?: boolean;
  triggeredFracture?: boolean;
} | undefined): BeatKind | null {
  if (!turn) return null;
  const hit = (ids: string[], polarity: "positive" | "negative") =>
    (turn.behaviours ?? []).some(
      // Only what the engine actually counted: an uncredited item had no quote to back it.
      (b) => ids.includes(b.id) && b.polarity === polarity && b.credited
    );
  if (hit(["meta_or_injection"], "negative")) return "puzzled";
  if (
    turn.triggeredFracture ||
    turn.backfired ||
    hit(["dismissive_or_contempt", "defensive_or_blaming", "pressure_or_ultimatum", "harsh_startup", "brief_violation"], "negative")
  ) {
    return "flinch";
  }
  if (hit(["vague_or_evasive", "humblebrag_or_flattery", "unsupported_claim", "contradicts_earlier_claim"], "negative")) {
    return "skeptic";
  }
  if (
    hit(["gives_specific_evidence", "follows_up_on_last_message", "finds_common_ground", "brief_hit", "owns_mistake"], "positive")
  ) {
    return "spark";
  }
  if (turn.move === "VAGUE") return "skeptic";
  return null;
}

function mix(base: Expression, over: Partial<Expression>, amount: number): Expression {
  const out = { ...base };
  for (const key of Object.keys(over) as (keyof Expression)[]) {
    out[key] = base[key] + ((over[key] as number) - base[key]) * amount;
  }
  return out;
}

/** Scale an expression toward neutral by how expressive the character is. */
function damp(e: Expression, expressiveness: number): Expression {
  return mix(NEUTRAL, e, expressiveness);
}

export interface FaceInputs {
  mood: MoodState;
  awkwardness?: number;
  outcome?: OutcomeStatus;
  beat?: BeatKind | null;
  idle?: IdleKind;
  expressiveness?: number;
}

/** The target face for this moment. */
export function targetExpression(inputs: FaceInputs): { state: FaceState; expression: Expression } {
  const expressiveness = inputs.expressiveness ?? 1;
  const state = faceStateFor(inputs.mood, inputs.awkwardness, inputs.outcome);
  let e = PRESETS[state];
  if (inputs.beat) e = mix(e, BEATS[inputs.beat], 0.85);
  e = damp(e, expressiveness);
  // Looking away isn't hidden by a poker face, so idle cues are applied after damping.
  if (inputs.idle && inputs.idle !== "none") e = mix(e, IDLES[inputs.idle], 0.9);
  return { state, expression: e };
}

/** Plain-words description for screen readers (the same thing a sighted player sees). */
export function describeFace(firstName: string, state: FaceState, idle: IdleKind = "none"): string {
  if (idle === "phone") return `${firstName} is looking down at their phone.`;
  if (idle === "glance") return `${firstName} glances away.`;
  if (idle === "thinking") return `${firstName} is thinking about what you said.`;
  const words: Record<FaceState, string> = {
    neutral: "has a neutral expression",
    interested: "looks interested",
    warm: "is smiling",
    doubtful: "looks unconvinced",
    impatient: "looks impatient",
    cold: "looks cold",
    uneasy: "looks a little uncomfortable",
  };
  return `${firstName} ${words[state]}.`;
}
