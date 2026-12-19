import type {
  CharacterAction,
  EngineMeta,
  EngineStepResult,
  GameTheoryConfig,
  JudgeEvaluation,
  MoodAxis,
  MoodDeltas,
  MoodState,
  OutcomeStatus,
  Stance,
  StrategicMove,
  TrustBasis,
} from "../types";

const AXES: readonly MoodAxis[] = ["trust", "patience", "interest"];

const RISKY_MOVES: ReadonlySet<StrategicMove> = new Set([
  "VAGUE",
  "PRESSURE",
  "DEFENSIVE",
  "DISMISSIVE",
]);

const MAX_RAW_DELTA = 20;
const RECENT_MOVES_LIMIT = 5;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Willingness index: a weighted geometric mean (Cobb-Douglas form)
 *   W(s) = T^wT * P^wP * I^wI   (weights normalized to sum to 1.0)
 *
 * Partly compensatory: unlike a plain weighted average, it penalizes lopsided
 * states (e.g. high interest with collapsed trust). Paired with hard floors it
 * forms a "screen, then compensate" rule. It measures willingness to continue,
 * not which deal terms the character prefers.
 */
export function computePayoff(state: MoodState, weights: MoodState): number {
  const totalWeight = weights.trust + weights.patience + weights.interest;
  const wT = totalWeight > 0 ? weights.trust / totalWeight : 1 / 3;
  const wP = totalWeight > 0 ? weights.patience / totalWeight : 1 / 3;
  const wI = totalWeight > 0 ? weights.interest / totalWeight : 1 / 3;

  // Floor at 1 inside Math.pow to keep utility well-defined and monotonic on [0, 100]
  const t = clamp(state.trust, 1, 100);
  const p = clamp(state.patience, 1, 100);
  const i = clamp(state.interest, 1, 100);

  const utility = Math.pow(t, wT) * Math.pow(p, wP) * Math.pow(i, wI);
  return round1(clamp(utility, 0, 100));
}

/**
 * Builds the Turn-0 engine snapshot (before the user sends their first message).
 */
export function createInitialEngineState(config: GameTheoryConfig): {
  state: MoodState;
  payoff: number;
  surplus: number;
  stance: Stance;
  meta: EngineMeta;
} {
  const state: MoodState = {
    trust: Math.round(clamp(config.initialState.trust, 0, 100)),
    patience: Math.round(clamp(config.initialState.patience, 0, 100)),
    interest: Math.round(clamp(config.initialState.interest, 0, 100)),
  };

  const payoff = computePayoff(state, config.weights);
  const surplus = round1(payoff - config.reservationValue);

  let initialStance: Stance = "GUARDED";
  if (state.patience <= 32) {
    initialStance = "LOSING_PATIENCE";
  } else if (payoff >= config.winThreshold - 8) {
    initialStance = "ENGAGED";
  } else if (surplus >= 6) {
    initialStance = "WARMING_UP";
  }

  return {
    state,
    payoff,
    surplus,
    stance: initialStance,
    meta: {
      turnNumber: 0,
      trustFractureTurns: 0,
      recentMoves: [],
      previousStance: initialStance,
      reciprocityEarned: false,
    },
  };
}

