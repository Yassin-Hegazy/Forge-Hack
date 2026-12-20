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
    <div className="rounded-xl border-2 border-ink bg-white p-3 text-xs shadow-pop">
      <div className="flex items-center justify-between gap-4 border-b border-ink pb-1.5">
        <span className="font-semibold text-ink">
          {d.turnNumber === 0 ? "Start (Turn 0)" : `Turn ${d.turnNumber}`}
        </span>
        {d.move && (
          <span className="rounded bg-cream px-1.5 py-0.5 font-mono text-[10px] text-ink-2">
            {d.move}
          </span>
        )}
      </div>
      <div className="mt-2 space-y-1">
        <div className="flex items-center justify-between gap-5">
          <span className="text-good-text">{axisLabels.trust}</span>
          <span className="font-mono font-medium text-ink">{d.trust}</span>
        </div>
        <div className="flex items-center justify-between gap-5">
          <span className="text-warn-text">{axisLabels.patience}</span>
          <span className="font-mono font-medium text-ink">
            {d.patience}
          </span>
        </div>
        <div className="flex items-center justify-between gap-5">
          <span className="text-sky-text">{axisLabels.interest}</span>
          <span className="font-mono font-medium text-ink">
            {d.interest}
          </span>
        </div>
        {d.awkwardness > 0 && (
          <div className="flex items-center justify-between gap-5">
            <span className="text-bad-text">Awkwardness</span>
            <span className="font-mono font-medium text-ink">{d.awkwardness}</span>
          </div>
        )}
        <div className="mt-1 flex items-center justify-between gap-5 border-t border-ink pt-1">
          <span className="text-info-text">Willingness</span>
          <span className="font-mono font-semibold text-info-text">
            {d.payoff.toFixed(1)}
            {d.turnNumber > 0 && (
              <span
                className={`ml-1.5 text-[11px] ${
                  d.payoffDelta >= 0 ? "text-good-text" : "text-bad-text"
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
    if (kind === "BREAKTHROUGH" || kind === "RECOVERY") return "#10A36B";
    if (kind === "FRACTURE" || kind === "MISSTEP") return "#F2613F";
    return "#2F5BFF";
  };

  return (
    <div className="pop-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">
            Hidden Mood & Willingness
          </h2>
          <p className="text-xs text-muted">
            Click any highlighted turning point or turn below to inspect the
            exact math.
          </p>
        </div>

        {/* Clean Legend */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-ink-2">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-ink bg-good" />
            {labels.trust}
          </span>
          <span className="inline-flex items-center gap-1.5 text-ink-2">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-ink bg-warn" />
            {labels.patience}
          </span>
          <span className="inline-flex items-center gap-1.5 text-ink-2">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-ink bg-info" />
            {labels.interest}
          </span>
          <span className="inline-flex items-center gap-1.5 text-ink-2">
            <span className="h-0.5 w-3.5 border-t-2 border-dashed border-ink" />
            Willingness
          </span>
          {hasAwkwardness && (
            <span className="inline-flex items-center gap-1.5 text-bad-text">
              <span className="h-0.5 w-3.5 border-t-2 border-dotted border-bad" />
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
            <CartesianGrid strokeDasharray="3 3" stroke="#11111122" />
            <XAxis
              dataKey="label"
              stroke="#111111"
              strokeWidth={2}
              tick={{ fill: "#2b2b2b", fontSize: 12, fontWeight: 600 }}
            />
            <YAxis
              domain={[0, 100]}
              stroke="#111111"
              strokeWidth={2}
              tick={{ fill: "#2b2b2b", fontSize: 12, fontWeight: 600 }}
            />
            <Tooltip content={<CustomTooltip axisLabels={labels} />} />

            {/* Game-Theory Thresholds */}
            <ReferenceLine
              y={thresholds.winThreshold}
              stroke="#10A36B"
              strokeWidth={2}
              strokeDasharray="6 4"
              label={{
                value: `Win (${thresholds.winThreshold})`,
                position: "insideTopRight",
                fill: "#0b6b47",
                fontWeight: 600,
                fontSize: 11,
              }}
            />
            <ReferenceLine
              y={thresholds.reservationValue}
              stroke="#F2613F"
              strokeWidth={2}
              strokeDasharray="6 4"
              label={{
                value: `Walk-away (${thresholds.reservationValue})`,
                position: "insideBottomRight",
                fill: "#a52a14",
                fontWeight: 600,
                fontSize: 11,
              }}
            />

            {/* 3 Mood Dimensions */}
            <Line
              type="monotone"
              dataKey="trust"
              name={labels.trust}
              stroke="#10A36B"
              strokeWidth={3}
              dot={{ r: 4, fill: "#10A36B", stroke: "#111", strokeWidth: 2 }}
              activeDot={{ r: 5 }}
            />
            <Line
              type="monotone"
              dataKey="patience"
              name={labels.patience}
              stroke="#E0A800"
              strokeWidth={3}
              dot={{ r: 4, fill: "#E0A800", stroke: "#111", strokeWidth: 2 }}
              activeDot={{ r: 5 }}
            />
            <Line
              type="monotone"
              dataKey="interest"
              name={labels.interest}
              stroke="#2F5BFF"
              strokeWidth={3}
              dot={{ r: 4, fill: "#2F5BFF", stroke: "#111", strokeWidth: 2 }}
              activeDot={{ r: 5 }}
            />

            {hasAwkwardness && (
              <Line
                type="monotone"
                dataKey="awkwardness"
                name="Awkwardness"
                stroke="#F2613F"
                strokeWidth={2.2}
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
              stroke="#111111"
              strokeWidth={3.2}
              strokeDasharray="7 4"
              dot={{ r: 4, fill: "#fff", stroke: "#111", strokeWidth: 2 }}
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
                  stroke="#111111"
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
