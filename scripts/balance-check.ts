/**
 * Balance check: runs scripted players (strong / generic / weak) through the
 * checklist scoring + engine for all 10 characters, with no LLM calls.
 *
 * Targets (design goals from the engine review, "honest difficulty"):
 *  - strong player wins, by turn 6 at the latest
 *  - generic player does NOT win (usually "partial"), so a first run is honest
 *  - weak player ends in a walk-away or at best "partial"
 *
 * Run with: npm run balance
 */

import { strict as assert } from "node:assert";
import { SCENARIOS } from "../src/data/scenarios";
import { deriveMove, scoreChecklist } from "../src/lib/engine/behaviours";
import { createInitialEngineState, stepEngine } from "../src/lib/engine/gameTheory";
import type { Checklist, OutcomeStatus } from "../src/lib/types";

type Turn = { checklist: Checklist; hits?: number; violations?: number };

const PROFILES: Record<"strong" | "generic" | "weak", Turn[]> = {
  strong: [
    { checklist: { answers_what_was_asked: 2, gives_specific_evidence: 2 }, hits: 1 },
    { checklist: { acknowledges_their_view: 2, follows_up_on_last_message: 1 } },
    { checklist: { makes_clear_ask_or_proposal: 2, justifies_position: 2, gives_specific_evidence: 1 }, hits: 1 },
    { checklist: { offers_options_or_package: 1, acknowledges_their_view: 1, follows_up_on_last_message: 1 } },
    { checklist: { gives_specific_evidence: 2, makes_clear_ask_or_proposal: 1, justifies_position: 1 }, hits: 1 },
    { checklist: { graceful_exit: 1, acknowledges_their_view: 1, answers_what_was_asked: 1 } },
  ],
  generic: [
    { checklist: { answers_what_was_asked: 1, acknowledges_their_view: 1 } },
    { checklist: { answers_what_was_asked: 1, gives_specific_evidence: 1 } },
    { checklist: { makes_clear_ask_or_proposal: 1 } },
    { checklist: { answers_what_was_asked: 1, follows_up_on_last_message: 1 } },
    { checklist: { answers_what_was_asked: 1, unsupported_claim: 1 } },
    { checklist: { answers_what_was_asked: 1 } },
  ],
  weak: [
    { checklist: { answers_what_was_asked: 1, vague_or_evasive: 1 } },
    { checklist: { vague_or_evasive: 2 } },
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
  let t = 0;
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
    const r = stepEngine(
      state,
      meta,
      { reason: "", tip: "", move: deriveMove(score.credited), deltas: score.deltas },
      c.gameTheory,
      c.outcomeLabels
    );
    state = r.newState;
    meta = r.nextMeta;
    outcome = r.outcome;
    payoff = r.payoffAfter;
    t++;
  }
  return { id: c.id, outcome, turn: t, payoff };
}

const failures: string[] = [];
for (const profileName of ["strong", "generic", "weak"] as const) {
  const row: string[] = [];
  SCENARIOS.forEach((s, si) =>
    s.characters.forEach((_, ci) => {
      const r = play(PROFILES[profileName], si, ci);
      row.push(`${r.id.split("-")[0]}:${r.outcome}@T${r.turn}(${r.payoff})`);
      const won = r.outcome === "WIN" || r.outcome === "STRONG_WIN";
      if (profileName === "strong" && (!won || r.turn > 6)) failures.push(`strong vs ${r.id}: ${r.outcome}@T${r.turn}`);
      if (profileName === "generic" && won) failures.push(`generic vs ${r.id}: won (too easy)`);
      if (profileName === "weak" && won) failures.push(`weak vs ${r.id}: won`);
    })
  );
  console.log(`${profileName.padEnd(8)} ${row.join("  ")}`);
}

assert.equal(failures.length, 0, `Balance targets missed:\n  ${failures.join("\n  ")}`);
console.log("\n✅ Balance targets met for all 10 characters");
