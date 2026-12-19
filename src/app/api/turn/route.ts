import { NextResponse } from "next/server";
import { z } from "zod";
import { getCharacterProfile } from "@/data/scenarios";
import { stepEngine } from "@/lib/engine/gameTheory";
import { NEGO_ISSUE_IDS, stepWithNegotiation } from "@/lib/engine/negotiation";
import { generateCharacterReply } from "@/lib/llm/character";
import { ProviderConfigError, RateLimitError } from "@/lib/llm/client";
import { evaluateUserTurn } from "@/lib/llm/judge";
import { STRATEGIC_MOVES, type TurnRecord } from "@/lib/types";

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

const TurnRequestSchema = z.object({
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
  currentState: z.object({
    trust: z.number().min(0).max(100),
    patience: z.number().min(0).max(100),
    interest: z.number().min(0).max(100),
  }),
  engineMeta: z.object({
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
  }),
});

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body.", code: "BAD_REQUEST" },
      { status: 400 }
    );
  }

  const parsed = TurnRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Request validation failed.",
        code: "BAD_REQUEST",
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const { scenarioId, characterId, messages, currentState, engineMeta } =
    parsed.data;

  const lastMessage = messages[messages.length - 1];
  if (lastMessage.role !== "user") {
    return NextResponse.json(
      { error: "Latest message must be from the user.", code: "BAD_REQUEST" },
      { status: 400 }
    );
  }

  const lookup = getCharacterProfile(scenarioId, characterId);
  if (!lookup) {
    return NextResponse.json(
      { error: "Scenario or character not found.", code: "NOT_FOUND" },
      { status: 404 }
    );
  }

  const { character, scenario } = lookup;

  try {
    // 1. JUDGE LLM CALL — scores the user's latest reply against the hidden brief
    const { evaluation, provider: judgeProvider } = await evaluateUserTurn({
      character,
      category: scenario.category,
      currentState,
      messages,
    });

    // 2. GAME-THEORY ENGINE (pure TypeScript) — updates hidden state, payoff, stance, outcome
    // Negotiation characters run the numeric offer model around the mood engine.
    const engineResult = character.negotiation
      ? stepWithNegotiation(
          currentState,
          engineMeta,
          evaluation,
          character.gameTheory,
          character.outcomeLabels,
          character.negotiation
        )
      : stepEngine(
          currentState,
          engineMeta,
          evaluation,
          character.gameTheory,
          character.outcomeLabels
        );

    // 3. CHARACTER LLM CALL — conditioned strictly on updated hidden state & engine directive
    const { reply: characterReply, provider: charProvider } =
      await generateCharacterReply({
        character,
        messages,
        engineResult,
      });

    const outcomeLabel =
      engineResult.outcomeLabel ??
      (engineResult.outcome === "STRONG_WIN"
        ? character.outcomeLabels.strongWin
        : engineResult.outcome === "WIN"
          ? character.outcomeLabels.win
          : engineResult.outcome === "PARTIAL"
            ? character.outcomeLabels.partial
            : engineResult.outcome === "LOSS"
              ? character.outcomeLabels.loss
              : undefined);

    const turnRecord: TurnRecord = {
      turnNumber: engineResult.nextMeta.turnNumber,
      userMessage: lastMessage.content,
      characterReply,
      stateAfter: engineResult.newState,
      payoffAfter: engineResult.payoffAfter,
      payoffDelta: engineResult.payoffDelta,
      surplusAfter: engineResult.surplus,
      effectiveDeltas: engineResult.effectiveDeltas,
      move: evaluation.move,
      judgeReason: evaluation.reason,
      coachingTip: evaluation.tip,
      stance: engineResult.stance,
      characterAction: engineResult.characterAction,
      outcome: engineResult.outcome,
      ruleTrace: engineResult.ruleTrace,
      backfired: engineResult.backfired,
      repairedTrust: engineResult.repairedTrust,
      triggeredFracture: engineResult.triggeredFracture,
      judgeFallbackUsed: evaluation.fallbackUsed,
      behaviours: evaluation.behaviours,
      betterReply: evaluation.betterReply,
      fractureType: engineResult.fractureType,
      negotiation: engineResult.negotiation,
    };

    return NextResponse.json({
      provider: charProvider ?? judgeProvider,
      characterReply,
      turnRecord,
      nextState: engineResult.newState,
      nextMeta: engineResult.nextMeta,
      outcome: engineResult.outcome,
      outcomeLabel,
    });
  } catch (err) {
    if (err instanceof RateLimitError) {
      return NextResponse.json(
        {
          error: `Free-tier rate limit reached (${err.provider}). Wait ${err.retryAfterSeconds}s and retry — your message is still saved.`,
          code: "RATE_LIMITED",
          retryAfterSeconds: err.retryAfterSeconds,
          provider: err.provider,
        },
        {
          status: 429,
          headers: { "Retry-After": String(err.retryAfterSeconds) },
        }
      );
    }

    if (err instanceof ProviderConfigError) {
      return NextResponse.json(
        { error: err.message, code: "MISSING_API_KEY" },
        { status: 503 }
      );
    }

    console.error("[/api/turn] Unexpected error:", err);
    return NextResponse.json(
      {
        error: "Something went wrong generating the turn. Please try again.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 }
    );
  }
}
