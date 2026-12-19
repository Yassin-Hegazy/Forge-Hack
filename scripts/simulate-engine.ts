/**
 * Local offline simulator & invariant test suite for ActAKT's Game-Theory Engine.
 * Run with: npm run sim (zero API keys required).
 */

import { strict as assert } from "node:assert";
import { getAllScenarios } from "../src/data/scenarios";
import { negotiationScenario } from "../src/data/scenarios/negotiation";
import {
  computePayoff,
  createInitialEngineState,
  stepEngine,
} from "../src/lib/engine/gameTheory";
import { analyzeSession } from "../src/lib/engine/turningPoints";
import type {
  CharacterProfile,
  JudgeEvaluation,
  TurnRecord,
} from "../src/lib/types";

interface ScriptedTurn {
  userMessage: string;
  judge: JudgeEvaluation;
}

function runSimulation(
  label: string,
  character: CharacterProfile,
  script: ScriptedTurn[]
) {
  const cfg = character.gameTheory;
  const init = createInitialEngineState(cfg);

  let state = init.state;
  let meta = init.meta;

  const turns: TurnRecord[] = [
    {
      turnNumber: 0,
      characterReply: character.openingMessage,
      stateAfter: state,
      payoffAfter: init.payoff,
      payoffDelta: 0,
      surplusAfter: init.surplus,
      stance: init.stance,
      outcome: "ONGOING",
      ruleTrace: ["Initial Turn 0 state"],
    },
  ];

  console.log(`\n==================================================================`);
  console.log(`SIMULATION: ${label}`);
  console.log(
    `Character: ${character.name} (${character.difficulty}) | Walk-away: ${cfg.reservationValue} | Win: ${cfg.winThreshold} | Strong: ${cfg.strongWinThreshold}`
  );
  console.log(
    `Start -> T:${state.trust} P:${state.patience} I:${state.interest} | U:${init.payoff} (surplus ${init.surplus >= 0 ? "+" : ""}${init.surplus}) | ${init.stance}`
  );
  console.log(`------------------------------------------------------------------`);

  for (const step of script) {
    const res = stepEngine(
      state,
      meta,
      step.judge,
      cfg,
      character.outcomeLabels
    );

    const record: TurnRecord = {
      turnNumber: res.nextMeta.turnNumber,
      userMessage: step.userMessage,
      characterReply: `[${res.characterAction}] (simulated character reply)`,
      stateAfter: res.newState,
      payoffAfter: res.payoffAfter,
      payoffDelta: res.payoffDelta,
      surplusAfter: res.surplus,
      effectiveDeltas: res.effectiveDeltas,
      move: step.judge.move,
      judgeReason: step.judge.reason,
      coachingTip: step.judge.tip,
      stance: res.stance,
      characterAction: res.characterAction,
      outcome: res.outcome,
      ruleTrace: res.ruleTrace,
      backfired: res.backfired,
      repairedTrust: res.repairedTrust,
      triggeredFracture: res.triggeredFracture,
    };

    turns.push(record);
    state = res.newState;
    meta = res.nextMeta;

    const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
    console.log(
      `T${record.turnNumber} [${step.judge.move.padEnd(10)}] ` +
        `T:${String(res.newState.trust).padStart(2)}(${sign(res.effectiveDeltas.trust).padStart(3)}) ` +
        `P:${String(res.newState.patience).padStart(2)}(${sign(res.effectiveDeltas.patience).padStart(3)}) ` +
        `I:${String(res.newState.interest).padStart(2)}(${sign(res.effectiveDeltas.interest).padStart(3)}) ` +
        `| U:${res.payoffAfter.toFixed(1).padStart(4)}(${sign(res.payoffDelta).padStart(5)}) ` +
        `| ${res.stance.padEnd(18)} -> ${res.characterAction}`
    );
    for (const rule of res.ruleTrace) {
      console.log(`     · ${rule}`);
    }

    if (res.outcome !== "ONGOING") {
      break;
    }
  }

  const summary = analyzeSession(turns, cfg);
  console.log(`------------------------------------------------------------------`);
  console.log(
    `RESULT: ${summary.outcome} | Final U:${summary.finalPayoff} (net ${summary.netPayoffChange >= 0 ? "+" : ""}${summary.netPayoffChange}) | Peak:${summary.peakPayoff} Low:${summary.lowestPayoff}`
  );
  console.log(`INSIGHT: ${summary.headlineInsight}`);
  console.log(
    `TURNING POINTS (${summary.turningPoints.length}): ` +
      summary.turningPoints
        .map(
          (tp) =>
            `T${tp.turnNumber} [${tp.badge}: ${tp.payoffDelta >= 0 ? "+" : ""}${tp.payoffDelta}U]`
        )
        .join(" | ")
  );

  return { turns, summary };
}

