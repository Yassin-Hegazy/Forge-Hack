import { NextResponse } from "next/server";
import { getCharacterProfile } from "@/data/scenarios";
import { stepEngine } from "@/lib/engine/gameTheory";
import { stepWithNegotiation } from "@/lib/engine/negotiation";
import { generateCharacterReply } from "@/lib/llm/character";
import { ProviderConfigError, ProviderUnavailableError, RateLimitError } from "@/lib/llm/client";
import { checkRateLimit, clientKey } from "@/lib/rateLimit";
import { evaluateUserTurn } from "@/lib/llm/judge";
import { obAdjustments } from "@/lib/ob/adjust";
import { BEHAVIOURS, type BehaviourId, type Checklist, type TurnRecord } from "@/lib/types";
import { assessTurnFlow } from "@/lib/engine/conversationFlow";
import { TurnRequestSchema } from "@/lib/schemas";
import { signState, verifyState } from "@/lib/stateToken";

export async function POST(request: Request) {
  // Protect the shared free-tier quota before doing any work.
  const limited = checkRateLimit(clientKey(request));
  if (!limited.ok) {
    return NextResponse.json(
      {
        error: `You're sending turns very quickly. Try again in ${limited.retryAfterSeconds}s.`,
        code: "TOO_MANY_TURNS",
        retryAfterSeconds: limited.retryAfterSeconds,
      },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSeconds) } }
    );
  }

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

  const { scenarioId, characterId, messages, currentState, engineMeta, stateToken, timing, delivery } =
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

  // The state and the conversation so far must be exactly what the server
  // handed out last turn (no edited trust, rewound offers or rewritten replies).
  if (
    !verifyState(stateToken ?? "", {
      scenarioId,
      characterId,
      state: currentState,
      meta: engineMeta,
      history: messages.slice(0, -1),
    })
  ) {
    return NextResponse.json(
      {
        error:
          "This session couldn't be verified (it was changed, or saved by an older version). Press Reset to start a fresh conversation.",
        code: "STATE_INVALID",
      },
      { status: 400 }
    );
  }

  try {
    // 1. JUDGE LLM CALL — scores the user's latest reply against the hidden brief
    const { evaluation, provider: judgeProvider } = await evaluateUserTurn({
      character,
      category: scenario.category,
      currentState,
      messages,
    });

    const judgeDeltas = { ...evaluation.deltas };

    // 1b. CONVERSATION FLOW — silence before replying, voice delivery, awkwardness
    const credited: Checklist = {};
    for (const b of evaluation.behaviours ?? []) {
      if (b.credited && (BEHAVIOURS as readonly string[]).includes(b.id)) {
        credited[b.id as BehaviourId] = b.level;
      }
    }
    const flow = assessTurnFlow({
      timing,
      delivery,
      lastCharacterMessage: messages.length >= 2 ? messages[messages.length - 2].content : "",
      userText: lastMessage.content,
      credited,
      prevAwkwardness: engineMeta.awkwardness ?? 0,
    });
    evaluation.deltas = {
      trust: evaluation.deltas.trust + flow.extraDeltas.trust,
      patience: evaluation.deltas.patience + flow.extraDeltas.patience,
      interest: evaluation.deltas.interest + flow.extraDeltas.interest,
    };
    evaluation.awkwardness = flow.awkwardness;

    // 1c. OB COURSE EFFECTS — first impressions in interviews (L5 s24), style fit (L9 s7)
    const ob = obAdjustments({
      category: scenario.category,
      turnNumber: engineMeta.turnNumber + 1,
      characterId: character.id,
      characterName: character.name,
      userText: lastMessage.content,
      behaviours: evaluation.behaviours,
      judgeDeltas: judgeDeltas,
    });
    evaluation.deltas = {
      trust: evaluation.deltas.trust + ob.extraDeltas.trust,
      patience: evaluation.deltas.patience + ob.extraDeltas.patience,
      interest: evaluation.deltas.interest + ob.extraDeltas.interest,
    };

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
      ruleTrace: [...flow.trace, ...ob.trace, ...engineResult.ruleTrace],
      backfired: engineResult.backfired,
      repairedTrust: engineResult.repairedTrust,
      triggeredFracture: engineResult.triggeredFracture,
      judgeFallbackUsed: evaluation.fallbackUsed,
      behaviours: evaluation.behaviours,
      betterReply: evaluation.betterReply,
      fractureType: engineResult.fractureType,
      negotiation: engineResult.negotiation,
      ...(timing && flow.silence
        ? { timing: { ...timing, silenceLevel: flow.silence.level, silentMs: flow.silence.silentMs } }
        : {}),
      ...(delivery ? { delivery } : {}),
      ...(flow.deliveryNotes.length ? { deliveryNotes: flow.deliveryNotes } : {}),
      awkwardness: flow.awkwardness,
    };

    const nextStateToken = signState({
      scenarioId,
      characterId,
      state: engineResult.newState,
      meta: engineResult.nextMeta,
      history: [...messages, { role: "assistant", content: characterReply }],
    });

    return NextResponse.json({
      stateToken: nextStateToken,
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

    if (err instanceof ProviderUnavailableError) {
      return NextResponse.json(
        { error: `${err.message} Your message is still saved; try again in a moment.`, code: "PROVIDER_UNAVAILABLE" },
        { status: 503 }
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
