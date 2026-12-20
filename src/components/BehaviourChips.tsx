"use client";

import type { ScoredBehaviour } from "@/lib/types";
import { BEHAVIOUR_CONCEPT, OB_CONCEPTS, shortSource } from "@/data/ob/concepts";

/**
 * "What landed / what cost you": the behaviours the judge ticked for a turn.
 * Uncredited positives (no verifiable quote) are shown greyed out, so users
 * can see the judge noticed it but didn't count it.
 */
export function BehaviourChips({ behaviours }: { behaviours?: ScoredBehaviour[] }) {
  if (!behaviours || behaviours.length === 0) return null;

  const landed = behaviours.filter((b) => b.polarity === "positive");
  const cost = behaviours.filter((b) => b.polarity === "negative");
  const neutral = behaviours.filter((b) => b.polarity === "neutral");

  const chip = (b: ScoredBehaviour, i: number) => {
    const style = !b.credited
      ? "border-ink bg-white text-muted-2 line-through"
      : b.polarity === "positive"
        ? "border-ink bg-good-tint text-ink"
        : b.polarity === "negative"
          ? "border-ink bg-bad-tint text-ink"
          : "border-ink bg-white text-ink-2";
    const title = !b.credited
      ? "Noticed, but not credited: no exact quote from your message backed it up"
      : b.quote
        ? `“${b.quote}”`
        : undefined;
    return (
      <span
        key={`${b.id}-${i}`}
        title={title}
        className={`inline-flex items-center rounded-full border-2 px-2 py-0.5 text-[11px] font-medium ${style}`}
      >
        {b.label}
        {b.level === 2 && b.credited ? " ×2" : ""}
        {BEHAVIOUR_CONCEPT[b.id] && (
          <span className="ml-1 rounded border border-ink bg-white px-1 font-mono text-[10px] text-ink" title={`${OB_CONCEPTS[BEHAVIOUR_CONCEPT[b.id]!].term} (${OB_CONCEPTS[BEHAVIOUR_CONCEPT[b.id]!].source})`}>
            {shortSource(BEHAVIOUR_CONCEPT[b.id]!)}
          </span>
        )}
      </span>
    );
  };

  return (
    <div className="space-y-1.5">
      {landed.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-ink-2">
            What landed
          </span>
          {landed.map(chip)}
        </div>
      )}
      {cost.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-ink-2">
            What cost you
          </span>
          {cost.map(chip)}
        </div>
      )}
      {neutral.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">{neutral.map(chip)}</div>
      )}
    </div>
  );
}

/** The judge's rewrite of the user's message. */
export function TryInstead({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <div className="rounded-2xl border-2 border-ink bg-warn-tint p-3 text-xs shadow-[2px_2px_0_#111]">
      <span className="font-bold text-ink">Try this instead: </span>
      <span className="text-ink">&ldquo;{text}&rdquo;</span>
    </div>
  );
}
