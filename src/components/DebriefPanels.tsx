"use client";

import { useEffect, useState } from "react";
import { Crosshair, Gauge, RotateCcw, Target } from "lucide-react";
import {
  PREDICTED_LABEL,
  calibrationStats,
  readCalibration,
  toPredicted,
  type CalibrationStats,
  type Guesses,
  type PredictedOutcome,
  type Prediction,
  type RetryInfo,
} from "@/lib/debrief";
import type {
  OutcomeStatus,
  PublicCharacterProfile,
  TurnRecord,
  TurningPoint,
} from "@/lib/types";
import { BehaviourChips } from "./BehaviourChips";

const card = "rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5";
const pill = (active: boolean) =>
  `rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
    active
      ? "border-violet-500/60 bg-violet-500/20 text-violet-100"
      : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
  }`;

// -----------------------------------------------------------------------------
// 1. Before the chat: expected outcome + confidence (+ target / walk-away)
// -----------------------------------------------------------------------------

export function PreChatPrediction({
  character,
  onSubmit,
  onSkip,
}: {
  character: PublicCharacterProfile;
  onSubmit: (p: Prediction) => void;
  onSkip: () => void;
}) {
  const [outcome, setOutcome] = useState<PredictedOutcome | null>(null);
  const [confidence, setConfidence] = useState<Prediction["confidence"] | null>(null);
  const [target, setTarget] = useState("");
  const [walkAway, setWalkAway] = useState("");
  const nego = character.negotiationMain?.unit === "usd" ? character.negotiationMain : undefined;

  const parseMoney = (v: string) => {
    const n = Number.parseFloat(v.replace(/[$,\s]/g, "").replace(/k$/i, "e3"));
    return Number.isFinite(n) && n > 0 ? Math.round(n) : undefined;
  };

  return (
    <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-4 text-xs text-zinc-300">
      <p className="flex items-center gap-1.5 font-semibold text-zinc-100">
        <Gauge className="h-4 w-4 text-violet-400" />
        Before you start: how do you think this will go?
      </p>
      <p className="mt-1 text-zinc-400">
        Your guess is compared with what actually happens at the end, so your confidence gets more accurate over time.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {(["WIN", "PARTIAL", "LOSS"] as PredictedOutcome[]).map((o) => (
          <button key={o} type="button" className={pill(outcome === o)} onClick={() => setOutcome(o)}>
            {PREDICTED_LABEL[o]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-zinc-400">How sure are you?</span>
        {([1, 2, 3, 4, 5] as const).map((c) => (
          <button key={c} type="button" className={pill(confidence === c)} onClick={() => setConfidence(c)}>
            {c}
          </button>
        ))}
        <span className="text-zinc-500">(1 = guessing, 5 = certain)</span>
      </div>
      {nego && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="text-zinc-400">Your target {nego.label} (optional)</span>
            <input
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="e.g. 100k"
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-zinc-100 outline-none focus:border-violet-500/60"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-zinc-400">The least you'd accept (optional)</span>
            <input
              value={walkAway}
              onChange={(e) => setWalkAway(e.target.value)}
              placeholder="e.g. 95k"
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-zinc-100 outline-none focus:border-violet-500/60"
            />
          </label>
          <p className="text-[11px] text-zinc-500 sm:col-span-2">
            Setting a target first protects you from reading their shrinking concessions as &ldquo;that&apos;s my limit&rdquo;.
          </p>
        </div>
      )}
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          disabled={!outcome || !confidence}
          onClick={() =>
            outcome &&
            confidence &&
            onSubmit({
              outcome,
              confidence,
              ...(nego && parseMoney(target) ? { target: parseMoney(target) } : {}),
              ...(nego && parseMoney(walkAway) ? { walkAway: parseMoney(walkAway) } : {}),
            })
          }
          className="rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white transition hover:bg-violet-500 disabled:opacity-40"
        >
          Lock in my guess
        </button>
        <button type="button" onClick={onSkip} className="px-2 py-1.5 text-zinc-500 hover:text-zinc-300">
          Skip
        </button>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 2. Predict -> reveal: guess the turning points before seeing the chart
// -----------------------------------------------------------------------------

export function PredictTurningPoints({
  turns,
  onReveal,
}: {
  turns: TurnRecord[];
  onReveal: (g: Guesses) => void;
}) {
  const userTurns = turns.filter((t) => t.turnNumber > 0);
  const [won, setWon] = useState<number | null | undefined>(undefined);
  const [lost, setLost] = useState<number | null | undefined>(undefined);

  const picker = (value: number | null | undefined, set: (v: number | null) => void) => (
    <div className="mt-2 space-y-1.5">
      {userTurns.map((t) => (
        <button
          key={t.turnNumber}
          type="button"
          onClick={() => set(t.turnNumber)}
          className={`flex w-full items-start gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${
            value === t.turnNumber
              ? "border-violet-500/60 bg-violet-500/15 text-violet-100"
              : "border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700"
          }`}
        >
          <span className="font-mono text-zinc-400">T{t.turnNumber}</span>
          <span className="line-clamp-2">{t.userMessage}</span>
        </button>
      ))}
      <button type="button" onClick={() => set(null)} className={pill(value === null)}>
        No turn stood out
      </button>
    </div>
  );

  return (
    <section className={card}>
      <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
        <Crosshair className="h-4 w-4 text-violet-400" />
        Before the reveal: where did it turn?
      </h2>
      <p className="mt-1 text-xs text-zinc-400">
        Make your call from how they reacted. Then you&apos;ll see the hidden mood and whether you read them right.
      </p>
      <div className="mt-4 grid gap-5 md:grid-cols-2">
        <div>
          <p className="text-xs font-semibold text-emerald-300">Where did you win them over most?</p>
          {picker(won, setWon)}
        </div>
        <div>
          <p className="text-xs font-semibold text-rose-300">Where did you lose them most?</p>
          {picker(lost, setLost)}
        </div>
      </div>
      <button
        type="button"
        disabled={won === undefined || lost === undefined}
        onClick={() => onReveal({ won: won ?? null, lost: lost ?? null })}
        className="mt-4 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:opacity-40"
      >
        Reveal the hidden mood
      </button>
    </section>
  );
}

/** After the reveal: your read vs the real turning points. */
export function GuessComparison({
  guesses,
  turningPoints,
}: {
  guesses: Guesses;
  turningPoints: TurningPoint[];
}) {
  const actualWon =
    turningPoints.find((tp) => tp.kind === "BREAKTHROUGH" || tp.kind === "RECOVERY")?.turnNumber ?? null;
  const actualLost =
    turningPoints.find((tp) => tp.kind === "MISSTEP" || tp.kind === "FRACTURE")?.turnNumber ?? null;
  const fmt = (t: number | null) => (t === null ? "no single turn" : `Turn ${t}`);
  const row = (label: string, guess: number | null, actual: number | null) => {
    const right = guess === actual;
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs">
        <span className="text-zinc-300">{label}</span>
        <span className="text-zinc-400">
          You said <span className="text-zinc-100">{fmt(guess)}</span> · actually{" "}
          <span className="text-zinc-100">{fmt(actual)}</span>{" "}
          <span className={right ? "text-emerald-300" : "text-amber-300"}>{right ? "✓ read them right" : "✗ missed it"}</span>
        </span>
      </div>
    );
  };
  return (
    <section className={card}>
      <h2 className="text-base font-semibold text-zinc-100">How well did you read them?</h2>
      <div className="mt-3 space-y-2">
        {row("Best moment", guesses.won, actualWon)}
        {row("Worst moment", guesses.lost, actualLost)}
      </div>
    </section>
  );
}

// -----------------------------------------------------------------------------
// 3. Calibration: predicted vs actual, plus the running hit rate
// -----------------------------------------------------------------------------

export function CalibrationPanel({
  prediction,
  outcome,
  dealBase,
}: {
  prediction?: Prediction | null;
  outcome: OutcomeStatus;
  dealBase?: number;
}) {
  const [stats, setStats] = useState<CalibrationStats | null>(null);
  useEffect(() => {
    setStats(calibrationStats(readCalibration()));
  }, [outcome]);

  const actual = toPredicted(outcome);
  if (!prediction || !actual) return null;
  const hit = prediction.outcome === actual;
  const money = (n: number) => `$${n.toLocaleString("en-US")}`;

  return (
    <section className={card}>
      <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
        <Target className="h-4 w-4 text-violet-400" />
        Your prediction vs reality
      </h2>
      <p className="mt-2 text-sm text-zinc-300">
        You predicted <span className="font-semibold text-zinc-100">{PREDICTED_LABEL[prediction.outcome]}</span>{" "}
        (confidence {prediction.confidence}/5). It ended as{" "}
        <span className="font-semibold text-zinc-100">{PREDICTED_LABEL[actual]}</span>.{" "}
        <span className={hit ? "text-emerald-300" : "text-amber-300"}>
          {hit
            ? "Your read was accurate."
            : prediction.confidence >= 4
              ? "You were confident and wrong: that's the gap practice closes."
              : "Off this time, and you weren't sure. That's an honest guess."}
        </span>
      </p>
      {(prediction.target !== undefined || prediction.walkAway !== undefined) && (
        <p className="mt-2 text-xs text-zinc-400">
          {prediction.target !== undefined && <>Target: {money(prediction.target)}. </>}
          {prediction.walkAway !== undefined && <>Least you&apos;d accept: {money(prediction.walkAway)}. </>}
          {dealBase !== undefined ? (
            <>
              Result: <span className="text-zinc-200">{money(dealBase)}</span>
              {prediction.walkAway !== undefined && dealBase < prediction.walkAway
                ? " (below your own walk-away line)."
                : prediction.target !== undefined && dealBase >= prediction.target
                  ? " (you hit your target)."
                  : "."}
            </>
          ) : (
            "No deal was reached."
          )}
        </p>
      )}
      {stats && stats.runs >= 2 && (
        <p className="mt-2 text-xs text-zinc-400">
          Across your last {stats.runs} runs your prediction was right {stats.hits} times
          {stats.confidentRuns > 0 && <> ({stats.confidentHits} of {stats.confidentRuns} when you said 4–5)</>}.
          {stats.overconfident > stats.underconfident
            ? " You tend to expect better than you get."
            : stats.underconfident > stats.overconfident
              ? " You tend to do better than you expect."
              : ""}
        </p>
      )}
    </section>
  );
}

// -----------------------------------------------------------------------------
// 4. Retry comparison: the same moment, two versions
// -----------------------------------------------------------------------------

export function RetryComparison({
  retry,
  turns,
  outcome,
  outcomeLabel,
}: {
  retry: RetryInfo;
  turns: TurnRecord[];
  outcome: OutcomeStatus;
  outcomeLabel?: string;
}) {
  const redo = turns.find((t) => t.turnNumber === retry.fromTurn);
  if (!redo) return null;
  const last = turns[turns.length - 1];
  const side = (title: string, t: TurnRecord, finalText: string) => (
    <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-xs">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{title}</p>
      <p className="text-zinc-200">&ldquo;{t.userMessage}&rdquo;</p>
      <p className={t.payoffDelta >= 0 ? "text-emerald-300" : "text-rose-300"}>
        Willingness {t.payoffDelta >= 0 ? "+" : ""}
        {t.payoffDelta.toFixed(1)} this turn
      </p>
      <BehaviourChips behaviours={t.behaviours} />
      <p className="text-zinc-400">{finalText}</p>
    </div>
  );
  return (
    <section className={card}>
      <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
        <RotateCcw className="h-4 w-4 text-violet-400" />
        Turn {retry.fromTurn}: original vs retry
      </h2>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {side(
          "Original",
          retry.original,
          retry.originalOutcome === "ONGOING"
            ? `You stopped there (willingness ${retry.originalFinalPayoff.toFixed(1)})`
            : `Ended: ${retry.originalOutcomeLabel ?? retry.originalOutcome} (willingness ${retry.originalFinalPayoff.toFixed(1)})`
        )}
        {side(
          "Retry",
          redo,
          outcome === "ONGOING"
            ? `Still going (willingness ${last.payoffAfter.toFixed(1)})`
            : `Ended: ${outcomeLabel ?? outcome} (willingness ${last.payoffAfter.toFixed(1)})`
        )}
      </div>
    </section>
  );
}
