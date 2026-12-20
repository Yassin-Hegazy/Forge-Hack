import { NextResponse } from "next/server";
import { getCharacterProfile } from "@/data/scenarios";
import { stepEngine } from "@/lib/engine/gameTheory";
import { stepWithNegotiation } from "@/lib/engine/negotiation";
import { generateCharacterReply } from "@/lib/llm/character";
import { ProviderConfigError, ProviderUnavailableError, RateLimitError } from "@/lib/llm/client";
import { checkRateLimit, clientKey } from "@/lib/rateLimit";
import { evaluateUserTurn } from "@/lib/llm/judge";
import { obAdjustments } from "@/lib/ob/adjust";
import { BEHAVIOURS, type BehaviourId, type Checklist, type JudgeEvaluation, type TurnRecord } from "@/lib/types";
import { assessTurnFlow, silenceCost } from "@/lib/engine/conversationFlow";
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

  const { scenarioId, characterId, messages, currentState, engineMeta, stateToken, timing, delivery, event, voiceEdited } =
    parsed.data;

  const lastMessage = messages[messages.length - 1];
  // A silence event follows the character's message; a normal turn ends with yours.
  if (event ? lastMessage.role !== "assistant" : lastMessage.role !== "user") {
    return NextResponse.json(
      {
        error: event ? "A silence event must follow the character's message." : "Latest message must be from the user.",
        code: "BAD_REQUEST",
      },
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
      history: event ? messages : messages.slice(0, -1),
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

  // At most two silence events in a row (the opening counts as the first
  // character message), so an idle tab can't loop forever.
  if (event) {
    let trailing = 0;
    for (let i = messages.length - 1; i >= 0 && messages[i].role === "assistant"; i--) trailing++;
    if (trailing >= 3) {
      return NextResponse.json(
        { error: "They're waiting for you to say something.", code: "SILENCE_CAP" },
        { status: 409 }
      );
    }
  }

  /**
   * The user said nothing for a long time, so the character reacts on their
   * own. No judge call: the silence itself is the event. It costs mood (per
   * the situation's silence profile), uses up a turn, and the character answers
   * the silence in character.
   */
  async function silenceTurn() {
    const ev = event!;
    const secs = Math.round(ev.silentMs / 1000);
    const cost = silenceCost("long", scenario.category);
    const evaluation: JudgeEvaluation = {
      reason: `You said nothing for ${secs}s, so ${character.name.split(" ")[0]} reacted on their own.`,
      tip: "Even a short holding line ('Good question, give me a second') beats silence.",
      move: "ANSWER",
      deltas: cost,
      fallbackUsed: false,
      behaviours: [],
      trustBasis: "competence",
      severeBreach: false,
      awkwardness: Math.min(100, Math.round(0.5 * (engineMeta.awkwardness ?? 0) + 35)),
    };
    const engineResult = character.negotiation
      ? stepWithNegotiation(currentState, engineMeta, evaluation, character.gameTheory, character.outcomeLabels, character.negotiation)
      : stepEngine(currentState, engineMeta, evaluation, character.gameTheory, character.outcomeLabels);
    const { reply: characterReply, provider } = await generateCharacterReply({
      character,
      messages,
      engineResult,
      silenceSeconds: secs,
    });
    const outcomeLabel = engineResult.outcomeLabel ?? labelFor(engineResult.outcome);
    const turnRecord: TurnRecord = {
      kind: "silence",
      turnNumber: engineResult.nextMeta.turnNumber,
      userMessage: "",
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
      ruleTrace: [
        `Silence event (${secs}s with no reply): ${cost.patience} patience, ${cost.interest} interest; they reacted on their own`,
        ...engineResult.ruleTrace,
      ],
      backfired: engineResult.backfired,
      repairedTrust: engineResult.repairedTrust,
      triggeredFracture: engineResult.triggeredFracture,
      judgeFallbackUsed: false,
      behaviours: [],
      fractureType: engineResult.fractureType,
      negotiation: engineResult.negotiation,
      timing: { thinkMs: ev.silentMs, mode: ev.mode, silenceLevel: "long", silentMs: ev.silentMs },
      awkwardness: evaluation.awkwardness,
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
      provider,
      characterReply,
      turnRecord,
      nextState: engineResult.newState,
      nextMeta: engineResult.nextMeta,
      outcome: engineResult.outcome,
      outcomeLabel,
    });
  }

  function labelFor(outcome: string): string | undefined {
    return outcome === "STRONG_WIN"
      ? character.outcomeLabels.strongWin
      : outcome === "WIN"
        ? character.outcomeLabels.win
        : outcome === "PARTIAL"
          ? character.outcomeLabels.partial
          : outcome === "LOSS"
            ? character.outcomeLabels.loss
            : undefined;
  }

  try {
    if (event) return await silenceTurn();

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
      category: scenario.category,
      voiceEdited,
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
