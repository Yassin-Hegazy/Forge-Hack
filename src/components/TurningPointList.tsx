"use client";

import { isSilenceText } from "@/lib/turnText";
import {
  AlertOctagon,
  ArrowDownRight,
  ArrowUpRight,
  Award,
  HeartHandshake,
  Lightbulb,
} from "lucide-react";
import type { MoodAxis, TurningPoint } from "@/lib/types";
import { TryInstead } from "./BehaviourChips";

interface TurningPointListProps {
  turningPoints: TurningPoint[];
  axisLabels?: Partial<Record<MoodAxis, string>>;
  selectedTurn: number | null;
  onSelectTurn: (turnNumber: number) => void;
}

const KIND_STYLES: Record<
  TurningPoint["kind"],
  { border: string; badge: string; icon: typeof ArrowUpRight }
> = {
  BREAKTHROUGH: {
    border: "border-ink",
    badge: "bg-good-tint text-ink",
    icon: ArrowUpRight,
  },
  RECOVERY: {
    border: "border-ink",
    badge: "bg-good-tint text-ink",
    icon: HeartHandshake,
  },
  MISSTEP: {
    border: "border-ink",
    badge: "bg-bad-tint text-ink",
    icon: ArrowDownRight,
  },
  FRACTURE: {
    border: "border-ink",
    badge: "bg-bad-tint text-ink",
    icon: AlertOctagon,
  },
  DECISIVE: {
    border: "border-ink",
    badge: "bg-info-tint text-ink",
    icon: Award,
  },
};

function formatDelta(n: number) {
  return n > 0 ? `+${n}` : `${n}`;
}

export function TurningPointList({
  turningPoints,
  axisLabels,
  selectedTurn,
  onSelectTurn,
}: TurningPointListProps) {
  const labels: Record<MoodAxis, string> = {
    trust: axisLabels?.trust ?? "Trust",
    patience: axisLabels?.patience ?? "Patience",
    interest: axisLabels?.interest ?? "Interest",
  };

  if (turningPoints.length === 0) {
    return (
      <div className="pop-card p-5 text-sm text-muted">
        No major willingness swings were detected yet. Play a few more turns to see
        turning points highlighted here.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <h2 className="text-base font-semibold text-ink">
        Key Turning Points
      </h2>
      <div className="grid gap-3 md:grid-cols-2">
        {turningPoints.map((tp) => {
          const style = KIND_STYLES[tp.kind];
          const Icon = style.icon;
          const isSelected = selectedTurn === tp.turnNumber;

          return (
            <button
              key={tp.turnNumber}
              type="button"
              onClick={() => onSelectTurn(tp.turnNumber)}
              className={`w-full rounded-[20px] border-2 border-ink bg-white p-4 text-left transition ${
                isSelected ? "shadow-[5px_5px_0_var(--sit)]" : "shadow-[3px_3px_0_#111] hover:bg-cream"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${style.badge}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tp.badge}
                  </span>
                  <span className="font-mono text-xs text-muted">
                    Turn {tp.turnNumber}
                  </span>
                </div>
                <span
                  className={`font-mono text-xs font-semibold ${
                    tp.payoffDelta >= 0 ? "text-good-text" : "text-bad-text"
                  }`}
                >
                  {tp.payoffDelta >= 0 ? "+" : ""}
                  {tp.payoffDelta.toFixed(1)}
                </span>
              </div>

              <blockquote className="mt-3 rounded-2xl border-2 border-ink bg-paper px-3 py-2 text-xs italic text-ink">
                {isSilenceText(tp.userMessage) ? tp.userMessage : <>&ldquo;{tp.userMessage}&rdquo;</>}
              </blockquote>

              {/* Axis Delta Pills */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                {tp.move && (
                  <span className="rounded bg-cream px-2 py-0.5 text-ink-2">
                    {tp.move}
                  </span>
                )}
                <span
                  className={`rounded px-2 py-0.5 ${
                    tp.effectiveDeltas.trust >= 0
                      ? "bg-good-tint text-good-text"
                      : "bg-bad-tint text-bad-text"
                  }`}
                >
                  {labels.trust} {formatDelta(tp.effectiveDeltas.trust)}
                </span>
                <span
                  className={`rounded px-2 py-0.5 ${
                    tp.effectiveDeltas.patience >= 0
                      ? "bg-warn-tint text-warn-text"
                      : "bg-bad-tint text-bad-text"
                  }`}
                >
                  {labels.patience} {formatDelta(tp.effectiveDeltas.patience)}
                </span>
                <span
                  className={`rounded px-2 py-0.5 ${
                    tp.effectiveDeltas.interest >= 0
                      ? "bg-sky-tint text-sky-text"
                      : "bg-bad-tint text-bad-text"
                  }`}
                >
                  {labels.interest} {formatDelta(tp.effectiveDeltas.interest)}
                </span>
              </div>

              {tp.judgeReason && (
                <p className="mt-2.5 text-xs text-ink-2">{tp.judgeReason}</p>
              )}

              {tp.coachingTip && (
                <div className="mt-2.5 flex items-start gap-1.5 text-xs font-medium text-ink">
                  <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{tp.coachingTip}</span>
                </div>
              )}

              {tp.betterReply && tp.kind !== "BREAKTHROUGH" && tp.kind !== "RECOVERY" && (
                <div className="mt-2.5">
                  <TryInstead text={tp.betterReply} />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
