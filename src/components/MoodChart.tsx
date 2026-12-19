"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  GameTheoryConfig,
  MoodAxis,
  TurningPoint,
  TurnRecord,
} from "@/lib/types";

interface MoodChartProps {
  turns: TurnRecord[];
  thresholds: Pick<GameTheoryConfig, "winThreshold" | "reservationValue">;
  axisLabels?: Partial<Record<MoodAxis, string>>;
  turningPoints: TurningPoint[];
  selectedTurn: number | null;
  onSelectTurn: (turnNumber: number) => void;
}

interface ChartDatum {
  turnNumber: number;
  label: string;
  trust: number;
  patience: number;
  interest: number;
  payoff: number;
  payoffDelta: number;
  move?: string;
  awkwardness: number;
}

function CustomTooltip({
  active,
  payload,
  axisLabels,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartDatum }>;
  axisLabels: Record<MoodAxis, string>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0].payload;

  return (
    <div className="rounded-xl border border-zinc-700 bg-zinc-950/95 p-3 text-xs shadow-xl">
      <div className="flex items-center justify-between gap-4 border-b border-zinc-800 pb-1.5">
        <span className="font-semibold text-zinc-100">
          {d.turnNumber === 0 ? "Start (Turn 0)" : `Turn ${d.turnNumber}`}
        </span>
        {d.move && (
          <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
            {d.move}
          </span>
        )}
      </div>
      <div className="mt-2 space-y-1">
        <div className="flex items-center justify-between gap-5">
          <span className="text-emerald-400">{axisLabels.trust}</span>
          <span className="font-mono font-medium text-zinc-100">{d.trust}</span>
        </div>
        <div className="flex items-center justify-between gap-5">
          <span className="text-amber-400">{axisLabels.patience}</span>
          <span className="font-mono font-medium text-zinc-100">
            {d.patience}
          </span>
        </div>
        <div className="flex items-center justify-between gap-5">
          <span className="text-sky-400">{axisLabels.interest}</span>
          <span className="font-mono font-medium text-zinc-100">
            {d.interest}
          </span>
        </div>
        {d.awkwardness > 0 && (
          <div className="flex items-center justify-between gap-5">
            <span className="text-rose-300">Awkwardness</span>
            <span className="font-mono font-medium text-zinc-100">{d.awkwardness}</span>
          </div>
        )}
        <div className="mt-1 flex items-center justify-between gap-5 border-t border-zinc-800 pt-1">
          <span className="text-violet-300">Willingness</span>
          <span className="font-mono font-semibold text-violet-200">
            {d.payoff.toFixed(1)}
            {d.turnNumber > 0 && (
              <span
                className={`ml-1.5 text-[11px] ${
                  d.payoffDelta >= 0 ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                ({d.payoffDelta >= 0 ? "+" : ""}
                {d.payoffDelta.toFixed(1)})
              </span>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}

export function MoodChart({
  turns,
  thresholds,
  axisLabels,
  turningPoints,
  selectedTurn,
  onSelectTurn,
}: MoodChartProps) {
  const labels: Record<MoodAxis, string> = {
    trust: axisLabels?.trust ?? "Trust",
    patience: axisLabels?.patience ?? "Patience",
    interest: axisLabels?.interest ?? "Interest",
  };

  const data: ChartDatum[] = turns.map((t) => ({
    turnNumber: t.turnNumber,
    label: t.turnNumber === 0 ? "Start" : `T${t.turnNumber}`,
    trust: t.stateAfter.trust,
    patience: t.stateAfter.patience,
    interest: t.stateAfter.interest,
    payoff: t.payoffAfter,
    payoffDelta: t.payoffDelta,
    move: t.move,
    awkwardness: t.awkwardness ?? 0,
  }));
  const hasAwkwardness = turns.some((t) => (t.awkwardness ?? 0) > 0);

  const tpColor = (kind: TurningPoint["kind"]) => {
    if (kind === "BREAKTHROUGH" || kind === "RECOVERY") return "#10b981";
    if (kind === "FRACTURE" || kind === "MISSTEP") return "#f43f5e";
    return "#a78bfa";
  };

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">
            Hidden Mood & Willingness
          </h2>
          <p className="text-xs text-zinc-400">
            Click any highlighted turning point or turn below to inspect the
            exact math.
          </p>
        </div>

        {/* Clean Legend */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            {labels.trust}
          </span>
          <span className="inline-flex items-center gap-1.5 text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            {labels.patience}
          </span>
          <span className="inline-flex items-center gap-1.5 text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-sky-400" />
            {labels.interest}
          </span>
          <span className="inline-flex items-center gap-1.5 text-violet-300">
            <span className="h-0.5 w-3.5 border-t-2 border-dashed border-violet-400" />
            Willingness
          </span>
          {hasAwkwardness && (
            <span className="inline-flex items-center gap-1.5 text-rose-300">
              <span className="h-0.5 w-3.5 border-t-2 border-dotted border-rose-400" />
              Awkwardness
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 h-[310px] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 12, right: 16, left: -12, bottom: 4 }}
            onClick={(state) => {
              const idx =
                typeof state?.activeTooltipIndex === "number"
                  ? state.activeTooltipIndex
                  : -1;
              if (idx > 0 && data[idx]) {
                onSelectTurn(data[idx].turnNumber);
              }
            }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
            <XAxis
              dataKey="label"
              stroke="#71717a"
              tick={{ fill: "#a1a1aa", fontSize: 12 }}
            />
            <YAxis
              domain={[0, 100]}
              stroke="#71717a"
              tick={{ fill: "#a1a1aa", fontSize: 12 }}
            />
            <Tooltip content={<CustomTooltip axisLabels={labels} />} />

            {/* Game-Theory Thresholds */}
            <ReferenceLine
              y={thresholds.winThreshold}
              stroke="#10b981"
              strokeDasharray="4 4"
              strokeOpacity={0.55}
              label={{
                value: `Win (${thresholds.winThreshold})`,
                position: "insideTopRight",
                fill: "#34d399",
                fontSize: 11,
              }}
            />
            <ReferenceLine
              y={thresholds.reservationValue}
              stroke="#f43f5e"
              strokeDasharray="4 4"
              strokeOpacity={0.65}
              label={{
                value: `Walk-away (${thresholds.reservationValue})`,
                position: "insideBottomRight",
                fill: "#fb7185",
                fontSize: 11,
              }}
            />

            {/* 3 Mood Dimensions */}
            <Line
              type="monotone"
              dataKey="trust"
              name={labels.trust}
              stroke="#10b981"
              strokeWidth={2.2}
              dot={{ r: 3.5, fill: "#10b981" }}
              activeDot={{ r: 5 }}
            />
            <Line
              type="monotone"
              dataKey="patience"
              name={labels.patience}
              stroke="#f59e0b"
              strokeWidth={2.2}
              dot={{ r: 3.5, fill: "#f59e0b" }}
              activeDot={{ r: 5 }}
            />
            <Line
              type="monotone"
              dataKey="interest"
              name={labels.interest}
              stroke="#38bdf8"
              strokeWidth={2.2}
              dot={{ r: 3.5, fill: "#38bdf8" }}
              activeDot={{ r: 5 }}
            />

            {hasAwkwardness && (
              <Line
                type="monotone"
                dataKey="awkwardness"
                name="Awkwardness"
                stroke="#fb7185"
                strokeWidth={1.8}
                strokeDasharray="2 4"
                dot={false}
                activeDot={{ r: 4 }}
              />
            )}

            {/* Willingness index curve */}
            <Line
              type="monotone"
              dataKey="payoff"
              name="Willingness"
              stroke="#a78bfa"
              strokeWidth={2.6}
              strokeDasharray="6 3"
              dot={{ r: 3.5, fill: "#a78bfa" }}
              activeDot={{ r: 6 }}
            />

            {/* Highlighted Turning-Point Dots on the Payoff Curve */}
            {turningPoints.map((tp) => {
              const point = data.find((d) => d.turnNumber === tp.turnNumber);
              if (!point) return null;
              const isSelected = selectedTurn === tp.turnNumber;
              return (
                <ReferenceDot
                  key={tp.turnNumber}
                  x={point.label}
                  y={point.payoff}
                  r={isSelected ? 8 : 6.5}
                  fill={tpColor(tp.kind)}
                  stroke="#09090b"
                  strokeWidth={2}
                />
              );
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
