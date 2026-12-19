import type {
  CharacterAction,
  EngineMeta,
  EngineStepResult,
  GameTheoryConfig,
  JudgeEvaluation,
  MoodState,
  NegoIssue,
  NegoIssueId,
  NegoState,
  NegotiationAsk,
  NegotiationConfig,
  NegotiationTurnInfo,
  OutcomeLabels,
  OutcomeStatus,
  Stance,
} from "../types";
import { buildCharacterDirective, shouldAskBack, stepEngine } from "./gameTheory";

/**
 * NEGOTIATION OFFER MODEL
 *
 * Code owns every number; the character LLM only says the figures it is given.
 * LLM negotiators settle at the opponent's limit, invent alternatives and leak
 * reservation prices (Shah et al., preprint), so none of that is left to them.
 *
 * Grounding (direction from research; coefficients are design parameters):
 *  - Time-dependent "Conceder" concession curve (Faratin, Sierra & Jennings 1998):
 *    big early steps that shrink, which also signals the limit is near (Tey et al. 2021).
 *  - Ambitious first offers raise the deal (meta-analysis g = 1.14) but extreme ones
 *    cause impasses and anger (Petrowsky et al. 2025): a justified ambitious ask widens
 *    the reachable range; an extreme ask (> 1.2× the range) is an offense.
 *  - Packages / several options create value and a cooperative climate (Leonardelli et al. 2019).
 *  - Accept rule AC_next: accept when the user's ask is no worse for us than the counter
 *    we were about to make.
 *  - Two end scores: deal value and relationship. How people felt about a job
 *    negotiation predicted satisfaction a year later; the money didn't (Curhan et al. 2009).
 */

const MAX_PERSUASION_BOOSTS = 3;
const MAX_PACKAGE_BOOSTS = 2;
const EXTREME_ASK = 1.2;

