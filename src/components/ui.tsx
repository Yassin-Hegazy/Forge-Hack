/**
 * Shared pop UI pieces. Situation colours come from the data-sit attribute
 * (see globals.css), so any child can use var(--sit), var(--sit-tint) and
 * var(--sit-text).
 */
import type { OutcomeStatus, ScenarioCategory } from "@/lib/types";

export const SITUATION_LABELS: Record<ScenarioCategory, string> = {
  negotiation: "Negotiation",
  interview: "Job interview",
  social: "Meeting someone new",
  conflict: "Hard conversation",
  networking: "Networking",
};

/** Pill in the situation's colour. Sets data-sit itself, so it works anywhere. */
export function SituationChip({ category, className = "" }: { category: ScenarioCategory; className?: string }) {
  return (
    <span data-sit={category} className={`pop-chip bg-[var(--sit-tint)] text-ink ${className}`}>
      {SITUATION_LABELS[category]}
    </span>
  );
}

const DIFFICULTY_FILL: Record<string, string> = {
  Easy: "bg-good-tint",
  Medium: "bg-warn-tint",
  Hard: "bg-bad-tint",
};

export function DifficultyChip({ difficulty }: { difficulty: string }) {
  return <span className={`pop-chip ${DIFFICULTY_FILL[difficulty] ?? "bg-cream"} text-ink`}>{difficulty}</span>;
}

const OUTCOME_STYLE: Record<OutcomeStatus, { fill: string; label: string }> = {
  STRONG_WIN: { fill: "bg-good-tint", label: "Strong win" },
  WIN: { fill: "bg-good-tint", label: "Win" },
  PARTIAL: { fill: "bg-warn-tint", label: "Partial" },
  LOSS: { fill: "bg-bad-tint", label: "Loss" },
  ONGOING: { fill: "bg-cream", label: "In progress" },
};

export function OutcomePill({ outcome, label }: { outcome: OutcomeStatus; label?: string }) {
  const s = OUTCOME_STYLE[outcome];
  return <span className={`pop-chip ${s.fill} text-ink`}>{label ?? s.label}</span>;
}