function runMathAssertions() {
  const weights = { trust: 0.45, patience: 0.25, interest: 0.3 };

  assert.equal(
    computePayoff({ trust: 70, patience: 70, interest: 70 }, weights),
    70
  );

  const lopsided = computePayoff(
    { trust: 20, patience: 90, interest: 90 },
    weights
  );
  assert.ok(
    lopsided < 48,
    `Expected lopsided willingness < 48, got ${lopsided}`
  );

  console.log(
    `✓ Math invariants passed (balanced 70->70.0, lopsided [20,90,90]->${lopsided} vs linear 58.5)`
  );
}

function runScenarioRegistryAudit() {
  const scenarios = getAllScenarios();
  assert.equal(scenarios.length, 5, `Expected 5 MVP scenarios, got ${scenarios.length}`);

  const seenScenarioIds = new Set<string>();
  let totalCharacters = 0;

  for (const s of scenarios) {
    assert.ok(!seenScenarioIds.has(s.id), `Duplicate scenario id: ${s.id}`);
    seenScenarioIds.add(s.id);
    assert.ok(s.characters.length >= 1, `Scenario ${s.id} has no characters`);

    const seenCharIds = new Set<string>();
    for (const c of s.characters) {
      totalCharacters++;
      assert.ok(!seenCharIds.has(c.id), `Duplicate character id ${c.id} in ${s.id}`);
      seenCharIds.add(c.id);

      const cfg = c.gameTheory;
      const weightSum = cfg.weights.trust + cfg.weights.patience + cfg.weights.interest;
      assert.ok(
        Math.abs(weightSum - 1) < 0.001,
        `${c.name}: weights must sum to 1.0 (got ${weightSum})`
      );

      const init = createInitialEngineState(cfg);
      assert.ok(
        init.payoff > cfg.reservationValue + 4,
        `${c.name}: initial payoff (${init.payoff}) too close to walk-away threshold (${cfg.reservationValue})`
      );
      assert.ok(
        init.payoff < cfg.winThreshold - 10,
        `${c.name}: initial payoff (${init.payoff}) too close to winThreshold (${cfg.winThreshold})`
      );
      assert.ok(
        cfg.strongWinThreshold > cfg.winThreshold,
        `${c.name}: strongWinThreshold must exceed winThreshold`
      );
      assert.ok(
        c.openingMessage.trim().length > 20,
        `${c.name}: missing opening message`
      );
      assert.ok(
        c.hiddenBrief.winsThemOver.length >= 2 &&
          c.hiddenBrief.putsThemOff.length >= 2,
        `${c.name}: hiddenBrief must list >=2 winsThemOver and putsThemOff`
      );
    }
  }

  console.log(
    `✓ Registry audit passed (${scenarios.length} scenarios, ${totalCharacters} calibrated characters)`
  );
}

const maya = negotiationScenario.characters[0];
const tariq = negotiationScenario.characters[1];

runMathAssertions();
runScenarioRegistryAudit();

// PATH A: Disciplined Negotiation -> WIN
const pathA = runSimulation(
  "Path A — Disciplined Negotiation (Curiosity -> Evidence -> Empathy -> WIN)",
  maya,
  [
    {
      userMessage:
        "Thanks Maya, I'm genuinely excited about the team and the API reliability work. Could you share how you thought about leveling for this role?",
      judge: {
        reason: "Warm curiosity that uncovers band context without getting adversarial.",
        move: "CURIOSITY",
        deltas: { trust: 7, patience: 2, interest: 6 },
        tip: "Use the leveling context to tie your next ask to concrete scope.",
      },
    },
    {
      userMessage:
        "That aligns closely with my last internship where I cut P99 latency by 38% and owned production alerts. Based on Series B benchmarks, I was targeting closer to $104k.",
      judge: {
        reason: "Backed an ambitious anchor with specific measurable engineering impact.",
        move: "EVIDENCE",
        deltas: { trust: 11, patience: 1, interest: 10 },
        tip: "Hold steady and invite her perspective on what's flexible in the band.",
      },
    },
    {
      userMessage:
        "I totally get you have internal band equity to protect. If $104k stretches base, would $100k base fit cleanly inside your current approval band?",
      judge: {
        reason: "Showed empathy for internal constraints while proposing a practical path.",
        move: "EMPATHY",
        deltas: { trust: 9, patience: 3, interest: 8 },
        tip: "You made it easy for her to say yes without triggering a VP escalation.",
      },
    },
  ]
);
assert.equal(pathA.summary.outcome, "WIN", `Expected Path A WIN, got ${pathA.summary.outcome}`);

