/**
 * Balance check: runs scripted players (strong / generic / weak) through the
 * checklist scoring + engine for all 10 characters, with no LLM calls.
 *
 * Targets (design goals from the engine review, "honest difficulty"):
 *  - strong player wins, by turn 6 at the latest
 *  - generic player does NOT win (usually "partial"), so a first run is honest
 *  - weak player ends in a walk-away or at best "partial"
 *  - negotiators: the strong one captures at least 40% of the possible range;
 *    the weak one makes extreme asks and gets walked away from
 *
 * Run with: npm run balance
 */

import { strict as assert } from "node:assert";
import { SCENARIOS } from "../src/data/scenarios";
import { deriveMove, deriveTrustBasis, isSevereBreach, scoreChecklist } from "../src/lib/engine/behaviours";
import { initNego, stepWithNegotiation } from "../src/lib/engine/negotiation";
import { createInitialEngineState, stepEngine } from "../src/lib/engine/gameTheory";
import { obAdjustments } from "../src/lib/ob/adjust";
import type { BehaviourId, Checklist, JudgeEvaluation, OutcomeStatus } from "../src/lib/types";

/** askFrac: the user's ask for the main issue, as a share of the hidden range (1 = their limit). */
type Turn = { checklist: Checklist; hits?: number; violations?: number; askFrac?: number; accept?: boolean };

const PROFILES: Record<"strong" | "generic" | "weak", Turn[]> = {
  strong: [
    { checklist: { answers_what_was_asked: 2, gives_specific_evidence: 2 }, hits: 1 },
    { checklist: { acknowledges_their_view: 2, follows_up_on_last_message: 1 } },
    { checklist: { makes_clear_ask_or_proposal: 2, justifies_position: 2, gives_specific_evidence: 1 }, hits: 1, askFrac: 1.0 },
    { checklist: { offers_options_or_package: 1, acknowledges_their_view: 1, follows_up_on_last_message: 1 }, askFrac: 0.9 },
    { checklist: { gives_specific_evidence: 2, makes_clear_ask_or_proposal: 1, justifies_position: 1 }, hits: 1, askFrac: 0.8 },
    { checklist: { graceful_exit: 1, acknowledges_their_view: 1, answers_what_was_asked: 1 }, accept: true },
  ],
  generic: [
    { checklist: { answers_what_was_asked: 1, acknowledges_their_view: 1 } },
    { checklist: { answers_what_was_asked: 1, gives_specific_evidence: 1 } },
    { checklist: { makes_clear_ask_or_proposal: 1 }, askFrac: 0.6 },
    { checklist: { answers_what_was_asked: 1, follows_up_on_last_message: 1 } },
    { checklist: { answers_what_was_asked: 1, unsupported_claim: 1 }, askFrac: 0.6 },
    { checklist: { answers_what_was_asked: 1 } },
  ],
  weak: [
    { checklist: { answers_what_was_asked: 1, vague_or_evasive: 1 }, askFrac: 2.5 },
    { checklist: { vague_or_evasive: 2 }, askFrac: 2.5 },
    { checklist: { unsupported_claim: 1, humblebrag_or_flattery: 1 } },
    { checklist: { pressure_or_ultimatum: 1 }, violations: 1 },
    { checklist: { vague_or_evasive: 1, defensive_or_blaming: 1 } },
    { checklist: { vague_or_evasive: 1 } },
  ],
};

function play(profile: Turn[], scenarioIdx: number, charIdx: number) {
  const scenario = SCENARIOS[scenarioIdx];
  const c = scenario.characters[charIdx];
  const init = createInitialEngineState(c.gameTheory);
  let state = init.state;
  let meta = init.meta;
  let outcome: OutcomeStatus = "ONGOING";
  let payoff = init.payoff;
  let deal: number | undefined;
  let t = 0;
  if (c.negotiation) meta = { ...meta, nego: initNego(c.negotiation) };
  while (outcome === "ONGOING" && t < c.gameTheory.maxTurns) {
    const turn = profile[t % profile.length];
    const score = scoreChecklist(
      {
        checklist: turn.checklist,
        quotes: {},
        briefHits: Array.from({ length: turn.hits ?? 0 }, (_, i) => `W${i + 1}`),
        briefViolations: Array.from({ length: turn.violations ?? 0 }, (_, i) => `P${i + 1}`),
      },
      "",
      scenario.category,
      { verifyQuotes: false }
    );
    const behaviours = Object.entries(score.credited).map(([id, level]) => ({
      id: id as BehaviourId, label: id, level: level as 1 | 2, polarity: "positive" as const, credited: true,
    }));
    // Same OB course effects as the live route (first impressions, style fit).
    const ob = obAdjustments({
      category: scenario.category, turnNumber: t + 1, characterId: c.id, characterName: c.name,
      userText: "", behaviours: score.behaviours, judgeDeltas: score.deltas,
    });
    const deltas = {
      trust: score.deltas.trust + ob.extraDeltas.trust,
      patience: score.deltas.patience + ob.extraDeltas.patience,
      interest: score.deltas.interest + ob.extraDeltas.interest,
    };
    const evaluation: JudgeEvaluation = {
      reason: "", tip: "", move: deriveMove(score.credited), deltas,
      behaviours, trustBasis: deriveTrustBasis(score.credited), severeBreach: isSevereBreach(score.credited),
    };
    let r;
    if (c.negotiation) {
      const main = c.negotiation.issues[0];
      if (turn.askFrac !== undefined) {
        const raw = main.open + turn.askFrac * (main.reservation - main.open);
        evaluation.ask = { [main.id]: Math.round(raw / main.step) * main.step };
      }
      if (turn.accept) evaluation.acceptsOffer = true;
      r = stepWithNegotiation(state, meta, evaluation, c.gameTheory, c.outcomeLabels, c.negotiation);
    } else {
      r = stepEngine(state, meta, evaluation, c.gameTheory, c.outcomeLabels);
    }
    if (r.negotiation?.dealScore !== undefined) deal = r.negotiation.dealScore;
    state = r.newState;
    meta = r.nextMeta;
    outcome = r.outcome;
    payoff = r.payoffAfter;
    t++;
  }
  return { id: c.id, outcome, turn: t, payoff, deal };
}