export function initNego(cfg: NegotiationConfig): NegoState {
  const offer: NegoState["offer"] = {};
  for (const issue of cfg.issues) offer[issue.id] = issue.open;
  return {
    offer,
    reach: cfg.baseReach,
    lastAsk: {},
    asked: false,
    boostsUsed: 0,
    packageBoostsUsed: 0,
    offenseStreak: 0,
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const roundTo = (v: number, step: number) => Math.round(Math.round(v / step) * step * 100) / 100;
const floorTo = (v: number, step: number) =>
  Math.round(Math.floor(v / step + 1e-9) * step * 100) / 100;

/** Share of the hidden range (0..1) that a set of terms concedes, weighted by issue. */
export function concededShare(cfg: NegotiationConfig, terms: NegoState["offer"]): number {
  let total = 0;
  for (const issue of cfg.issues) {
    const x = terms[issue.id] ?? issue.open;
    const span = issue.reservation - issue.open;
    total += issue.weight * (span > 0 ? clamp((x - issue.open) / span, 0, 1) : 0);
  }
  return Math.round(total * 100) / 100;
}

function formatIssue(issue: NegoIssue, v: number): string | null {
  if (issue.unit === "flag") return v >= 1 ? issue.label : null;
  if (issue.unit === "percent") return `${Number(v.toFixed(2))}% ${issue.label}`;
  return `$${Math.round(v).toLocaleString("en-US")} ${issue.label}`;
}

/** "$101,500 base + $2,000 signing bonus". Secondary issues only when above their opening. */
export function formatTerms(cfg: NegotiationConfig, terms: NegoState["offer"]): string {
  const parts: string[] = [];
  cfg.issues.forEach((issue, i) => {
    const v = terms[issue.id] ?? issue.open;
    if (i > 0 && v <= issue.open) return;
    const s = formatIssue(issue, v);
    if (s) parts.push(s);
  });
  return parts.join(" + ");
}

function credited(evaluation: JudgeEvaluation, id: string): boolean {
  return !!evaluation.behaviours?.some((b) => b.id === id && b.credited);
}

/** A verified reason this turn. Scripted evaluations (no checklist) fall back to the move. */
function hasRationale(evaluation: JudgeEvaluation): boolean {
  if (evaluation.behaviours) {
    return credited(evaluation, "justifies_position") || credited(evaluation, "gives_specific_evidence");
  }
  return evaluation.move === "EVIDENCE" || evaluation.move === "ANCHOR";
}

function offersPackage(evaluation: JudgeEvaluation): boolean {
  if (evaluation.behaviours) return credited(evaluation, "offers_options_or_package");
  return evaluation.move === "CONCESSION";
}

function closingStance(outcome: OutcomeStatus): { stance: Stance; action: CharacterAction } {
  switch (outcome) {
    case "STRONG_WIN":
      return { stance: "CLOSING_STRONG_WIN", action: "CLOSE_STRONG_WIN" };
    case "WIN":
      return { stance: "CLOSING_WIN", action: "CLOSE_WIN" };
    case "PARTIAL":
      return { stance: "CLOSING_PARTIAL", action: "CLOSE_PARTIAL" };
    default:
      return { stance: "WALKING_AWAY", action: "WALK_AWAY" };
  }
}

/** Deal tier from how much of the possible range the user captured. */
function tierFor(dealScore: number): OutcomeStatus {
  if (dealScore >= 0.75) return "STRONG_WIN";
  if (dealScore >= 0.3) return "WIN";
  return "PARTIAL";
}

/**
 * One negotiation turn: persuasion gate -> mood engine -> concession curve ->
 * accept / close / walk / counter. Wraps stepEngine; everything else in the
 * engine (trust typing, fractures, time budget...) still applies.
 */
export function stepWithNegotiation(
  currentState: MoodState,
  meta: EngineMeta,
  evaluation: JudgeEvaluation,
  config: GameTheoryConfig,
  labels: OutcomeLabels,
  cfg: NegotiationConfig
): EngineStepResult {
  const prev = meta.nego ?? initNego(cfg);
  const nego: NegoState = {
    ...prev,
    offer: { ...prev.offer },
    lastAsk: { ...prev.lastAsk },
  };
  const trace: string[] = [];
  const primary = cfg.issues[0];
  const ask: NegotiationAsk | undefined = evaluation.ask;
  const rationale = hasRationale(evaluation);
  const extra = { trust: 0, patience: 0, interest: 0 };

  // ---- 1. Persuasion gate: how much of the hidden range is reachable -------
  const askedPrimary = ask?.[primary.id];
  const userMoved =
    askedPrimary !== undefined && askedPrimary !== prev.lastAsk[primary.id];

  if (askedPrimary !== undefined) {
    const span = primary.reservation - primary.open;
    const current = nego.offer[primary.id] ?? primary.open;
    const a = span > 0 ? (askedPrimary - current) / span : 0;

    if (a > EXTREME_ASK) {
      nego.offenseStreak += 1;
      nego.reach -= 0.05;
      extra.trust -= 4;
      extra.patience -= 6;
      trace.push(
        `Extreme ask (${a.toFixed(2)}× the range above their offer): offense, -4 trust, -6 patience${nego.offenseStreak >= 2 ? " — second in a row" : ""}`
      );
    } else {
      nego.offenseStreak = 0;
      // Only the first ask, or a turn with a fresh verified reason, widens the range.
      if (a > 0 && (!prev.asked || rationale) && nego.boostsUsed < MAX_PERSUASION_BOOSTS) {
        // Each later boost is worth half the one before, so repeating the same
        // evidence can't keep widening the range.
        const gain = (0.15 * Math.min(a, 1) * (rationale ? 1 : 0.5)) / Math.pow(2, nego.boostsUsed);
        nego.reach += gain;
        nego.boostsUsed += 1;
        trace.push(
          `${rationale ? "Justified" : "Bare"} ask widened what they'll consider: reach +${gain.toFixed(2)}`
        );
      }
    }
    nego.asked = true;
  } else {
    nego.offenseStreak = 0;
  }

  if (offersPackage(evaluation) && nego.packageBoostsUsed < MAX_PACKAGE_BOOSTS) {
    nego.reach += 0.08;
    nego.packageBoostsUsed += 1;
    trace.push(`Package / trade-off created room: reach +0.08`);
  }

  // ---- 2. Mood engine (trust typing, fractures, time budget, outcome) -------
  const moodEval: JudgeEvaluation = {
    ...evaluation,
    deltas: {
      trust: evaluation.deltas.trust + extra.trust,
      patience: evaluation.deltas.patience + extra.patience,
      interest: evaluation.deltas.interest + extra.interest,
    },
  };
  const r = stepEngine(currentState, meta, moodEval, config, labels);
  const s = r.newState;

  // The relationship opens or closes the range a little each turn. Only a
  // genuinely good relationship widens it; lukewarm doesn't.
  const drift = clamp(0.002 * (s.trust - 55 + (s.interest - 55)), -0.05, 0.04);
  nego.reach = clamp(nego.reach + drift, 0.5 * cfg.baseReach, 1);
  if (Math.abs(drift) >= 0.02) {
    trace.push(`Relationship ${drift > 0 ? "widened" : "narrowed"} the range: reach ${drift > 0 ? "+" : ""}${drift.toFixed(2)}`);
  }

  // ---- 3. Concession curve -------------------------------------------------
  const t = r.nextMeta.turnNumber;
  const tStar = Math.max(1, config.maxTurns - 2);
  const alpha = Math.pow(Math.min(t, tStar) / tStar, 1 / cfg.beta);
  const ceiling: NegoState["offer"] = {};
  const counter: NegoState["offer"] = {};

  for (const issue of cfg.issues) {
    const o = issue.open;
    const cap = floorTo(o + nego.reach * (issue.reservation - o), issue.step);
    ceiling[issue.id] = cap;
    const current = nego.offer[issue.id] ?? o;
    const target = o + alpha * (cap - o);
    let step = Math.max(0, target - current);
    if (!userMoved && !rationale) step *= 0.5; // no new movement or reason: smaller step
    let next = Math.min(roundTo(current + step, issue.step), cap);
    const asked = ask?.[issue.id] ?? nego.lastAsk[issue.id];
    if (asked !== undefined) next = Math.min(next, asked); // never offer more than they asked
    counter[issue.id] = Math.max(current, next); // offers never retract
  }

  // The user's full position: what they asked, and the current offer elsewhere.
  const askFull: NegoState["offer"] = { ...counter };
  for (const issue of cfg.issues) {
    const v = ask?.[issue.id] ?? nego.lastAsk[issue.id];
    if (v !== undefined) askFull[issue.id] = v;
  }
  if (ask) nego.lastAsk = { ...nego.lastAsk, ...ask };

  // ---- 4. Decide -----------------------------------------------------------
  let outcome = r.outcome;
  let decision: NegotiationTurnInfo["decision"] = "COUNTER";
  let terms: NegoState["offer"] = counter;
  let label: string | undefined;

  const askWithinReach = cfg.issues.every(
    (i) => (askFull[i.id] ?? i.open) <= (ceiling[i.id] ?? i.open)
  );
  const askNoWorseThanCounter = concededShare(cfg, askFull) <= concededShare(cfg, counter);

  const convinced = r.outcome === "WIN" || r.outcome === "STRONG_WIN";
  const userHasAsked = nego.lastAsk[primary.id] !== undefined;

  const acceptsLastOffer =
    evaluation.acceptsOffer === true &&
    (askedPrimary === undefined || askedPrimary <= (prev.offer[primary.id] ?? primary.open));

  if (r.outcome === "LOSS" || nego.offenseStreak >= 2) {
    decision = "WALK";
    outcome = "LOSS";
    label = labels.loss;
    terms = nego.offer;
    trace.push(nego.offenseStreak >= 2 ? `Two extreme asks in a row: they walk away` : `Mood broke down: the offer is withdrawn`);
  } else if (acceptsLastOffer) {
    decision = "ACCEPT";
    terms = { ...prev.offer };
    outcome = tierFor(concededShare(cfg, terms));
    label = `Deal: ${formatTerms(cfg, terms)}`;
    trace.push(`You accepted their last offer`);
  } else if (ask && askWithinReach && askNoWorseThanCounter) {
    decision = "ACCEPT";
    terms = askFull;
    const score = concededShare(cfg, terms);
    outcome = tierFor(score);
    label = `Deal: ${formatTerms(cfg, terms)}`;
    trace.push(`Your ask was no worse for them than their next counter: accepted (AC_next)`);
  } else if (convinced && userHasAsked && askWithinReach) {
    // They agree to YOUR number: that's mutual agreement. Completely won over,
    // they also add their best on any issue you didn't ask about.
    decision = "CLOSE";
    terms = {};
    cfg.issues.forEach((issue) => {
      const cap = ceiling[issue.id] ?? issue.open;
      const base = counter[issue.id] ?? issue.open;
      const asked = ask?.[issue.id] ?? nego.lastAsk[issue.id];
      const want = asked !== undefined ? asked : r.outcome === "STRONG_WIN" ? cap : base;
      terms[issue.id] = Math.max(base, Math.min(want, cap));
    });
    outcome = tierFor(concededShare(cfg, terms));
    label = `Deal: ${formatTerms(cfg, terms)}`;
    trace.push(`They're convinced and your number is within what they'll consider: they agree to it`);
  } else if (convinced) {
    // Convinced, but there's nothing to agree to yet (you never named a number,
    // or yours is beyond what they'll consider). Being convinced to make an offer
    // is not an agreement: they put their best offer on the table.
    terms = {};
    cfg.issues.forEach((issue, i) => {
      const cap = ceiling[issue.id] ?? issue.open;
      const best = i === 0 || r.outcome === "STRONG_WIN" ? cap : counter[issue.id] ?? issue.open;
      terms[issue.id] = Math.max(counter[issue.id] ?? issue.open, best);
    });
    Object.assign(counter, terms);
    if (t >= config.maxTurns) {
      decision = "FINAL_OFFER";
      outcome = "PARTIAL";
      label = `Final offer on the table: ${formatTerms(cfg, terms)}`;
      trace.push(`Time ran out before you agreed on terms: their best offer stays on the table`);
    } else {
      outcome = "ONGOING";
      trace.push(
        userHasAsked
          ? `They're convinced, but your ask is beyond what they'll consider: they put their best offer on the table`
          : `They're convinced, but you haven't named a number: they put their best offer on the table`
      );
    }
  } else if (r.outcome === "PARTIAL") {
    decision = "FINAL_OFFER";
    outcome = "PARTIAL";
    label = `Final offer on the table: ${formatTerms(cfg, counter)}`;
    trace.push(`Time is up: their final counter stays on the table`);
  }

  const dealScore =
    decision === "WALK" ? 0 : decision === "COUNTER" ? undefined : concededShare(cfg, terms);
  if (dealScore !== undefined && decision !== "WALK") {
    label = dealScore < 0.3 && decision !== "FINAL_OFFER" ? `${label} (you left room on the table)` : label;
  }

  nego.offer = decision === "WALK" ? nego.offer : terms;
  if (decision === "ACCEPT" || decision === "CLOSE") nego.deal = terms;

  // ---- 5. Directive with the only numbers the character may say -------------
  let stance = r.stance;
  let action = r.characterAction;
  if (outcome === "ONGOING" && r.outcome !== "ONGOING") {
    stance = "ENGAGED";
    action = "SMALL_CONCESSION";
  } else if (outcome !== r.outcome || decision === "ACCEPT" || decision === "CLOSE") {
    ({ stance, action } = closingStance(outcome));
  }

  const offerText = formatTerms(cfg, decision === "COUNTER" ? counter : terms);
  const moved = cfg.issues.some((i) => (counter[i.id] ?? 0) > (prev.offer[i.id] ?? 0));
  const numbersLine =
    decision === "COUNTER"
      ? moved
        ? `Numbers you may say: your new offer is ${offerText}. Present it as a modest step, not a final answer.`
        : `Numbers you may say: your offer stays at ${offerText}. Hold it; you may explain why you can't move yet.`
      : decision === "WALK"
        ? `Do not make or mention any new offer.`
        : `Numbers you may say: ${offerText}.`;

  const directive = [
    buildCharacterDirective(stance, action, s, outcome, label, evaluation.awkwardness ?? meta.awkwardness, config.leadsConversation),
    numbersLine,
    `Never mention any other amount, a range, a budget, or a limit. Don't repeat the other person's figures back; call it "your number".`,
  ].join("\n");

  return {
    ...r,
    outcome,
    stance,
    characterAction: action,
    directive,
    askBack: shouldAskBack(action, s, outcome, config.leadsConversation),
    outcomeLabel: label ?? r.outcomeLabel,
    ruleTrace: [...r.ruleTrace, ...trace],
    nextMeta: { ...r.nextMeta, previousStance: stance, nego },
    negotiation: {
      offer: decision === "COUNTER" ? counter : terms,
      ...(ask ? { ask } : {}),
      decision,
      ...(dealScore !== undefined ? { dealScore } : {}),
      termsText: offerText,
    },
  };
}

/** Allowed issue ids, for request validation. */
export const NEGO_ISSUE_IDS: NegoIssueId[] = ["base", "signing", "equity", "review"];
