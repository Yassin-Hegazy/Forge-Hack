"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  MessageSquare,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { analyzeSession } from "@/lib/engine/turningPoints";
import type {
  MoodAxis,
  OutcomeStatus,
  PublicCharacterProfile,
  PublicScenario,
  TurnRecord,
} from "@/lib/types";
import { BehaviourChips, TryInstead } from "./BehaviourChips";
import {
  CalibrationPanel,
  GuessComparison,
  PredictTurningPoints,
  RetryComparison,
} from "./DebriefPanels";
import type { Guesses, Prediction, RetryInfo } from "@/lib/debrief";
import { MoodChart } from "./MoodChart";
import { FaceSvg } from "./CharacterFace";
import { beatFor, describeFace, expressivenessFor, targetExpression } from "@/lib/face/expression";
import { lookFor } from "@/lib/face/looks";
import { TurningPointList } from "./TurningPointList";

interface ReplayDashboardProps {
  scenario: PublicScenario;
  character: PublicCharacterProfile;
  turns: TurnRecord[];
  outcomeLabel?: string;
  outcome: OutcomeStatus;
  onBackToChat: () => void;
  onRetry: () => void;
  prediction?: Prediction | null;
  guesses?: Guesses;
  onReveal: (g: Guesses) => void;
  retry?: RetryInfo;
  /** Undefined when this session can't rewind (e.g. restored from an older save). */
  onRetryFromTurn?: (turnNumber: number) => void;
}

const OUTCOME_META: Record<
  OutcomeStatus,
  { badge: string; style: string; accent: string }
> = {
  STRONG_WIN: {
    badge: "Strong Win",
    style: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    accent: "text-emerald-300",
  },
  WIN: {
    badge: "Won Them Over",
    style: "border-emerald-500/35 bg-emerald-500/10 text-emerald-300",
    accent: "text-emerald-300",
  },
  PARTIAL: {
    badge: "Partial / Stalemate",
    style: "border-amber-500/35 bg-amber-500/10 text-amber-300",
    accent: "text-amber-300",
  },
  LOSS: {
    badge: "Walk-Away / Loss",
    style: "border-rose-500/40 bg-rose-500/10 text-rose-300",
    accent: "text-rose-300",
  },
  ONGOING: {
    badge: "Early Review",
    style: "border-zinc-700 bg-zinc-800/80 text-zinc-200",
    accent: "text-zinc-200",
  },
};

