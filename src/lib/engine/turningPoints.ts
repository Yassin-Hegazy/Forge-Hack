import { saidText } from "../turnText";
import type {
  GameTheoryConfig,
  MoodAxis,
  SessionSummary,
  StrategicMove,
  TurningPoint,
  TurningPointKind,
  TurnRecord,
} from "../types";

const AXES: readonly MoodAxis[] = ["trust", "patience", "interest"];

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function toTurningPoint(
  turn: TurnRecord,
  kind: TurningPointKind,
  badge: string
): TurningPoint {
  return {
    turnNumber: turn.turnNumber,
    kind,
    badge,
    userMessage: saidText(turn),
    characterReply: turn.characterReply,
    move: turn.move,
    payoffDelta: turn.payoffDelta,
    effectiveDeltas: turn.effectiveDeltas ?? {
      trust: 0,
      patience: 0,
      interest: 0,
    },
    judgeReason: turn.judgeReason ?? "",
    coachingTip: turn.coachingTip ?? "",
    ruleTrace: turn.ruleTrace,
    betterReply: turn.betterReply,
  };
}

/**
 * Pure deterministic Replay analyzer (zero extra LLM calls).
 * Extracts key turning points and generates a concise coaching summary
 * from the completed TurnRecord[] history.
 */
export function analyzeSession(
  turns: TurnRecord[],
  // Only the walk-away line is needed, so the client never has to hold the full config.
  config: Pick<GameTheoryConfig, "reservationValue">
): SessionSummary {
  const initialTurn = turns[0];
  const userTurns = turns.filter((t) => t.turnNumber > 0);
  const lastTurn = turns[turns.length - 1];

  const initialPayoff = initialTurn?.payoffAfter ?? 0;
  const finalPayoff = lastTurn?.payoffAfter ?? initialPayoff;
  const netPayoffChange = round1(finalPayoff - initialPayoff);

  let peakPayoff = initialPayoff;
  let lowestPayoff = initialPayoff;
  for (const t of turns) {
    if (t.payoffAfter > peakPayoff) peakPayoff = t.payoffAfter;
    if (t.payoffAfter < lowestPayoff) lowestPayoff = t.payoffAfter;
  }

  const finalState = lastTurn?.stateAfter ?? { trust: 0, patience: 0, interest: 0 };
  let strongestAxis: MoodAxis = "trust";
  let weakestAxis: MoodAxis = "trust";
  for (const axis of AXES) {
    if (finalState[axis] > finalState[strongestAxis]) strongestAxis = axis;
    if (finalState[axis] < finalState[weakestAxis]) weakestAxis = axis;
  }

  // Move frequency & tactical counts
  const moveCounts = new Map<StrategicMove, number>();
  let fractureCount = 0;
  let backfireCount = 0;

  for (const t of userTurns) {
    if (t.move) {
      moveCounts.set(t.move, (moveCounts.get(t.move) ?? 0) + 1);
    }
    if (t.triggeredFracture) fractureCount++;
    if (t.backfired) backfireCount++;
  }

  let mostUsedMove: StrategicMove | null = null;
  let highestMoveCount = 0;
  for (const [move, count] of moveCounts.entries()) {
    if (count > highestMoveCount) {
      highestMoveCount = count;
      mostUsedMove = move;
    }
  }

  // Extract up to 4 high-signal turning points (deduplicated by turnNumber)
  const selected = new Map<number, TurningPoint>();

  // 1. Biggest Breakthrough (highest positive payoff swing >= +3)
  let bestTurn: TurnRecord | null = null;
  for (const t of userTurns) {
    if (t.payoffDelta >= 3 && (!bestTurn || t.payoffDelta > bestTurn.payoffDelta)) {
      bestTurn = t;
    }
  }
  if (bestTurn) {
    // If the biggest gain was the turn that repaired a fracture, that's the story.
    selected.set(
      bestTurn.turnNumber,
      bestTurn.repairedTrust
        ? toTurningPoint(bestTurn, "RECOVERY", "Where You Won Their Trust Back")
        : toTurningPoint(bestTurn, "BREAKTHROUGH", "Where You Won Them Over")
    );
  }

  // 2. Biggest Misstep (most negative payoff swing <= -3, or first backfire)
  let worstTurn: TurnRecord | null = null;
  for (const t of userTurns) {
    if (
      t.payoffDelta <= -3 &&
      (!worstTurn || t.payoffDelta < worstTurn.payoffDelta)
    ) {
      worstTurn = t;
    }
  }
  if (worstTurn) {
    const label = worstTurn.triggeredFracture
      ? "Trust Fracture"
      : worstTurn.backfired
        ? "Tactic Backfired"
        : "Where You Lost Them";
    const kind: TurningPointKind = worstTurn.triggeredFracture
      ? "FRACTURE"
      : "MISSTEP";
    selected.set(worstTurn.turnNumber, toTurningPoint(worstTurn, kind, label));
  }

  // 3. Recovery moment (if user successfully repaired a trust fracture)
  const recoveryTurn = userTurns.find(
    (t) => t.repairedTrust && !selected.has(t.turnNumber)
  );
  if (recoveryTurn) {
    selected.set(
      recoveryTurn.turnNumber,
      toTurningPoint(recoveryTurn, "RECOVERY", "Trust Repaired")
    );
  }

  // 4. Decisive closing turn (if session ended in a terminal outcome and isn't already captured)
  const outcome = lastTurn?.outcome ?? "ONGOING";
  if (
    lastTurn &&
    lastTurn.turnNumber > 0 &&
    outcome !== "ONGOING" &&
    !selected.has(lastTurn.turnNumber)
  ) {
    const closingLabel =
      outcome === "STRONG_WIN"
        ? "Best-Tier Close"
        : outcome === "WIN"
          ? "Sealed the Outcome"
          : outcome === "PARTIAL"
            ? "Time Ran Out (Partial)"
            : "Walk-Away Triggered";
    selected.set(
      lastTurn.turnNumber,
      toTurningPoint(lastTurn, "DECISIVE", closingLabel)
    );
  }

  const turningPoints = Array.from(selected.values()).sort(
    (a, b) => a.turnNumber - b.turnNumber
  );

  // Build deterministic 1-sentence headline takeaway
  const headlineInsight = buildHeadlineInsight({
    outcome,
    bestTurn,
    worstTurn,
    recoveryTurn,
    weakestAxis,
    finalPayoff,
    reservationValue: config.reservationValue,
  });

  return {
    totalTurns: userTurns.length,
    outcome,
    initialPayoff,
    finalPayoff,
    netPayoffChange,
    peakPayoff,
    lowestPayoff,
    strongestAxis,
    weakestAxis,
    mostUsedMove,
    fractureCount,
    backfireCount,
    headlineInsight,
    turningPoints,
  };
}