/** Counts how many consecutive trailing turns used the exact same move. */
function countConsecutiveMove(
  recentMoves: StrategicMove[],
  move: StrategicMove
): number {
  let streak = 0;
  for (let i = recentMoves.length - 1; i >= 0; i--) {
    if (recentMoves[i] === move) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

/** Diminishing returns above 65 so high scores require genuine breakthroughs. */
function saturationFactor(currentValue: number): number {
  if (currentValue <= 65) return 1;
  return 1 - 0.55 * ((currentValue - 65) / 35);
}

/**
 * Translates deterministic engine outputs into a compact behavioral instruction
 * injected into the Character LLM prompt. Never leaks raw game formulas.
 */
/**
 * Whether the character asks a question back this turn. Real people don't hand
 * you the next topic every time: only genuine interest, or a probe / check,
 * earns a question. Otherwise keeping the conversation going is the user's job.
 */
export function shouldAskBack(
  action: CharacterAction,
  state: MoodState,
  outcome: OutcomeStatus,
  leadsConversation = false
): boolean {
  if (outcome !== "ONGOING") return false;
  if (action === "PROBE" || action === "DEESCALATE_TEST") return true;
  // Someone who runs the conversation (interviewer, recruiter, negotiator)
  // doesn't go quiet when unconvinced: they ask for what they need.
  if (leadsConversation) return true;
  if (action === "WARN_CLOCK" || action === "HOLD_FIRM") return false;
  if (action === "LEAN_IN") return state.interest >= 55;
  if (action === "SMALL_CONCESSION") return state.interest >= 65;
  return false;
}

/** Reply length follows mood: neutral people answer briefly. */
function lengthRule(state: MoodState, outcome: OutcomeStatus): string {
  if (outcome !== "ONGOING") return "Length: 2 to 3 sentences.";
  if (state.patience < 35 || state.interest < 45) {
    return "Length: one short sentence, sometimes just a few words (\"Yeah, true.\" is fine).";
  }
  if (state.interest < 65) return "Length: 1 to 2 sentences.";
  return "Length: 2 to 3 sentences.";
}

export function buildCharacterDirective(
  stance: Stance,
  action: CharacterAction,
  state: MoodState,
  outcome: OutcomeStatus,
  outcomeLabel?: string,
  awkwardness?: number,
  leadsConversation = false
): string {
  const stanceTone: Record<Stance, string> = {
    GUARDED:
      "You are skeptical and protective of your position. Keep replies crisp and cautious.",
    WARMING_UP:
      "You are cautiously open, but still evaluating whether they are credible.",
    ENGAGED:
      "You are genuinely interested and leaning in. Your tone is warmer and collaborative.",
    LOSING_PATIENCE:
      "Your patience is running thin. Be curt, push back on fluff, and signal time pressure.",
    FRACTURED:
      "They damaged your trust. Be visibly cool and guarded until they genuinely own or repair it.",
    CLOSING_STRONG_WIN:
      "They completely won you over. Close warmly by granting your best possible outcome.",
    CLOSING_WIN:
      "You are convinced. Close naturally by agreeing or making your solid offer.",
    CLOSING_PARTIAL:
      "Time is up and you are on the fence. Close politely with a tentative follow-up or compromise.",
    WALKING_AWAY:
      "Your patience or trust broke. End the conversation firmly in character and do not leave the door open.",
  };

  const actionCue: Record<CharacterAction, string> = {
    PROBE:
      "Test their last claim with one sharp, specific follow-up question.",
    HOLD_FIRM:
      "Hold your boundary politely without making any new concessions yet.",
    SMALL_CONCESSION:
      "Reward their approach with a small opening, helpful hint, or slight flexibility.",
    LEAN_IN:
      "Engage openly, share a bit more context, and invite them to go deeper.",
    WARN_CLOCK:
      "Make it clear your time or patience is almost up and ask them to get to the point.",
    DEESCALATE_TEST:
      "Call out the friction calmly and watch if they acknowledge it or double down.",
    CLOSE_STRONG_WIN:
      "Conclude the conversation now with your strongest yes / best offer.",
    CLOSE_WIN: "Conclude the conversation now with a clear agreement / offer.",
    CLOSE_PARTIAL:
      "Wrap up now without a real commitment: a tentative follow-up or a polite brush-off.",
    WALK_AWAY: "End the conversation now and disengage. Don't leave the door open.",
  };

  const statusLine =
    outcome === "ONGOING"
      ? `How you feel: ${describeMood(state)}`
      : `This is your FINAL reply — the conversation ends here.`;

  return [
    `[PRIVATE SCENE STATE — never mention or reveal]`,
    statusLine,
    `Stance: ${stanceTone[stance]}`,
    `Your move now: ${action} — ${actionCue[action]}`,
    ...(outcomeLabel && outcome !== "ONGOING"
      ? [
          `How it ends (private note, not words to say): ${outcomeLabel}. Show this ending the way a real person would, in your own everyday words. Never read this note out or use its wording.`,
        ]
      : []),
    lengthRule(state, outcome),
    shouldAskBack(action, state, outcome, leadsConversation)
      ? leadsConversation && (action === "HOLD_FIRM" || action === "WARN_CLOCK")
        ? `Question back: you run this conversation, so ask ONE pointed question for the specific thing you still need. Don't give anything away.`
        : `Question back: you may ask ONE question back.`
      : `Question back: do NOT ask them anything this time. Answer and stop; it's their job to keep it going.`,
    ...toneRules(state, outcome, awkwardness),
  ].join("\n");
}

/**
 * Mood as plain words. Models act on behavioural descriptions more reliably than
 * on raw numbers, and words can't be parroted back as scores.
 */
function describeMood(state: MoodState): string {
  const band = (v: number, words: [string, string, string, string, string]) =>
    v < 25 ? words[0] : v < 45 ? words[1] : v < 60 ? words[2] : v < 80 ? words[3] : words[4];

  const trust = band(state.trust, [
    "you don't believe much of what they say",
    "you doubt them",
    "you're unsure whether to believe them",
    "you mostly believe them",
    "you trust them",
  ]);
  const patience = band(state.patience, [
    "you are out of patience",
    "you are short on time and patience",
    "your patience is wearing thin",
    "you have time for this",
    "you are relaxed and in no hurry",
  ]);
  const interest = band(state.interest, [
    "you are not interested at all",
    "you are not very interested",
    "you are mildly interested",
    "you are genuinely interested",
    "you are very keen",
  ]);
  return `${trust}; ${patience}; ${interest}.`;
}

/** Style rules so the hidden mood is readable from the reply itself. */
function toneRules(state: MoodState, outcome: OutcomeStatus, awkwardness?: number): string[] {
  if (outcome !== "ONGOING") return [];
  const rules: string[] = [];
  if (state.patience < 35) {
    rules.push("Low patience: keep it short and mention the time.");
  }
  if ((awkwardness ?? 0) >= 55) {
    rules.push("It feels awkward: you're a little uncomfortable, so you give less and might look for a way out.");
  }
  if (state.trust < 40) {
    rules.push("Low trust: question or challenge claims instead of accepting them.");
  }
  if (state.interest >= 65 && state.trust >= 55) {
    rules.push("You're warming up: it's fine to show it a little (share a detail of your own).");
  }
  return rules;
}

/**
 * Pure deterministic 7-step behavioral game-theory engine.
 *
 * Pipeline:
 *   1. Clamp Judge raw deltas & apply character tactic modifiers
 *   2. Context rules (PRESSURE switch, premature concession, anti-spam, deed-based repair, reciprocity)
 *   3. Cross-axis coupling (credibility gate, low-patience friction, trust asymmetry, betrayal penalty, saturation)
 *   4. Time budget (per-turn patience cost)
 *   5. Clamp state [0, 100] & compute willingness index + margin over the walk-away threshold
 *   6. Deterministic outcome state machine (hard floors -> walk-away threshold -> STRONG_WIN/WIN -> maxTurns)
 *   7. Stance (with hysteresis) + deterministic tactical counter-move + Character directive
 *
 * All coefficients are design parameters to be playtested, not empirical constants.
 */
export function stepEngine(
  currentState: MoodState,
  meta: EngineMeta,
  judgeEval: JudgeEvaluation,
  config: GameTheoryConfig,
  outcomeLabels?: {
    strongWin: string;
    win: string;
    partial: string;
    loss: string;
  }
): EngineStepResult {
  const ruleTrace: string[] = [];
  const move = judgeEval.move;
  const nextTurn = meta.turnNumber + 1;

  // Snapshot payoff before this turn
  const payoffBefore = computePayoff(currentState, config.weights);

  // -------------------------------------------------------------------------
  // Step 1: Clamp raw Judge deltas & apply Character Tactic Modifiers
  // -------------------------------------------------------------------------
  const rawDeltas: MoodDeltas = {
    trust: clamp(Math.round(judgeEval.deltas.trust), -MAX_RAW_DELTA, MAX_RAW_DELTA),
    patience: clamp(
      Math.round(judgeEval.deltas.patience),
      -MAX_RAW_DELTA,
      MAX_RAW_DELTA
    ),
    interest: clamp(
      Math.round(judgeEval.deltas.interest),
      -MAX_RAW_DELTA,
      MAX_RAW_DELTA
    ),
  };

  const working: MoodDeltas = { ...rawDeltas };
  const tacticMod = config.tacticModifiers?.[move] ?? 1.0;

  if (tacticMod !== 1.0) {
    const isRisky = RISKY_MOVES.has(move);
    let applied = false;
    for (const axis of AXES) {
      if (isRisky && working[axis] < 0) {
        working[axis] *= tacticMod;
        applied = true;
      } else if (!isRisky && working[axis] > 0) {
        working[axis] *= tacticMod;
        applied = true;
      }
    }
    if (applied) {
      ruleTrace.push(
        `Character sensitivity to ${move}: ×${tacticMod.toFixed(2)}`
      );
    }
  }

  // -------------------------------------------------------------------------
  // Step 2: Context Rules, Anti-Spam & Reciprocity
  // -------------------------------------------------------------------------
  let backfired = false;
  let repairedTrust = false;
  let reciprocityEarned = meta.reciprocityEarned;
  let nextFractureTurns = meta.trustFractureTurns;

  // Trust typing. The judge's code-derived basis is used when present; scripted
  // evaluations (simulations) fall back to inferring it from the move.
  const basis: TrustBasis =
    judgeEval.trustBasis ??
    (move === "DISMISSIVE" || move === "DEFENSIVE" || move === "PRESSURE" ? "integrity" : "competence");
  const fractureType: TrustBasis | null =
    meta.fractureType ?? (meta.trustFractureTurns > 0 ? "competence" : null);
  let nextFractureType: TrustBasis | null = fractureType;
  let fractureLost = meta.fractureLost ?? 0;
  let cleanStreak = meta.cleanStreak ?? 0;
  let trustCeiling: number | null = meta.trustCeiling ?? null;

  // 2A. PRESSURE context switch (backfires without trust; closes cleanly with high trust + interest)
  if (move === "PRESSURE") {
    if (currentState.trust < 50) {
      working.trust -= 6;
      working.patience -= 8;
      backfired = true;
      ruleTrace.push(
        `PRESSURE backfired (trust ${currentState.trust} < 50): -6 trust, -8 patience`
      );
    } else if (currentState.trust >= 65 && currentState.interest >= 65) {
      // Pressure can move a deal along once rapport exists, but it still costs
      // some trust: negative pressure extracts concessions while lowering trust
      // (Sharma et al. 2020 meta-analysis).
      if (working.interest >= 0) {
        working.interest += 4;
      }
      working.patience += 2;
      working.trust -= 2;
      ruleTrace.push(
        `Decisive PRESSURE close (high trust & interest): +4 interest, +2 patience, but -2 trust`
      );
    } else {
      working.patience -= 2;
      ruleTrace.push(
        `Moderate PRESSURE friction (trust ${currentState.trust}): -2 patience`
      );
    }
  }

  // 2B. Premature concession on Turn 1 signals low leverage before framing.
  // Negotiation only: in a hard conversation, owning your part early is good.
  if (config.earlyConcessionPenalty && move === "CONCESSION" && nextTurn === 1) {
    working.interest -= 2;
    ruleTrace.push(`Early CONCESSION on Turn 1: -2 interest (premature leverage loss)`);
  }

  // 2C. Repetition staleness (anti-spam for constructive/assertive moves)
  if (!RISKY_MOVES.has(move)) {
    const streak = countConsecutiveMove(meta.recentMoves, move);
    if (streak >= 1) {
      const staleFactor = streak === 1 ? 0.75 : 0.5;
      let applied = false;
      for (const axis of AXES) {
        if (working[axis] > 0) {
          working[axis] *= staleFactor;
          applied = true;
        }
      }
      if (applied) {
        ruleTrace.push(
          `Repeated ${move} (${streak + 1}x in a row): positive gains ×${staleFactor.toFixed(2)}`
        );
      }
    }
  }

  // 2D. Typed trust fractures (Kim et al. 2004; Schweitzer et al. 2006; Lewicki et al. 2016).
  //  - Competence lapse: repaired by a deed (owning it + a fix, or proof), which
  //    restores up to half of what was lost. Kind words alone don't repair it.
  //  - Integrity breach: trust rebuilds at half speed until 3 clean turns in a
  //    row, and stays capped below its old level for the rest of the session
  //    (trust damaged by deception never fully recovered). Turn counts and the
  //    restore share are design parameters.
  if (fractureType === "competence" && nextFractureTurns > 0) {
    const isRepairMove =
      (move === "CONCESSION" || move === "EVIDENCE") && rawDeltas.trust >= 0;

    if (isRepairMove) {
      const restore = Math.max(3, Math.min(8, Math.round(0.5 * fractureLost)));
      working.trust += restore;
      nextFractureTurns = 0;
      nextFractureType = null;
      fractureLost = 0;
      repairedTrust = true;
      reciprocityEarned = true;
      ruleTrace.push(
        `Competence lapse repaired by a concrete step (${move}): +${restore} trust (half of what was lost)`
      );
    } else {
      if (working.trust > 0) {
        working.trust *= 0.5;
        ruleTrace.push(
          move === "EMPATHY"
            ? `Fracture still open: kind words alone don't repair it — positive trust gain ×0.50`
            : `Active competence fracture (${nextFractureTurns} turn(s) left): positive trust gain ×0.50`
        );
      }
      nextFractureTurns = Math.max(0, nextFractureTurns - 1);
      if (nextFractureTurns === 0) nextFractureType = null;
    }
  } else if (fractureType === "integrity") {
    const cleanTurn = !RISKY_MOVES.has(move) && rawDeltas.trust > 0;
    cleanStreak = cleanTurn ? cleanStreak + 1 : 0;
    if (working.trust > 0) {
      working.trust *= 0.5;
    }
    if (cleanStreak >= 3) {
      nextFractureTurns = 0;
      nextFractureType = null;
      fractureLost = 0;
      repairedTrust = true;
      ruleTrace.push(
        `Integrity repaired by 3 consistent turns in a row; trust stays capped at ${trustCeiling ?? "its ceiling"} for this session`
      );
    } else {
      nextFractureTurns = 3 - cleanStreak;
      ruleTrace.push(
        cleanTurn
          ? `Integrity breach: trust rebuilds at half speed (clean turn ${cleanStreak}/3)`
          : `Integrity breach: clean-turn streak reset (0/3); trust gains ×0.50`
      );
    }
  } else if (
    meta.previousStance === "GUARDED" &&
    (move === "EMPATHY" || move === "CONCESSION") &&
    working.trust > 0
  ) {
    working.trust += 2;
    working.patience += 2;
    reciprocityEarned = true;
    ruleTrace.push(
      `Reciprocity boost (${move} while they were guarded): +2 trust, +2 patience`
    );
  }

  // -------------------------------------------------------------------------
  // Step 3: Cross-axis coupling (design parameters, tuned by playtesting)
  // -------------------------------------------------------------------------

  // 3A. Credibility gate: interest can't rise much while trust is low
  // (warmth/credibility is judged first, then competence — Fiske 2018).
  if (working.interest > 0) {
    const credibility = 0.4 + 0.6 * (currentState.trust / 100);
    working.interest *= credibility;
    if (credibility < 0.85) {
      ruleTrace.push(
        `Credibility gate (trust ${currentState.trust}): interest gain ×${credibility.toFixed(2)}`
      );
    }
  }

  // 3B. Friction Amplifier: low patience magnifies negative hits on trust/interest
  if (currentState.patience < 35) {
    let amplified = false;
    if (working.trust < 0) {
      working.trust *= 1.25;
      amplified = true;
    }
    if (working.interest < 0) {
      working.interest *= 1.25;
      amplified = true;
    }
    if (amplified) {
      ruleTrace.push(
        `Low-patience friction amplifier (patience ${currentState.patience} < 35): negative impact ×1.25`
      );
    }
  }

  // 3C. Trust asymmetry by type. Bad outweighs good in general (Baumeister et al.
  // 2001), but the direction flips by type: integrity breaches weigh heavily,
  // while competence is judged mostly on positive information (Kim et al. 2004).
  // Multipliers are design parameters, not prospect theory's λ.
  if (working.trust < 0) {
    if (basis === "integrity") {
      const mult = Math.max(1, config.lossAversionMultiplier) + 0.6;
      working.trust *= mult;
      ruleTrace.push(`Integrity breach weighs heavily: trust loss ×${mult.toFixed(2)}`);
      if (currentState.trust >= 65) {
        working.trust *= 1.2;
        ruleTrace.push(`Betrayal penalty (breaking trust ≥ 65): extra ×1.20`);
      }
      // Doubling down while an integrity breach is still open.
      const doublingDown =
        move === "DISMISSIVE" || move === "DEFENSIVE" || judgeEval.severeBreach === true;
      if (fractureType === "integrity" && doublingDown && working.trust > -15) {
        working.trust = -15;
        ruleTrace.push(`Doubled down on an open integrity breach: at least -15 trust`);
      }
    } else {
      working.trust *= 0.8;
      ruleTrace.push(`Competence miss weighs less: trust loss ×0.80`);
    }
  } else if (working.trust > 0 && (move === "EVIDENCE" || move === "ANCHOR")) {
    working.trust *= 1.2;
    ruleTrace.push(`Good competence information counts extra: trust gain ×1.20`);
  }

  // 3D. Saturation / diminishing returns above 65
  for (const axis of AXES) {
    if (working[axis] > 0 && currentState[axis] > 65) {
      const sat = saturationFactor(currentState[axis]);
      working[axis] *= sat;
      if (sat <= 0.8) {
        ruleTrace.push(
          `Diminishing returns on ${axis} (${currentState[axis]}): gain ×${sat.toFixed(2)}`
        );
      }
    }
  }

  // 3E. Did this turn open (or upgrade) a fracture?
  let triggeredFracture = false;
  let openedType: TrustBasis | undefined;
  const severe = judgeEval.severeBreach === true;
  if (working.trust <= -10 || severe) {
    openedType = severe ? "integrity" : basis;
    // An integrity breach always overrides an open competence fracture.
    if (openedType === "integrity" || nextFractureType !== "integrity") {
      triggeredFracture = true;
      nextFractureType = openedType;
      fractureLost = Math.round(-Math.min(0, working.trust));
      if (openedType === "integrity") {
        cleanStreak = 0;
        nextFractureTurns = 3;
        // Never fully recovers: capped 10 below its level before the breach, but
        // never below just above the trust a win requires, so a comeback stays
        // possible while their best outcome (strong win) is effectively gone.
        const winFloorTrust = config.winFloors.trust ?? 60;
        const cap = Math.max(currentState.trust - 10, winFloorTrust + 3);
        trustCeiling = trustCeiling === null ? cap : Math.min(trustCeiling, cap);
        ruleTrace.push(
          `Integrity fracture: trust gains halved until 3 clean turns; trust capped at ${trustCeiling} for the rest of the session`
        );
      } else {
        nextFractureTurns = 2;
        ruleTrace.push(
          `Competence fracture: trust gains halved for 2 turns unless you own it and fix it`
        );
      }
    }
  }

  // -------------------------------------------------------------------------
  // Step 4: Time budget (per-turn patience cost; a game abstraction, D-grade)
  // -------------------------------------------------------------------------
  const baseDecay = Math.max(0, config.patienceDecayPerTurn);
  const lowSignalStall =
    !judgeEval.fallbackUsed &&
    (move === "VAGUE" ||
      (Math.abs(rawDeltas.trust) + Math.abs(rawDeltas.interest) < 4 &&
        rawDeltas.patience <= 0));

  let timeCost = baseDecay;
  if (lowSignalStall && baseDecay > 0) {
    timeCost = baseDecay * 2;
    ruleTrace.push(`Time budget (stalling/vague costs double): -${timeCost} patience`);
  } else if (working.interest >= 7 && baseDecay > 0) {
    timeCost = 0;
    ruleTrace.push(`High engagement momentum: turn time cost waived`);
  } else if (currentState.trust >= 75 && baseDecay > 1) {
    timeCost = Math.max(1, Math.floor(baseDecay / 2));
    ruleTrace.push(`High-trust buffer: reduced time cost (-${timeCost} patience)`);
  } else if (baseDecay > 0) {
    ruleTrace.push(`Time budget: -${timeCost} patience`);
  }

  working.patience -= timeCost;

  // -------------------------------------------------------------------------
  // Step 5: Apply Deltas, Clamp [0, 100], Compute Willingness Index & Margin
  // -------------------------------------------------------------------------
  let nextTrust = Math.round(clamp(currentState.trust + working.trust, 0, 100));
  if (trustCeiling !== null && working.trust > 0 && nextTrust > trustCeiling) {
    nextTrust = Math.max(currentState.trust, trustCeiling);
    ruleTrace.push(`Trust capped at ${trustCeiling} after the integrity breach`);
  }
  const newState: MoodState = {
    trust: nextTrust,
    patience: Math.round(clamp(currentState.patience + working.patience, 0, 100)),
    interest: Math.round(clamp(currentState.interest + working.interest, 0, 100)),
  };

  const effectiveDeltas: MoodDeltas = {
    trust: newState.trust - currentState.trust,
    patience: newState.patience - currentState.patience,
    interest: newState.interest - currentState.interest,
  };

  const payoffAfter = computePayoff(newState, config.weights);
  const payoffDelta = round1(payoffAfter - payoffBefore);
  const surplus = round1(payoffAfter - config.reservationValue);

  // -------------------------------------------------------------------------
  // Step 6: Deterministic Outcome Resolution
  // -------------------------------------------------------------------------
  let breachedFloorAxis: MoodAxis | null = null;
  for (const axis of AXES) {
    const floor = config.hardFloors[axis];
    if (floor !== undefined && newState[axis] <= floor) {
      breachedFloorAxis = axis;
      break;
    }
  }

  const winFloorsMet = AXES.every((axis) => {
    const minReq = config.winFloors[axis];
    return minReq === undefined || newState[axis] >= minReq;
  });

  let outcome: OutcomeStatus = "ONGOING";

  if (breachedFloorAxis !== null) {
    outcome = "LOSS";
    ruleTrace.push(
      `Hard floor breached (${breachedFloorAxis} = ${newState[breachedFloorAxis]} ≤ ${config.hardFloors[breachedFloorAxis]}): walk-away triggered`
    );
  } else if (nextTurn > config.graceTurnsBeforeBatnaExit && surplus < 0) {
    outcome = "LOSS";
    ruleTrace.push(
      `Willingness (${payoffAfter}) dropped below their walk-away threshold (${config.reservationValue}): walk-away triggered`
    );
  } else if (
    nextTurn >= config.minTurnsBeforeWin &&
    winFloorsMet &&
    payoffAfter >= config.strongWinThreshold
  ) {
    outcome = "STRONG_WIN";
    ruleTrace.push(
      `Willingness (${payoffAfter}) cleared strong-win threshold (${config.strongWinThreshold}) with all axis floors met`
    );
  } else if (
    nextTurn >= config.minTurnsBeforeWin &&
    winFloorsMet &&
    payoffAfter >= config.winThreshold &&
    (meta.previousStance === "ENGAGED" || nextTurn >= config.maxTurns - 1)
  ) {
    outcome = "WIN";
    ruleTrace.push(
      `Willingness (${payoffAfter}) sealed win threshold (${config.winThreshold}) after building ENGAGED momentum`
    );
  } else if (nextTurn >= config.maxTurns) {
    if (surplus >= 0) {
      outcome = "PARTIAL";
      ruleTrace.push(
        `Max turns (${config.maxTurns}) reached above the walk-away threshold (+${surplus}): partial outcome`
      );
    } else {
      outcome = "LOSS";
      ruleTrace.push(
        `Max turns (${config.maxTurns}) reached below the walk-away threshold (${config.reservationValue}): loss`
      );
    }
  } else if (
    nextTurn >= config.minTurnsBeforeWin &&
    winFloorsMet &&
    payoffAfter >= config.winThreshold &&
    meta.previousStance !== "ENGAGED"
  ) {
    ruleTrace.push(
      `Entered closing zone (willingness ${payoffAfter} ≥ ${config.winThreshold}): shifted to ENGAGED for closing turn`
    );
  } else if (
    nextTurn >= config.minTurnsBeforeWin &&
    payoffAfter >= config.winThreshold &&
    !winFloorsMet
  ) {
    const missing = AXES.filter(
      (axis) =>
        config.winFloors[axis] !== undefined &&
        newState[axis] < (config.winFloors[axis] as number)
    );
    ruleTrace.push(
      `Willingness hit win threshold, but win floor blocked on: ${missing.join(", ")}`
    );
  }

  // -------------------------------------------------------------------------
  // Step 7: Stance (with Hysteresis) + Tactical Character Counter-Move
  // -------------------------------------------------------------------------
  let stance: Stance;
  let characterAction: CharacterAction;

  if (outcome === "STRONG_WIN") {
    stance = "CLOSING_STRONG_WIN";
    characterAction = "CLOSE_STRONG_WIN";
  } else if (outcome === "WIN") {
    stance = "CLOSING_WIN";
    characterAction = "CLOSE_WIN";
  } else if (outcome === "PARTIAL") {
    stance = "CLOSING_PARTIAL";
    characterAction = "CLOSE_PARTIAL";
  } else if (outcome === "LOSS") {
    stance = "WALKING_AWAY";
    characterAction = "WALK_AWAY";
  } else if (nextFractureTurns > 0) {
    stance = "FRACTURED";
    characterAction = "DEESCALATE_TEST";
  } else if (newState.patience <= 32) {
    stance = "LOSING_PATIENCE";
    characterAction = "WARN_CLOCK";
  } else {
    // Hysteresis: harder to climb back out of GUARDED / FRACTURED than to stay WARMING_UP
    const wasCool =
      meta.previousStance === "GUARDED" || meta.previousStance === "FRACTURED";
    const warmUpSurplusThreshold = wasCool ? 12 : 6;

    if (payoffAfter >= config.winThreshold - 8 && newState.trust >= 55) {
      stance = "ENGAGED";
    } else if (surplus >= warmUpSurplusThreshold) {
      stance = "WARMING_UP";
    } else {
      stance = "GUARDED";
    }

    // Deterministic counter-move selection based on stance & user's tactic
    if (stance === "ENGAGED") {
      const strongPositiveMove =
        (move === "EVIDENCE" || move === "EMPATHY" || move === "CONCESSION") &&
        effectiveDeltas.trust + effectiveDeltas.interest >= 8;
      characterAction = strongPositiveMove ? "SMALL_CONCESSION" : "LEAN_IN";
    } else if (stance === "WARMING_UP") {
      if (
        (move === "ANCHOR" || move === "PUSHBACK") &&
        newState.trust < 60
      ) {
        characterAction = "PROBE";
      } else if (repairedTrust || (reciprocityEarned && effectiveDeltas.trust >= 6)) {
        characterAction = "SMALL_CONCESSION";
        reciprocityEarned = false;
      } else if (move === "CURIOSITY" || move === "EVIDENCE") {
        characterAction = "LEAN_IN";
      } else {
        characterAction = "HOLD_FIRM";
      }
    } else {
      // GUARDED
      characterAction =
        move === "EVIDENCE" || move === "ANCHOR" ? "PROBE" : "HOLD_FIRM";
    }
  }

  const outcomeLabel =
    outcome === "STRONG_WIN"
      ? outcomeLabels?.strongWin
      : outcome === "WIN"
        ? outcomeLabels?.win
        : outcome === "PARTIAL"
          ? outcomeLabels?.partial
          : outcome === "LOSS"
            ? outcomeLabels?.loss
            : undefined;

  const directive = buildCharacterDirective(
    stance,
    characterAction,
    newState,
    outcome,
    outcomeLabel,
    judgeEval.awkwardness ?? meta.awkwardness,
    config.leadsConversation
  );

  const nextRecentMoves = [...meta.recentMoves, move].slice(-RECENT_MOVES_LIMIT);

  const nextMeta: EngineMeta = {
    turnNumber: nextTurn,
    trustFractureTurns: nextFractureTurns,
    recentMoves: nextRecentMoves,
    previousStance: stance,
    reciprocityEarned,
    fractureType: nextFractureTurns > 0 ? nextFractureType : null,
    fractureLost,
    cleanStreak,
    trustCeiling,
    awkwardness: judgeEval.awkwardness ?? meta.awkwardness ?? 0,
    ...(meta.nego ? { nego: meta.nego } : {}),
  };

  return {
    previousState: currentState,
    newState,
    rawDeltas,
    effectiveDeltas,
    payoffBefore,
    payoffAfter,
    payoffDelta,
    surplus,
    outcome,
    stance,
    characterAction,
    directive,
    nextMeta,
    ruleTrace,
    backfired,
    repairedTrust,
    triggeredFracture,
    fractureType: openedType && triggeredFracture ? openedType : undefined,
    outcomeLabel,
    askBack: shouldAskBack(characterAction, newState, outcome, config.leadsConversation),
  };
}