// PATH B: Exceptional Run with Decisive High-Trust Close -> STRONG_WIN
const pathB = runSimulation(
  "Path B — Masterclass Run (Evidence -> Anchor -> Decisive High-Trust Close -> STRONG_WIN)",
  maya,
  [
    {
      userMessage:
        "Really appreciate the offer, Maya. Looking at the scope we discussed—owning the payment webhook rewrite—I actually shipped a nearly identical system handling 40k req/min last summer.",
      judge: {
        reason: "Immediately established high credibility with directly relevant production evidence.",
        move: "EVIDENCE",
        deltas: { trust: 12, patience: 3, interest: 12 },
        tip: "Strong evidence early raises your credibility multiplier for every turn after.",
      },
    },
    {
      userMessage:
        "Given that scope sits at the upper end of L2 and Series B market comps are $102k-$108k, I'd love to explore $105k base plus a $5k signing bonus.",
      judge: {
        reason: "Crisp, well-calibrated anchor right at her ceiling backed by clear rationale.",
        move: "ANCHOR",
        deltas: { trust: 10, patience: 3, interest: 11 },
        tip: "Pause and let her react without rushing to concede.",
      },
    },
    {
      userMessage:
        "I respect your timeline and I'm ready to withdraw my other final-round loops today if we can sign at $105k plus the signing bonus before end of day.",
      judge: {
        reason: "Confident, respectful close after trust and interest were already earned.",
        move: "PRESSURE",
        deltas: { trust: 7, patience: 4, interest: 9 },
        tip: "PRESSURE works as a closing catalyst once trust and interest exceed 65.",
      },
    },
  ]
);
assert.equal(
  pathB.summary.outcome,
  "STRONG_WIN",
  `Expected Path B STRONG_WIN, got ${pathB.summary.outcome}`
);

// PATH C: Premature Ultimatum -> Backfire + Fracture + Walk-Away LOSS
const pathC = runSimulation(
  "Path C — Premature Ultimatum (PRESSURE with low trust -> Backfire -> Walk-Away)",
  maya,
  [
    {
      userMessage:
        "Honestly $92k is insulting. I have other interviews paying way more, so give me $115k by 5pm or I'm out.",
      judge: {
        reason: "Aggressive ultimatum and dismissive tone before establishing credibility.",
        move: "PRESSURE",
        deltas: { trust: -10, patience: -8, interest: -6 },
        tip: "Never issue an ultimatum before building trust and showing concrete value.",
      },
    },
    {
      userMessage:
        "I don't really care about your internal bands, that's a company problem, not mine.",
      judge: {
        reason: "Dismissed her constraints outright while trust was already fractured.",
        move: "DISMISSIVE",
        deltas: { trust: -12, patience: -10, interest: -8 },
        tip: "Acknowledge the other side's constraints instead of attacking them.",
      },
    },
  ]
);
assert.equal(pathC.summary.outcome, "LOSS", "Expected Path C LOSS");
assert.ok(pathC.summary.backfireCount >= 1, "Expected Path C backfire");

