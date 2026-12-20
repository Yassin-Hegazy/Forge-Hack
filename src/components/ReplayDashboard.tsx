"use client";

import { saidText } from "@/lib/turnText";
import { exportSession } from "@/lib/validation/export";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  Download,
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
import { beatFor, describeFace, targetExpression } from "@/lib/face/expression";
import { faceExpressiveness } from "@/data/ob/personality";
import { lookFor } from "@/lib/face/looks";
import { TurningPointList } from "./TurningPointList";
import { OBLensPanel } from "./OBLensPanel";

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
    style: "bg-good-tint text-ink",
    accent: "text-good-text",
  },
  WIN: {
    badge: "Won Them Over",
    style: "bg-good-tint text-ink",
    accent: "text-good-text",
  },
  PARTIAL: {
    badge: "Partial / Stalemate",
    style: "bg-warn-tint text-ink",
    accent: "text-warn-text",
  },
  LOSS: {
    badge: "Walk-Away / Loss",
    style: "bg-bad-tint text-ink",
    accent: "text-bad-text",
  },
  ONGOING: {
    badge: "Early Review",
    style: "bg-cream text-ink",
    accent: "text-ink",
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
        <section className="pop-card p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className={`pop-chip px-3 py-1 text-xs ${outcomeMeta.style}`}>
                <Sparkles className="h-3.5 w-3.5" />
                {outcomeMeta.badge}
              </span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink">
                {outcomeLabel ?? `${scenario.title} — Session Debrief`}
              </h1>
            </div>
            <button
              type="button"
              onClick={onBackToChat}
              className="pop-btn pop-btn-secondary px-4 py-2 text-xs"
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
      <section className="pop-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`pop-chip px-3 py-1 text-xs ${outcomeMeta.style}`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {outcomeMeta.badge}
              </span>
              <span className="text-xs text-muted">
                {character.avatarEmoji} {character.name} • {summary.totalTurns}{" "}
                {summary.totalTurns === 1 ? "turn" : "turns"}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink">
              {outcomeLabel ?? `${scenario.title} — Session Debrief`}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">
              {summary.headlineInsight}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onBackToChat}
              className="pop-btn pop-btn-secondary px-4 py-2 text-xs"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              View Chat
            </button>
            <button
              type="button"
              onClick={() => {
                const data = exportSession({
                  scenarioId: scenario.id,
                  characterId: character.id,
                  openingMessage: character.openingMessage,
                  outcome,
                  turns,
                });
                const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
                const a = document.createElement("a");
                a.href = url;
                a.download = `actakt-session-${character.id}-${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="pop-btn pop-btn-secondary px-4 py-2 text-xs"
              title="Download this session for the human validation study (no hidden limits are included)"
            >
              <Download className="h-3.5 w-3.5" />
              Download session
            </button>
            <button
              type="button"
              onClick={onRetry}
              className="pop-btn pop-btn-primary px-4 py-2 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Practice Again
            </button>
          </div>
        </div>

        {/* Summary Metric Tiles */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border-2 border-ink bg-[var(--sit-tint)] p-3.5">
            <p className="text-xs font-semibold text-ink-2">
              Final Willingness
            </p>
            <p className={`mt-1 font-mono text-xl font-bold ${outcomeMeta.accent}`}>
              {summary.finalPayoff.toFixed(1)}
              <span className="ml-1 text-xs font-normal text-muted-2">
                / 100
              </span>
            </p>
            <p className="mt-0.5 text-[11px] text-muted">
              Net {summary.netPayoffChange >= 0 ? "+" : ""}
              {summary.netPayoffChange.toFixed(1)} from start
            </p>
          </div>

          <div className="rounded-2xl border-2 border-ink bg-[var(--sit-tint)] p-3.5">
            <p className="text-xs font-semibold text-ink-2">
              Peak / Low Willingness
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-ink">
              {summary.peakPayoff.toFixed(1)}{" "}
              <span className="text-sm font-normal text-muted-2">/</span>{" "}
              <span className="text-muted">
                {summary.lowestPayoff.toFixed(1)}
              </span>
            </p>
            <p className="mt-0.5 text-[11px] text-muted">
              Walk-away line: {character.replayThresholds.reservationValue}
            </p>
          </div>

          <div className="rounded-2xl border-2 border-ink bg-[var(--sit-tint)] p-3.5">
            <p className="text-xs font-semibold text-ink-2">
              Strongest / Weakest
            </p>
            <p className="mt-1 text-sm font-semibold text-ink">
              {axisLabels[summary.strongestAxis]}
              <span className="mx-1.5 text-muted-2">/</span>
              <span className="text-muted">
                {axisLabels[summary.weakestAxis]}
              </span>
            </p>
            <p className="mt-1 text-[11px] text-muted">
              Main lever to watch next run
            </p>
          </div>

          <div className="rounded-2xl border-2 border-ink bg-[var(--sit-tint)] p-3.5">
            <p className="text-xs font-semibold text-ink-2">
              Top Tactic
            </p>
            <p className="mt-1 font-mono text-base font-bold text-ink">
              {summary.mostUsedMove ?? "—"}
            </p>
            <p className="mt-1 text-[11px] text-muted">
              {summary.fractureCount} fracture
              {summary.fractureCount === 1 ? "" : "s"} • {summary.backfireCount}{" "}
              backfire{summary.backfireCount === 1 ? "" : "s"}
            </p>
          </div>
        </div>
        {lastNego && (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border-2 border-ink bg-[var(--sit-tint)] p-3.5">
              <p className="text-xs font-semibold text-ink-2">
                {lastNego.dealScore !== undefined ? "Deal value" : "Their current offer"}
              </p>
              {lastNego.dealScore !== undefined ? (
                <p className="mt-1 font-mono text-xl font-bold text-ink">
                  {`${Math.round(lastNego.dealScore * 100)}%`}
                  <span className="ml-1 text-xs font-normal text-muted-2">
                    of what was possible
                  </span>
                </p>
              ) : (
                <p className="mt-1 text-sm font-semibold text-ink">No deal yet</p>
              )}
              <p className="mt-0.5 text-[11px] text-muted">
                {lastNego.decision === "WALK"
                  ? "No deal: they walked away"
                  : lastNego.termsText}
              </p>
            </div>
            <div className="rounded-2xl border-2 border-ink bg-[var(--sit-tint)] p-3.5">
              <p className="text-xs font-semibold text-ink-2">
                Relationship
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-ink">
                {summary.finalPayoff.toFixed(0)}
                <span className="ml-1 text-xs font-normal text-muted-2">/ 100</span>
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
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

      <OBLensPanel scenario={scenario} character={character} turns={turns} prediction={prediction} />

      {/* Full Turn-by-Turn Engine Breakdown (with Expandable Game-Theory Rule Trace) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">
            Turn-by-Turn Game-Theory Breakdown
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-muted">
            <Cpu className="h-3.5 w-3.5" />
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
                className={`overflow-hidden rounded-2xl border-2 border-ink bg-white transition ${
                  isSelected ? "shadow-[4px_4px_0_var(--sit)]" : "shadow-[2px_2px_0_#111]"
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
                    <span className="rounded-md bg-cream px-2 py-0.5 font-mono text-xs font-semibold text-ink">
                      T{t.turnNumber}
                    </span>
                    {(() => {
                      const shown = targetExpression({
                        mood: t.stateAfter,
                        awkwardness: t.awkwardness,
                        outcome: t.outcome,
                        beat: beatFor(t),
                        expressiveness: faceExpressiveness(character.id, character.difficulty),
                      });
                      const label = `What their face showed: ${describeFace(character.name.replace(/^Dr\.\s*/, "").split(" ")[0], shown.state)}`;
                      return (
                        <span title={label} className="shrink-0">
                          <FaceSvg look={lookFor(character.id)} expression={shown.expression} size={28} label={label} />
                        </span>
                      );
                    })()}
                    {t.move && (
                      <span className="rounded-md border border-ink bg-paper px-2 py-0.5 font-mono text-[11px] text-ink-2">
                        {t.kind === "silence" ? "SILENCE" : t.move}
                      </span>
                    )}
                    <span className="truncate text-xs text-ink-2">
                      {saidText(t)}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 font-mono text-xs">
                    <span className="hidden text-[11px] text-muted sm:inline">
                      {t.stance} → {t.characterAction}
                    </span>
                    <span
                      className={`font-semibold ${
                        t.payoffDelta >= 0
                          ? "text-good-text"
                          : "text-bad-text"
                      }`}
                    >
                      {t.payoffAfter.toFixed(1)} (
                      {t.payoffDelta >= 0 ? "+" : ""}
                      {t.payoffDelta.toFixed(1)})
                    </span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-muted" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="space-y-3 border-t border-ink bg-paper px-4 py-3.5 text-xs">
                    <div className="grid gap-3 md:grid-cols-2">
                      <div>
                        <p className="text-xs font-semibold text-ink-2">
                          You said
                        </p>
                        <p className="mt-1 text-ink">{saidText(t)}</p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-ink-2">
                          {character.name} replied ({t.characterAction})
                        </p>
                        <p className="mt-1 text-ink-2">{t.characterReply}</p>
                      </div>
                    </div>

                    {t.judgeReason && (
                      <div className="rounded-2xl border-2 border-ink bg-white p-2.5">
                        <span className="font-medium text-ink">
                          Evaluation:{" "}
                        </span>
                        <span className="text-ink-2">{t.judgeReason}</span>
                        {t.coachingTip && (
                          <p className="mt-1 font-medium text-ink">
                            Tip: {t.coachingTip}
                          </p>
                        )}
                      </div>
                    )}

                    {t.negotiation && (
                      <p className="text-muted">
                        <span className="font-medium text-ink-2">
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
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted">
                        {t.timing && (
                          <span className={t.timing.silenceLevel === "none" ? "" : t.timing.silenceLevel === "awkward" ? "text-warn-text" : "text-bad-text"}>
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
                      <ul className="list-disc pl-5 text-muted">
                        {t.deliveryNotes.map((n, i) => (
                          <li key={i}>{n}</li>
                        ))}
                      </ul>
                    )}
                    {t.fractureType && (
                      <p className="text-bad-text">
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
                        className="pop-btn pop-btn-secondary px-3.5 py-1.5 text-xs"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Retry from this turn
                      </button>
                    )}

                    {/* Exact Game-Theory Rule Trace */}
                    {t.ruleTrace.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-ink-2">
                          Engine Rules Fired
                        </p>
                        <ul className="mt-1.5 space-y-1 font-mono text-[11px] text-muted">
                          {t.ruleTrace.map((rule, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="text-ink">•</span>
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
          className="text-xs font-medium text-muted underline-offset-4 transition hover:text-ink hover:underline"
        >
          ← Choose another scenario or character
        </Link>
      </div>
    </div>
  );
}
