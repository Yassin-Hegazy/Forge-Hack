"use client";

import type { ScoredBehaviour } from "@/lib/types";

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
      ? "border-zinc-700 bg-zinc-900 text-zinc-500 line-through"
      : b.polarity === "positive"
        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
        : b.polarity === "negative"
          ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
          : "border-zinc-700 bg-zinc-900 text-zinc-300";
    const title = !b.credited
      ? "Noticed, but not credited: no exact quote from your message backed it up"
      : b.quote
        ? `“${b.quote}”`
        : undefined;
    return (
      <span
        key={`${b.id}-${i}`}
        title={title}
        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] ${style}`}
      >
        {b.label}
        {b.level === 2 && b.credited ? " ×2" : ""}
      </span>
    );
  };

  return (
    <div className="space-y-1.5">
      {landed.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
            What landed
          </span>
          {landed.map(chip)}
        </div>
      )}
      {cost.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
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
    <div className="rounded-lg border border-violet-500/30 bg-violet-500/10 p-2.5 text-xs">
      <span className="font-semibold text-violet-200">Try this instead: </span>
      <span className="text-violet-100">&ldquo;{text}&rdquo;</span>
    </div>
  );
}
