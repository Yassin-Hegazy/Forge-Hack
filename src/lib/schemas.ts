import { z } from "zod";
import { STRATEGIC_MOVES } from "@/lib/types";
import { NEGO_ISSUE_IDS } from "@/lib/engine/negotiation";

/** Request / state schemas shared by the turn route and the state signer. */

const STANCES = [
  "GUARDED",
  "WARMING_UP",
  "ENGAGED",
  "LOSING_PATIENCE",
  "FRACTURED",
  "CLOSING_STRONG_WIN",
  "CLOSING_WIN",
  "CLOSING_PARTIAL",
  "WALKING_AWAY",
] as const;

export const MoodSchema = z.object({
  trust: z.number().min(0).max(100),
  patience: z.number().min(0).max(100),
  interest: z.number().min(0).max(100),
});

export const EngineMetaSchema = z.object({
  turnNumber: z.number().int().min(0).max(30),
  trustFractureTurns: z.number().int().min(0).max(5),
  recentMoves: z.array(z.enum(STRATEGIC_MOVES)).max(10),
  previousStance: z.enum(STANCES),
  reciprocityEarned: z.boolean(),
  fractureType: z.enum(["competence", "integrity"]).nullable().optional(),
  fractureLost: z.number().min(0).max(100).optional(),
  cleanStreak: z.number().int().min(0).max(10).optional(),
  trustCeiling: z.number().min(0).max(100).nullable().optional(),
  awkwardness: z.number().min(0).max(100).optional(),
  nego: z
    .object({
      offer: z.partialRecord(z.enum(NEGO_ISSUE_IDS), z.number().min(0)),
      reach: z.number().min(0).max(1),
      lastAsk: z.partialRecord(z.enum(NEGO_ISSUE_IDS), z.number().min(0)),
      asked: z.boolean(),
      boostsUsed: z.number().int().min(0).max(10),
      packageBoostsUsed: z.number().int().min(0).max(10),
      offenseStreak: z.number().int().min(0).max(10),
      deal: z.partialRecord(z.enum(NEGO_ISSUE_IDS), z.number().min(0)).optional(),
    })
    .optional(),
});

export const TurnRequestSchema = z.object({
  scenarioId: z.string().min(1),
  characterId: z.string().min(1),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(2000),
      })
    )
    .min(1)
    .max(40),
  currentState: MoodSchema,
  engineMeta: EngineMetaSchema,
  /** Client-measured timing and voice delivery (not signed: faking it only fools yourself). */
  timing: z
    .object({ thinkMs: z.number().min(0).max(3_600_000), mode: z.enum(["text", "voice"]) })
    .optional(),
  delivery: z
    .object({
      durationMs: z.number().min(0).max(120_000),
      words: z.number().int().min(0).max(1000),
      wpm: z.number().min(0).max(600),
      fillers: z.number().int().min(0).max(500),
      longestPauseMs: z.number().min(0).max(120_000),
      leadingSilenceMs: z.number().min(0).max(120_000),
      trailingOff: z.boolean().optional(),
    })
    .optional(),
  /**
   * A silence event: the user said nothing for a long time, so the character
   * reacts on their own. The conversation must end with the character's message.
   */
  event: z
    .object({ type: z.literal("silence"), silentMs: z.number().min(0).max(3_600_000), mode: z.enum(["text", "voice"]) })
    .optional(),
  /** True when a spoken answer was edited too much for its delivery metrics to apply. */
  voiceEdited: z.boolean().optional(),
  /** Server-issued HMAC over state + meta + conversation so far. */
  stateToken: z.string().max(200).optional(),
});