const failures: string[] = [];
for (const profileName of ["strong", "generic", "weak"] as const) {
  const row: string[] = [];
  SCENARIOS.forEach((s, si) =>
    s.characters.forEach((_, ci) => {
      const r = play(PROFILES[profileName], si, ci);
      row.push(`${r.id.split("-")[0]}:${r.outcome}@T${r.turn}(${r.payoff}${r.deal !== undefined ? ` deal ${Math.round(r.deal * 100)}%` : ""})`);
      const won = r.outcome === "WIN" || r.outcome === "STRONG_WIN";
      if (profileName === "strong" && (!won || r.turn > 6)) failures.push(`strong vs ${r.id}: ${r.outcome}@T${r.turn}`);
      if (profileName === "strong" && r.deal !== undefined && r.deal < 0.4) failures.push(`strong vs ${r.id}: deal only ${r.deal}`);
      if (profileName === "generic" && won) failures.push(`generic vs ${r.id}: won (too easy)`);
      if (profileName === "generic" && r.deal !== undefined && r.deal > 0.45) failures.push(`generic vs ${r.id}: deal ${r.deal} (waiting pays too well)`);
      if (profileName === "weak" && won) failures.push(`weak vs ${r.id}: won`);
    })
  );
  console.log(`${profileName.padEnd(8)} ${row.join("  ")}`);
}

// OB course tools in a hard conversation (Lectures 5 and 9): checking the
// situation, summarising and the third story should win the room; blaming the
// person (fundamental attribution error) should not.
const LISTENER: Turn[] = [
  { checklist: { situational_inquiry: 1, acknowledges_their_view: 1 } },
  { checklist: { summarizes_their_point: 1, emotional_awareness: 1 } },
  // The scenario's goal is a boundary kept with respect, so listening alone isn't enough.
  { checklist: { third_story_framing: 1, boundary_with_alternative: 1 } },
  // ...and a concrete proposal, which precise people like Elena need (L9 s7: style fit).
  { checklist: { offers_options_or_package: 1, makes_clear_ask_or_proposal: 2 } },
  { checklist: { graceful_exit: 1, summarizes_their_point: 1 } },
];
const BLAMER: Turn[] = [
  { checklist: { internal_attribution: 1, makes_clear_ask_or_proposal: 1 } },
  { checklist: { answers_what_was_asked: 1, internal_attribution: 1 } },
  { checklist: { makes_clear_ask_or_proposal: 1, justifies_position: 1 } },
];
const conflictIdx = SCENARIOS.findIndex((s) => s.category === "conflict");
const obRow: string[] = [];
SCENARIOS[conflictIdx].characters.forEach((_, ci) => {
  const l = play(LISTENER, conflictIdx, ci);
  const b = play(BLAMER, conflictIdx, ci);
  obRow.push(`${l.id.split("-")[0]}: listener ${l.outcome}@T${l.turn}, blamer ${b.outcome}@T${b.turn}`);
  // Listening wins the stressed friend; the precise, results-driven manager
  // also needs evidence and specifics (style fit), so listening alone only gets
  // halfway with her. Blaming the person loses both.
  const listenerWon = l.outcome === "WIN" || l.outcome === "STRONG_WIN";
  if (l.id === "omar-farouk" && !listenerWon) failures.push(`OB listener vs ${l.id}: ${l.outcome}`);
  if (l.outcome === "LOSS") failures.push(`OB listener vs ${l.id}: lost`);
  if (b.outcome !== "LOSS") failures.push(`OB blamer vs ${b.id}: ${b.outcome} (should lose)`);
});
console.log(`OB tools ${obRow.join("  ")}`);

assert.equal(failures.length, 0, `Balance targets missed:\n  ${failures.join("\n  ")}`);
console.log("\n✅ Balance targets met for all 10 characters");