export function ReplayDashboard({
  scenario,
  character,
  turns,
  outcomeLabel,
  outcome,
  onBackToChat,
  onRetry,
  prediction,
  guesses,
  onReveal,
  retry,
  onRetryFromTurn,
}: ReplayDashboardProps) {
  const summary = useMemo(
    () => analyzeSession(turns, character.replayThresholds),
    [turns, character.replayThresholds]
  );

  const [selectedTurn, setSelectedTurn] = useState<number | null>(
    summary.turningPoints[0]?.turnNumber ?? null
  );
  const [expandedTraceTurn, setExpandedTraceTurn] = useState<number | null>(
    summary.turningPoints[0]?.turnNumber ?? null
  );

  const axisLabels: Record<MoodAxis, string> = {
    trust: scenario.axisLabels?.trust ?? "Trust",
    patience: scenario.axisLabels?.patience ?? "Patience",
    interest: scenario.axisLabels?.interest ?? "Interest",
  };

  const outcomeMeta = OUTCOME_META[summary.outcome];
  const lastNego = [...turns].reverse().find((t) => t.negotiation)?.negotiation;
  const userTurns = turns.filter((t) => t.turnNumber > 0);

  // Predict -> reveal: nothing that shows the hidden mood is rendered until the
  // user has made their own call about the turning points.
  if (userTurns.length >= 2 && !guesses) {
    return (
      <div className="space-y-6 pb-12">
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${outcomeMeta.style}`}>
                <Sparkles className="h-3.5 w-3.5" />
                {outcomeMeta.badge}
              </span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-50">
                {outcomeLabel ?? `${scenario.title} — Session Debrief`}
              </h1>
            </div>
            <button
              type="button"
              onClick={onBackToChat}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              View Chat
            </button>
          </div>
        </section>
        <PredictTurningPoints turns={turns} onReveal={onReveal} />
      </div>
    );
  }

  function handleSelectTurn(turnNumber: number) {
    setSelectedTurn(turnNumber);
    setExpandedTraceTurn(turnNumber);
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Outcome Hero Banner */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${outcomeMeta.style}`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {outcomeMeta.badge}
              </span>
              <span className="text-xs text-zinc-400">
                {character.avatarEmoji} {character.name} • {summary.totalTurns}{" "}
                {summary.totalTurns === 1 ? "turn" : "turns"}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-50">
              {outcomeLabel ?? `${scenario.title} — Session Debrief`}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">
              {summary.headlineInsight}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onBackToChat}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              View Chat
            </button>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-500"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Practice Again
            </button>
          </div>
        </div>

        {/* Summary Metric Tiles */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
            <p className="text-[11px] uppercase tracking-wide text-zinc-500">
              Final Willingness
            </p>
            <p className={`mt-1 font-mono text-xl font-bold ${outcomeMeta.accent}`}>
              {summary.finalPayoff.toFixed(1)}
              <span className="ml-1 text-xs font-normal text-zinc-500">
                / 100
              </span>
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              Net {summary.netPayoffChange >= 0 ? "+" : ""}
              {summary.netPayoffChange.toFixed(1)} from start
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
            <p className="text-[11px] uppercase tracking-wide text-zinc-500">
              Peak / Low Willingness
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-zinc-100">
              {summary.peakPayoff.toFixed(1)}{" "}
              <span className="text-sm font-normal text-zinc-500">/</span>{" "}
              <span className="text-zinc-400">
                {summary.lowestPayoff.toFixed(1)}
              </span>
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              Walk-away line: {character.replayThresholds.reservationValue}
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
            <p className="text-[11px] uppercase tracking-wide text-zinc-500">
              Strongest / Weakest
            </p>
            <p className="mt-1 text-sm font-semibold text-zinc-100">
              {axisLabels[summary.strongestAxis]}
              <span className="mx-1.5 text-zinc-600">/</span>
              <span className="text-zinc-400">
                {axisLabels[summary.weakestAxis]}
              </span>
            </p>
            <p className="mt-1 text-[11px] text-zinc-400">
              Main lever to watch next run
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
            <p className="text-[11px] uppercase tracking-wide text-zinc-500">
              Top Tactic
            </p>
            <p className="mt-1 font-mono text-base font-bold text-violet-300">
              {summary.mostUsedMove ?? "—"}
            </p>
            <p className="mt-1 text-[11px] text-zinc-400">
              {summary.fractureCount} fracture
              {summary.fractureCount === 1 ? "" : "s"} • {summary.backfireCount}{" "}
              backfire{summary.backfireCount === 1 ? "" : "s"}
            </p>
          </div>
        </div>
        {lastNego && (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
              <p className="text-[11px] uppercase tracking-wide text-zinc-500">
                {lastNego.dealScore !== undefined ? "Deal value" : "Their current offer"}
              </p>
              {lastNego.dealScore !== undefined ? (
                <p className="mt-1 font-mono text-xl font-bold text-zinc-100">
                  {`${Math.round(lastNego.dealScore * 100)}%`}
                  <span className="ml-1 text-xs font-normal text-zinc-500">
                    of what was possible
                  </span>
                </p>
              ) : (
                <p className="mt-1 text-sm font-semibold text-zinc-100">No deal yet</p>
              )}
              <p className="mt-0.5 text-[11px] text-zinc-400">
                {lastNego.decision === "WALK"
                  ? "No deal: they walked away"
                  : lastNego.termsText}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
              <p className="text-[11px] uppercase tracking-wide text-zinc-500">
                Relationship
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-zinc-100">
                {summary.finalPayoff.toFixed(0)}
                <span className="ml-1 text-xs font-normal text-zinc-500">/ 100</span>
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-400">
                How they feel about working with you. It predicted satisfaction a year later better than the money did.
              </p>
            </div>
          </div>
        )}
      </section>

      {guesses && <GuessComparison guesses={guesses} turningPoints={summary.turningPoints} />}
      {!retry && (
        <CalibrationPanel prediction={prediction} outcome={outcome} dealBase={lastNego?.decision === "WALK" ? undefined : lastNego?.offer.base} />
      )}
      {retry && <RetryComparison retry={retry} turns={turns} outcome={outcome} outcomeLabel={outcomeLabel} />}

      {/* Interactive Recharts Line Chart */}
      <MoodChart
        turns={turns}
        thresholds={character.replayThresholds}
        axisLabels={scenario.axisLabels}
        turningPoints={summary.turningPoints}
        selectedTurn={selectedTurn}
        onSelectTurn={handleSelectTurn}
      />

      {/* Highlighted Turning Points */}
      <TurningPointList
        turningPoints={summary.turningPoints}
        axisLabels={scenario.axisLabels}
        selectedTurn={selectedTurn}
        onSelectTurn={handleSelectTurn}
      />

      {/* Full Turn-by-Turn Engine Breakdown (with Expandable Game-Theory Rule Trace) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-zinc-100">
            Turn-by-Turn Game-Theory Breakdown
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
            <Cpu className="h-3.5 w-3.5 text-violet-400" />
            Deterministic TypeScript Engine Log
          </span>
        </div>

        <div className="space-y-2.5">
          {userTurns.map((t) => {
            const isOpen = expandedTraceTurn === t.turnNumber;
            const isSelected = selectedTurn === t.turnNumber;
            return (
              <div
                key={t.turnNumber}
                className={`overflow-hidden rounded-xl border bg-zinc-900/50 transition ${
                  isSelected
                    ? "border-violet-500/60"
                    : "border-zinc-800 hover:border-zinc-700"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTurn(t.turnNumber);
                    setExpandedTraceTurn(isOpen ? null : t.turnNumber);
                  }}
                  className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className="rounded-md bg-zinc-800 px-2 py-0.5 font-mono text-xs font-semibold text-zinc-200">
                      T{t.turnNumber}
                    </span>
                    {(() => {
                      const shown = targetExpression({
                        mood: t.stateAfter,
                        awkwardness: t.awkwardness,
                        outcome: t.outcome,
                        beat: beatFor(t),
                        expressiveness: expressivenessFor(character.difficulty),
                      });
                      const label = `What their face showed: ${describeFace(character.name.replace(/^Dr\.\s*/, "").split(" ")[0], shown.state)}`;
                      return (
                        <span title={label} className="shrink-0">
                          <FaceSvg look={lookFor(character.id)} expression={shown.expression} size={28} label={label} />
                        </span>
                      );
                    })()}
                    {t.move && (
                      <span className="rounded-md border border-zinc-700 bg-zinc-950 px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                        {t.move}
                      </span>
                    )}
                    <span className="truncate text-xs text-zinc-300">
                      {t.userMessage}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 font-mono text-xs">
                    <span className="hidden text-[11px] text-zinc-400 sm:inline">
                      {t.stance} → {t.characterAction}
                    </span>
                    <span
                      className={`font-semibold ${
                        t.payoffDelta >= 0
                          ? "text-emerald-400"
                          : "text-rose-400"
                      }`}
                    >
                      {t.payoffAfter.toFixed(1)} (
                      {t.payoffDelta >= 0 ? "+" : ""}
                      {t.payoffDelta.toFixed(1)})
                    </span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-zinc-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-zinc-400" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="space-y-3 border-t border-zinc-800/80 bg-zinc-950/60 px-4 py-3.5 text-xs">
                    <div className="grid gap-3 md:grid-cols-2">
                      <div>
                        <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                          You said
                        </p>
                        <p className="mt-1 text-zinc-200">{t.userMessage}</p>
                      </div>
                      <div>
                        <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                          {character.name} replied ({t.characterAction})
                        </p>
                        <p className="mt-1 text-zinc-300">{t.characterReply}</p>
                      </div>
                    </div>

                    {t.judgeReason && (
                      <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-2.5">
                        <span className="font-medium text-zinc-200">
                          Evaluation:{" "}
                        </span>
                        <span className="text-zinc-300">{t.judgeReason}</span>
                        {t.coachingTip && (
                          <p className="mt-1 text-violet-300">
                            Tip: {t.coachingTip}
                          </p>
                        )}
                      </div>
                    )}

                    {t.negotiation && (
                      <p className="text-zinc-400">
                        <span className="font-medium text-zinc-300">
                          {t.negotiation.decision === "COUNTER"
                            ? "Their offer: "
                            : t.negotiation.decision === "WALK"
                              ? "Offer withdrawn"
                              : "Terms: "}
                        </span>
                        {t.negotiation.decision !== "WALK" && t.negotiation.termsText}
                      </p>
                    )}
                    {(t.timing || t.delivery) && (
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-zinc-400">
                        {t.timing && (
                          <span className={t.timing.silenceLevel === "none" ? "" : t.timing.silenceLevel === "awkward" ? "text-amber-300" : "text-rose-300"}>
                            {t.timing.mode === "voice" ? "Spoke" : "Typed"} after{" "}
                            {(t.timing.silentMs / 1000).toFixed(1)}s of silence
                            {t.timing.silenceLevel === "awkward" ? " (awkward)" : t.timing.silenceLevel === "long" ? " (long)" : ""}
                          </span>
                        )}
                        {t.delivery && t.delivery.wpm > 0 && <span>{Math.round(t.delivery.wpm)} words/min</span>}
                        {t.awkwardness !== undefined && <span>Awkwardness {t.awkwardness}</span>}
                      </div>
                    )}
                    {t.deliveryNotes && t.deliveryNotes.length > 0 && (
                      <ul className="list-disc pl-5 text-zinc-400">
                        {t.deliveryNotes.map((n, i) => (
                          <li key={i}>{n}</li>
                        ))}
                      </ul>
                    )}
                    {t.fractureType && (
                      <p className="text-rose-300">
                        {t.fractureType === "integrity"
                          ? "Integrity breach: trust rebuilds slowly and never fully returns this session."
                          : "Competence slip: own it and fix it to repair trust quickly."}
                      </p>
                    )}

                    <BehaviourChips behaviours={t.behaviours} />
                    <TryInstead text={t.betterReply} />
                    {onRetryFromTurn && (
                      <button
                        type="button"
                        onClick={() => onRetryFromTurn(t.turnNumber)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-200 transition hover:bg-violet-500/20"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Retry from this turn
                      </button>
                    )}

                    {/* Exact Game-Theory Rule Trace */}
                    {t.ruleTrace.length > 0 && (
                      <div>
                        <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                          Engine Rules Fired
                        </p>
                        <ul className="mt-1.5 space-y-1 font-mono text-[11px] text-zinc-400">
                          {t.ruleTrace.map((rule, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="text-violet-400">•</span>
                              <span>{rule}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex justify-center pt-2">
        <Link
          href="/"
          className="text-xs font-medium text-zinc-400 underline-offset-4 transition hover:text-zinc-200 hover:underline"
        >
          ← Choose another scenario or character
        </Link>
      </div>
    </div>
  );
}