function buildHeadlineInsight(params: {
  outcome: TurnRecord["outcome"];
  bestTurn: TurnRecord | null;
  worstTurn: TurnRecord | null;
  recoveryTurn: TurnRecord | undefined;
  weakestAxis: MoodAxis;
  finalPayoff: number;
  reservationValue: number;
}): string {
  const {
    outcome,
    bestTurn,
    worstTurn,
    recoveryTurn,
    weakestAxis,
    finalPayoff,
    reservationValue,
  } = params;

  if (outcome === "STRONG_WIN" || outcome === "WIN") {
    if (recoveryTurn && worstTurn) {
      return `Strong comeback: you recovered from a Turn ${worstTurn.turnNumber} dip by repairing trust on Turn ${recoveryTurn.turnNumber} and closing above their target threshold.`;
    }
    if (bestTurn) {
      return `Your Turn ${bestTurn.turnNumber} move (${bestTurn.move ?? "breakthrough"}) drove the biggest surge (+${bestTurn.payoffDelta} willingness) and carried you across the win threshold.`;
    }
    return `Consistent, balanced pacing pushed their payoff to ${finalPayoff} and won them over.`;
  }

  if (outcome === "LOSS") {
    if (worstTurn?.backfired) {
      return `A premature ${worstTurn.move} tactic on Turn ${worstTurn.turnNumber} backfired (${worstTurn.payoffDelta} willingness) and pushed the conversation past their walk-away line.`;
    }
    if (worstTurn) {
      return `Turn ${worstTurn.turnNumber} was the breaking point (${worstTurn.payoffDelta} willingness); ${weakestAxis} dropped too low to recover above their walk-away line (${reservationValue}).`;
    }
    return `${capitalize(weakestAxis)} slipped below their walk-away floor before you could build enough momentum.`;
  }

  if (outcome === "PARTIAL") {
    return `You stayed above their walk-away line (${finalPayoff} vs. ${reservationValue}), but ${weakestAxis} held you back from closing cleanly before time ran out.`;
  }

  return `Session ended early at ${finalPayoff} willingness; watch ${weakestAxis} as your main lever next run.`;
}

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}
