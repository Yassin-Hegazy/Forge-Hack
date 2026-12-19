"use client";

import { useEffect, useState } from "react";
import { SILENCE_THRESHOLDS, type InputMode } from "@/lib/engine/conversationFlow";

/**
 * The silence you'd feel in a real conversation. Counts up (it's not a
 * deadline): nothing during reading time, then fills toward "long silence",
 * turning amber when it gets awkward and red when it's long.
 */
export function SilenceRing({
  startedAt,
  graceMs,
  mode,
  stopped,
}: {
  startedAt: number | null;
  graceMs: number;
  mode: InputMode;
  stopped: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt || stopped) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [startedAt, stopped]);

  if (!startedAt) return null;
  const t = SILENCE_THRESHOLDS[mode];
  const silent = stopped ? 0 : Math.max(0, now - startedAt - graceMs);
  const frac = Math.min(1, silent / t.long);
  const color = silent >= t.long ? "#f43f5e" : silent >= t.awkward ? "#f59e0b" : "#8b5cf6";
  const label =
    silent >= t.long ? "Long silence" : silent >= t.awkward ? "Getting awkward" : silent > 0 ? "Silence" : "Reading";
  const r = 15;
  const c = 2 * Math.PI * r;

  return (
    <div className="flex items-center gap-2 text-[11px] text-zinc-400" title="Time since their message, after reading time. Real conversations leave about 0.2s between turns; a 4s silence already feels awkward.">
      <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r={r} fill="none" stroke="#27272a" strokeWidth="3" />
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          strokeLinecap="round"
          transform="rotate(-90 18 18)"
        />
      </svg>
      <span className="hidden w-24 sm:inline" style={{ color: silent >= t.awkward ? color : undefined }}>
        {label}
        {silent > 0 && ` ${(silent / 1000).toFixed(0)}s`}
      </span>
    </div>
  );
}
