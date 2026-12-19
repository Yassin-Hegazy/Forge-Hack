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
  /** Server-issued HMAC over state + meta + conversation so far. */
  stateToken: z.string().max(200).optional(),
});