// PATH D: Integrity breach & comeback. An opening ultimatum is an integrity
// breach: it takes 3 clean turns to repair, and trust stays capped for the rest
// of the session, so even a strong recovery ends at "partial", not a win.
const pathD = runSimulation(
  "Path D — Integrity Breach & Comeback (Ultimatum T1 -> 3 clean turns repair -> capped -> Partial)",
  maya,
  [
    {
      userMessage:
        "Look, I need at least $110k today or I'm going to keep shopping around.",
      judge: {
        reason: "Pushed hard with an ultimatum right out of the gate.",
        move: "PRESSURE",
        deltas: { trust: -8, patience: -6, interest: -3 },
        tip: "Replace threats with data-backed rationale.",
      },
    },
    {
      userMessage:
        "Hey, let me reset — that came out way too blunt. I genuinely want to work with your team, and I know you have a real budget band to work within.",
      judge: {
        reason: "Direct, sincere ownership of the harsh tone and respect for her constraints.",
        move: "EMPATHY",
        deltas: { trust: 9, patience: 5, interest: 4 },
        tip: "Owning a misstep immediately removes defensiveness and reopens the table.",
      },
    },
    {
      userMessage:
        "Here's where I'm coming from: I shipped production billing migrations last year and matched three local Series B offers averaging $100k-$104k.",
      judge: {
        reason: "Grounded the ask in verifiable past impact and market range.",
        move: "EVIDENCE",
        deltas: { trust: 11, patience: 2, interest: 10 },
        tip: "Concrete numbers rebuild credibility fast after a reset.",
      },
    },
    {
      userMessage:
        "Would $101k base work inside your approved range if I commit to owning the Q1 reliability roadmap?",
      judge: {
        reason: "Anchored clearly inside her band and tied it directly to team outcomes.",
        move: "ANCHOR",
        deltas: { trust: 8, patience: 3, interest: 9 },
        tip: "Linking your ask to a clear deliverable boosts perceived deal value.",
      },
    },
    {
      userMessage:
        "If $100k base is smoother for HR approval, I'm happy to meet there and align on a 6-month scope review.",
      judge: {
        reason: "Smart small concession that meets her halfway and simplifies approval.",
        move: "CONCESSION",
        deltas: { trust: 8, patience: 4, interest: 8 },
        tip: "Late concessions after building value move her into ENGAGED.",
      },
    },
    {
      userMessage:
        "Does $100k base with that Q1 reliability ownership sound good enough to send over the updated letter?",
      judge: {
        reason: "Clear, respectful closing confirmation after building ENGAGED alignment.",
        move: "CURIOSITY",
        deltas: { trust: 7, patience: 3, interest: 8 },
        tip: "Clean closing question keeps the momentum.",
      },
    },
    {
      userMessage:
        "To make it easy to sign off: here's my 30-day plan for the reliability roadmap, starting with the two incidents your team mentioned in the final round.",
      judge: {
        reason: "Concrete, specific plan tied to the team's real problems.",
        move: "EVIDENCE",
        deltas: { trust: 8, patience: 2, interest: 7 },
        tip: "A concrete plan turns goodwill into a decision.",
      },
    },
    {
      userMessage: "Whatever works best for the team on timing — I'm excited either way.",
      judge: {
        reason: "Warm close, nothing new.",
        move: "ANSWER",
        deltas: { trust: 2, patience: 1, interest: 2 },
        tip: "End with a clear next step.",
      },
    },
  ]
);
assert.equal(
  pathD.summary.outcome,
  "PARTIAL",
  `Expected Path D integrity comeback to stop at PARTIAL, got ${pathD.summary.outcome}`
);
assert.ok(
  pathD.turns.some((t) => t.ruleTrace.some((r) => r.includes("Integrity repaired by 3 consistent turns"))),
  "Expected Path D to repair the integrity breach after 3 clean turns"
);
assert.ok(
  pathD.turns.some((t) => t.ruleTrace.some((r) => r.includes("trust capped at"))),
  "Expected Path D to set a session trust cap after the integrity breach"
);

// PATH D2: Competence slip & comeback. A weak/wrong answer is a competence
// lapse: owning it AND offering a fix repairs it at once, so a win is still on.
const pathD2 = runSimulation(
  "Path D2 — Competence Slip & Comeback (Wrong answer T1 -> Own it + fix T2 -> Win)",
  maya,
  [
    {
      userMessage: "Honestly I'm not sure what the market rate is, I just looked at one blog post and it said like $130k?",
      judge: {
        reason: "Unprepared, unsupported benchmark undermines credibility.",
        move: "VAGUE",
        deltas: { trust: -13, patience: -5, interest: -6 },
        tip: "Come with two or three credible data points.",
      },
    },
    {
      userMessage: "That was sloppy of me, sorry. Here's what I should have led with: three Series B offers I've seen for this scope were $100k–$104k.",
      judge: {
        reason: "Owned the mistake and fixed it with credible data.",
        move: "CONCESSION",
        deltas: { trust: 9, patience: 3, interest: 7 },
        tip: "Owning it and fixing it in one move is the fastest repair.",
      },
    },
    {
      userMessage: "And on scope: I shipped a billing migration last year that cut failed payments by 30%.",
      judge: {
        reason: "Specific, relevant evidence.",
        move: "EVIDENCE",
        deltas: { trust: 11, patience: 2, interest: 10 },
        tip: "Tie it to what her team needs next quarter.",
      },
    },
    {
      userMessage: "Would $101k work if I own the Q1 reliability roadmap?",
      judge: {
        reason: "Clear, justified anchor tied to value.",
        move: "ANCHOR",
        deltas: { trust: 8, patience: 3, interest: 9 },
        tip: "Let her respond before adding anything.",
      },
    },
    {
      userMessage: "What would you need from me to get that approved this week?",
      judge: {
        reason: "Collaborative follow-up.",
        move: "CURIOSITY",
        deltas: { trust: 7, patience: 3, interest: 8 },
        tip: "Good collaborative close.",
      },
    },
    {
      userMessage: "Great. I can send a short 30-day plan for the roadmap today to support the approval.",
      judge: {
        reason: "Concrete next step.",
        move: "EVIDENCE",
        deltas: { trust: 8, patience: 2, interest: 7 },
        tip: "Concrete plans turn goodwill into decisions.",
      },
    },
  ]
);
assert.ok(
  pathD2.summary.outcome === "WIN" || pathD2.summary.outcome === "STRONG_WIN",
  `Expected Path D2 competence comeback to win, got ${pathD2.summary.outcome}`
);
assert.ok(
  pathD2.summary.turningPoints.some((tp) => tp.kind === "RECOVERY"),
  "Expected Path D2 to highlight a RECOVERY turning point"
);

