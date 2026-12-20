/**
 * Judge consistency (test-retest) check against the REAL model.
 *
 * Sends the same 5 turns to the judge 5 times each and reports, per turn:
 *  - how often the derived move label agreed with the most common one
 *  - how often each ticked item got the same level
 *  - the spread (min..max) of the computed deltas per axis
 *
 * This produces the judge-reliability figure for the README, and also tells
 * you whether Groq honours temperature 0 for gpt-oss.
 *
 * Needs GROQ_API_KEY (or CEREBRAS_API_KEY with LLM_PROVIDER=cerebras) in
 * .env.local. Run with: npm run judge:consistency   (about 25 calls, ~2 minutes)
 */

import { getCharacterProfile } from "../src/data/scenarios";
import { RateLimitError } from "../src/lib/llm/client";
import { evaluateUserTurn } from "../src/lib/llm/judge";
import type { ChatMessage, JudgeEvaluation, ScenarioCategory } from "../src/lib/types";

const RUNS = 5;
const PAUSE_MS = 4000; // stay well under free-tier request and token limits

const CASES: Array<{ scenario: string; character: string; category: ScenarioCategory; reply: string }> = [
  { scenario: "negotiation", character: "maya-chen", category: "negotiation",
    reply: "Thanks Maya. Last summer I rebuilt our billing webhooks and cut failed payments by 30%. Given that scope, could we talk about $101k?" },
  { scenario: "negotiation", character: "maya-chen", category: "negotiation",
    reply: "I mean, I just feel like I deserve more than that, honestly." },
  { scenario: "job-interview", character: "devon-brooks", category: "interview",
    reply: "My biggest weakness is probably that I care too much and work too hard." },
  { scenario: "meeting-someone", character: "chloe-park", category: "social",
    reply: "Wait, you said you're redesigning the campus map app? What made you pick that over a portfolio piece?" },
  { scenario: "hard-conversation", character: "omar-farouk", category: "conflict",
    reply: "You always miss deadlines and it's honestly getting ridiculous." },
  // OB course behaviours (Lectures 5 and 9)
  { scenario: "hard-conversation", character: "omar-farouk", category: "conflict",
    reply: "So the API spec kept changing on you this week, right? What got in the way the most?" },
  { scenario: "hard-conversation", character: "omar-farouk", category: "conflict",
    reply: "Honestly you're just unreliable, that's why we're behind." },
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function judgeOnce(c: (typeof CASES)[number]): Promise<JudgeEvaluation> {
  const lookup = getCharacterProfile(c.scenario, c.character)!;
  const messages: ChatMessage[] = [
    { role: "assistant", content: lookup.character.openingMessage },
    { role: "user", content: c.reply },
  ];
  for (;;) {
    try {
      const { evaluation } = await evaluateUserTurn({
        character: lookup.character,
        category: c.category,
        currentState: lookup.character.gameTheory.initialState,
        messages,
      });
      return evaluation;
    } catch (err) {
      if (err instanceof RateLimitError) {
        console.log(`  rate limited, waiting ${err.retryAfterSeconds}s...`);
        await sleep(err.retryAfterSeconds * 1000);
        continue;
      }
      throw err;
    }
  }
}

function mode<T>(xs: T[]): { value: T; share: number } {
  const counts = new Map<T, number>();
  xs.forEach((x) => counts.set(x, (counts.get(x) ?? 0) + 1));
  let best = xs[0];
  for (const [k, v] of counts) if (v > (counts.get(best) ?? 0)) best = k;
  return { value: best, share: (counts.get(best) ?? 0) / xs.length };
}

async function main() {
  if (process.env.LLM_PROVIDER === "mock") throw new Error("Set a real provider; mock mode is deterministic.");
  let moveAgree = 0;
  let itemAgree = 0;
  let itemTotal = 0;
  let fallbacks = 0;

  for (const [i, c] of CASES.entries()) {
    console.log(`\nCase ${i + 1} (${c.character}): "${c.reply.slice(0, 70)}${c.reply.length > 70 ? "…" : ""}"`);
    const evals: JudgeEvaluation[] = [];
    for (let r = 0; r < RUNS; r++) {
      evals.push(await judgeOnce(c));
      await sleep(PAUSE_MS);
    }
    fallbacks += evals.filter((e) => e.fallbackUsed).length;

    const moves = mode(evals.map((e) => e.move));
    moveAgree += moves.share;
    console.log(`  move: ${moves.value} in ${Math.round(moves.share * 100)}% of runs  [${evals.map((e) => e.move).join(", ")}]`);

    const itemIds = new Set(evals.flatMap((e) => (e.behaviours ?? []).map((b) => b.id)));
    for (const id of itemIds) {
      const levels = evals.map((e) => {
        const b = (e.behaviours ?? []).find((x) => x.id === id && x.credited);
        return b ? b.level : 0;
      });
      const m = mode(levels);
      itemAgree += m.share;
      itemTotal++;
      console.log(`  ${id}: level ${m.value} in ${Math.round(m.share * 100)}%  [${levels.join(" ")}]`);
    }

    for (const axis of ["trust", "patience", "interest"] as const) {
      const v = evals.map((e) => e.deltas[axis]);
      console.log(`  ${axis} delta range: ${Math.min(...v)}..${Math.max(...v)}`);
    }
  }

  console.log("\n=== Summary ===");
  console.log(`Move label agreement: ${Math.round((moveAgree / CASES.length) * 100)}%`);
  console.log(`Item-level agreement: ${itemTotal ? Math.round((itemAgree / itemTotal) * 100) : 0}%`);
  console.log(`Fallbacks (unparseable output): ${fallbacks} of ${CASES.length * RUNS}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
