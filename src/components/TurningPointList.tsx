"use client";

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
    border: "border-emerald-500/35",
    badge: "bg-emerald-500/15 text-emerald-300",
    icon: ArrowUpRight,
  },
  RECOVERY: {
    border: "border-teal-500/35",
    badge: "bg-teal-500/15 text-teal-300",
    icon: HeartHandshake,
  },
  MISSTEP: {
    border: "border-rose-500/35",
    badge: "bg-rose-500/15 text-rose-300",
    icon: ArrowDownRight,
  },
  FRACTURE: {
    border: "border-rose-500/45",
    badge: "bg-rose-500/20 text-rose-200",
    icon: AlertOctagon,
  },
  DECISIVE: {
    border: "border-violet-500/40",
    badge: "bg-violet-500/15 text-violet-300",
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
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 text-sm text-zinc-400">
        No major willingness swings were detected yet. Play a few more turns to see
        turning points highlighted here.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <h2 className="text-base font-semibold text-zinc-100">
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
              className={`w-full rounded-2xl border bg-zinc-900/60 p-4 text-left transition ${style.border} ${
                isSelected
                  ? "ring-2 ring-violet-500/70"
                  : "hover:bg-zinc-900/90"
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
                  <span className="font-mono text-xs text-zinc-400">
                    Turn {tp.turnNumber}
                  </span>
                </div>
                <span
                  className={`font-mono text-xs font-semibold ${
                    tp.payoffDelta >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {tp.payoffDelta >= 0 ? "+" : ""}
                  {tp.payoffDelta.toFixed(1)}
                </span>
              </div>

              <blockquote className="mt-3 rounded-xl border border-zinc-800/90 bg-zinc-950/70 px-3 py-2 text-xs italic text-zinc-200">
                &ldquo;{tp.userMessage}&rdquo;
              </blockquote>

              {/* Axis Delta Pills */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                {tp.move && (
                  <span className="rounded bg-zinc-800 px-2 py-0.5 text-zinc-300">
                    {tp.move}
                  </span>
                )}
                <span
                  className={`rounded px-2 py-0.5 ${
                    tp.effectiveDeltas.trust >= 0
                      ? "bg-emerald-500/10 text-emerald-300"
                      : "bg-rose-500/10 text-rose-300"
                  }`}
                >
                  {labels.trust} {formatDelta(tp.effectiveDeltas.trust)}
                </span>
                <span
                  className={`rounded px-2 py-0.5 ${
                    tp.effectiveDeltas.patience >= 0
                      ? "bg-amber-500/10 text-amber-300"
                      : "bg-rose-500/10 text-rose-300"
                  }`}
                >
                  {labels.patience} {formatDelta(tp.effectiveDeltas.patience)}
                </span>
                <span
                  className={`rounded px-2 py-0.5 ${
                    tp.effectiveDeltas.interest >= 0
                      ? "bg-sky-500/10 text-sky-300"
                      : "bg-rose-500/10 text-rose-300"
                  }`}
                >
                  {labels.interest} {formatDelta(tp.effectiveDeltas.interest)}
                </span>
              </div>

              {tp.judgeReason && (
                <p className="mt-2.5 text-xs text-zinc-300">{tp.judgeReason}</p>
              )}

              {tp.coachingTip && (
                <div className="mt-2.5 flex items-start gap-1.5 text-xs text-violet-300">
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
