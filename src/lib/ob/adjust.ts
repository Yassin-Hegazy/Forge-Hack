/**
 * Small, traced engine effects grounded in the OB lecture notes.
 * Applied to a turn's deltas before the game-theory engine runs (like the
 * silence clock), in the API route and in the balance check alike.
 */
import { CHARACTER_STYLES, STYLE_LABELS, type StyleDimension } from "@/data/ob/characterStyles";
import { turnStyle } from "./lens";
import type { MoodDeltas, ScenarioCategory, ScoredBehaviour, TurnRecord } from "@/lib/types";

/** Dimensions where a clear fit or clash shows within one message. */
const FIT_DIMENSIONS: StyleDimension[] = ["preciseness", "reflectiveness", "expressiveness"];

/** Lecture 5, slide 24: early information in an interview counts more. */
export const FIRST_IMPRESSION_WEIGHT = 1.3;

export interface ObAdjustment {
  extraDeltas: MoodDeltas;
  trace: string[];
}

export function obAdjustments(params: {
  category: ScenarioCategory;
  /** The turn being scored (1 = first user message). */
  turnNumber: number;
  characterId: string;
  characterName: string;
  userText: string;
  behaviours: ScoredBehaviour[] | undefined;
  /** The judge's deltas for this turn, before any other adjustment. */
  judgeDeltas: MoodDeltas;
}): ObAdjustment {
  const extra: MoodDeltas = { trust: 0, patience: 0, interest: 0 };
  const trace: string[] = [];
  const name = params.characterName.replace(/^Dr\.\s*/, "").split(" ")[0];

  // First impressions (L5 s24): the first interview answer counts x1.3, both ways.
  if (params.category === "interview" && params.turnNumber === 1) {
    const k = FIRST_IMPRESSION_WEIGHT - 1;
    extra.trust += Math.round(params.judgeDeltas.trust * k);
    extra.patience += Math.round(params.judgeDeltas.patience * k);
    extra.interest += Math.round(params.judgeDeltas.interest * k);
    if (extra.trust || extra.patience || extra.interest) {
      trace.push(`First impression (Lecture 5, slide 24): the first answer counts ×${FIRST_IMPRESSION_WEIGHT}`);
    }
  }

  // Style fit (L9 s7): matching a dimension they're high on helps a little;
  // being at the opposite end on one costs a little. At most ±1 each.
  const theirs = CHARACTER_STYLES[params.characterId];
  if (theirs && params.behaviours) {
    const mine = turnStyle({ turnNumber: params.turnNumber, userMessage: params.userText, behaviours: params.behaviours } as TurnRecord);
    const fit = FIT_DIMENSIONS.find((d) => theirs[d] === 2 && mine[d] === 2);
    const clash = FIT_DIMENSIONS.find((d) => Math.abs(theirs[d] - mine[d]) === 2);
    if (fit) {
      extra.interest += 1;
      trace.push(`Style fit with ${name} on ${STYLE_LABELS[fit].toLowerCase()} (Lecture 9, slide 7): +1 interest`);
    }
    if (clash) {
      extra.patience -= 1;
      trace.push(`Style clash with ${name} on ${STYLE_LABELS[clash].toLowerCase()} (Lecture 9, slide 7): -1 patience`);
    }
  }

  return { extraDeltas: extra, trace };
}