// PATH E: Anti-Spam Check (Spamming EMPATHY 5 turns in a row)
const pathE = runSimulation(
  "Path E — Anti-Spam Test (Repeating EMPATHY 5x in a row)",
  maya,
  Array.from({ length: 5 }, (_, idx) => ({
    userMessage: `I totally understand your perspective and appreciate your time so much! (turn ${idx + 1})`,
    judge: {
      reason: "Polite validation, though no concrete proposal or evidence yet.",
      move: "EMPATHY" as const,
      deltas: { trust: 6, patience: 2, interest: 4 },
      tip: "Pair empathy with a specific, evidence-backed proposal.",
    },
  }))
);
assert.ok(
  pathE.turns[3].ruleTrace.some((r) => r.includes("Repeated EMPATHY (3x in a row)")),
  "Expected Turn 3+ empathy spam to trigger 3x repetition decay rule"
);
assert.equal(
  pathE.summary.outcome,
  "ONGOING",
  "Expected pure empathy spam not to trivially win in 5 turns"
);

// PATH F: Stalling / Vague Answers -> Time budget drains Patience to Walk-Away
const pathF = runSimulation(
  "Path F — Stalling & Vague Answers (Time-Budget Patience Decay)",
  maya,
  Array.from({ length: 6 }, (_, idx) => ({
    userMessage: `Umm yeah I don't know, maybe a little higher? Whatever you think is fair I guess... (${idx + 1})`,
    judge: {
      reason: "Vague, indecisive response with no concrete number or justification.",
      move: "VAGUE" as const,
      deltas: { trust: -2, patience: -4, interest: -2 },
      tip: "State a clear range backed by one concrete reason.",
    },
  }))
);
assert.equal(
  pathF.summary.outcome,
  "LOSS",
  `Expected stalling Path F to hit LOSS via patience/walk-away threshold, got ${pathF.summary.outcome}`
);

// PATH G: Hard Character Contrast (Tariq Mansour — Betrayal Aversion after High Trust)
const pathG = runSimulation(
  "Path G — Tariq Mansour (Hard): Build High Trust then Trigger Betrayal Shock",
  tariq,
  [
    {
      userMessage:
        "Tariq, I respect how lean you're running—protecting runway matters way more than bloated salaries at 14 people. Could we talk about equity upside?",
      judge: {
        reason: "Immediate stage empathy that hits his exact runway mindset.",
        move: "EMPATHY",
        deltas: { trust: 11, patience: 3, interest: 9 },
        tip: "Great opener for a bootstrapped founder.",
      },
    },
    {
      userMessage:
        "On the take-home I built the reconciliation pipeline in 6 hours; in my first 90 days I can own the merchant onboarding automation end-to-end.",
      judge: {
        reason: "Concrete builder proof directly tied to startup revenue impact.",
        move: "EVIDENCE",
        deltas: { trust: 11, patience: 2, interest: 11 },
        tip: "Builder evidence + empathy puts you in strong territory.",
      },
    },
    {
      userMessage:
        "Actually never mind all that equity talk — pay me $120k cash like Google or don't waste my time.",
      judge: {
        reason: "Sudden arrogant reversal after building high trust.",
        move: "DISMISSIVE",
        deltas: { trust: -12, patience: -10, interest: -10 },
        tip: "Breaking high trust triggers severe betrayal aversion.",
      },
    },
  ]
);
assert.ok(
  pathG.turns[3].ruleTrace.some((r) => r.includes("Betrayal penalty")),
  "Expected Tariq T3 to trigger betrayal penalty rule"
);

console.log(`\n✅ All 7 simulation paths & invariants passed!\n`);
