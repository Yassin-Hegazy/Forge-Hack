"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  beatFor,
  describeFace,
  targetExpression,
  type BeatKind,
  type Expression,
  type IdleKind,
} from "@/lib/face/expression";
import { lookFor, type FaceLook } from "@/lib/face/looks";
import { faceExpressiveness } from "@/data/ob/personality";
import { silenceThresholds, type InputMode } from "@/lib/engine/conversationFlow";
import type { MoodState, OutcomeStatus, ScenarioCategory, TurnRecord } from "@/lib/types";

/** Darken (amt < 0) or lighten (amt > 0) a hex colour. */
function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v + 255 * amt)));
  const r = ch((n >> 16) & 255), g = ch((n >> 8) & 255), b = ch(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Sticker outline used on every shape. */
const INK = { stroke: "#111", strokeWidth: 2.4, strokeLinejoin: "round" as const };

/** Static drawing of a face for one expression (sticker style). */
export function FaceSvg({
  look,
  expression: e,
  size,
  label,
}: {
  look: FaceLook;
  expression: Expression;
  size: number;
  label?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const fx = e.gazeX * 1.6;
  const fy = e.gazeY * 1.1;

  // Brows
  const browY = 47 - e.brow * 3.5;
  const brow = (side: -1 | 1) => {
    const outerX = 60 + side * 19;
    const innerX = 60 + side * (7 - e.knit * 1.3);
    const asym = side === -1 ? -e.browAsym * 3 : e.browAsym * 1.4;
    const outerY = browY + asym;
    const innerY = browY + e.knit * 2.6 + asym;
    const midX = (outerX + innerX) / 2;
    const midY = (outerY + innerY) / 2 - 1.6;
    return `M${r1(outerX)} ${r1(outerY)} Q${r1(midX)} ${r1(midY)} ${r1(innerX)} ${r1(innerY)}`;
  };

  // Eyes
  const lid = Math.max(0.06, e.lid);
  const eyeRy = 3.9 * lid;
  const eye = (cx: number, id: string) => (
    <g>
      <clipPath id={id}>
        <ellipse cx={cx} cy={56} rx={5.6} ry={eyeRy} />
      </clipPath>
      <ellipse cx={cx} cy={56} rx={5.6} ry={eyeRy} fill="#fff" />
      <circle
        cx={r1(cx + e.gazeX * 2.4)}
        cy={r1(56 + e.gazeY * 1.7)}
        r={2.7}
        fill="#111"
        clipPath={`url(#${id})`}
      />
      <path
        d={`M${cx - 6} ${r1(56 - eyeRy * 0.2)} Q${cx} ${r1(56 - eyeRy - 1.2)} ${cx + 6} ${r1(56 - eyeRy * 0.2)}`}
        stroke="#111"
        strokeWidth={1.8}
        fill="none"
        strokeLinecap="round"
      />
    </g>
  );

  // Mouth
  const s = e.smile;
  const halfW = 8 + Math.max(0, s) * 2.2;
  const cornerY = 77 - s * 1.6;
  const ctrlY = 77 + s * 6.5;
  const mouth = `M${r1(60 - halfW)} ${r1(cornerY)} Q60 ${r1(ctrlY)} ${r1(60 + halfW)} ${r1(cornerY)}`;

  const hairBack = {
    long: "M28 58 C25 28 42 17 60 17 C78 17 95 28 92 58 L95 100 C88 104 80 101 78 96 L78 72 L42 72 L42 96 C40 101 32 104 25 100 Z",
    bob: "M28 58 C25 28 42 17 60 17 C78 17 95 28 92 58 L93 82 C87 86 80 84 79 80 L41 80 C40 84 33 86 27 82 Z",
  } as const;
  const hairFront: Record<FaceLook["hairStyle"], string> = {
    short: "M31 52 C29 29 44 20 60 20 C77 20 91 29 89 52 C85 40 76 33 60 33 C45 33 36 40 31 52 Z",
    buzz: "M32 46 C34 28 46 22 60 22 C74 22 86 28 88 46 C80 37 72 33 60 33 C48 33 40 37 32 46 Z",
    curly: "M30 52 C27 26 44 18 60 18 C77 18 93 26 90 52 C86 40 76 34 60 34 C45 34 35 40 30 52 Z",
    long: "M30 56 C29 30 44 20 60 20 C78 20 92 31 90 58 C83 43 70 36 56 38 C45 40 37 47 30 56 Z",
    bob: "M30 56 C29 30 44 20 60 20 C78 20 92 31 90 58 C83 43 70 36 56 38 C45 40 37 47 30 56 Z",
    bun: "M31 50 C30 29 44 21 60 21 C76 21 90 29 89 50 C84 39 75 33 60 33 C45 33 36 39 31 50 Z",
  };

  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <clipPath id={`frame-${uid}`}>
        <circle cx={60} cy={60} r={58} />
      </clipPath>
      <g clipPath={`url(#frame-${uid})`}>
        <circle cx={60} cy={60} r={58} style={{ fill: "var(--sit-tint, #f4efe4)" }} />
        <path d="M12 124 C14 100 34 91 60 91 C86 91 106 100 108 124 Z" fill={look.shirt} {...INK} />
        <g transform={`rotate(${r1(e.tilt)} 60 74)`}>
          <rect x={52} y={80} width={16} height={14} rx={4} fill={shade(look.skin, -0.08)} {...INK} />
          {(look.hairStyle === "long" || look.hairStyle === "bob") && (
            <path d={hairBack[look.hairStyle]} fill={look.hair} {...INK} />
          )}
          {look.hairStyle === "bun" && <circle cx={60} cy={19} r={10} fill={look.hair} {...INK} />}
          <ellipse cx={31} cy={59} rx={4} ry={6} fill={look.skin} {...INK} />
          <ellipse cx={89} cy={59} rx={4} ry={6} fill={look.skin} {...INK} />
          <ellipse cx={60} cy={56} rx={29} ry={33} fill={look.skin} {...INK} strokeWidth={3} />
          {look.beard && (
            <path
              d="M33 60 C35 82 47 90 60 90 C73 90 85 82 87 60 C83 71 74 79 60 79 C46 79 37 71 33 60 Z"
              fill={look.hair}
              {...INK}
            />
          )}
          <path d={hairFront[look.hairStyle]} fill={look.hair} {...INK} />
          {look.hairStyle === "curly" &&
            [34, 44, 54, 66, 76, 86].map((x, i) => (
              <circle key={x} cx={x} cy={i === 0 || i === 5 ? 34 : 24 - (i === 2 || i === 3 ? 3 : 0)} r={7} fill={look.hair} {...INK} />
            ))}
          <g transform={`translate(${r1(fx)} ${r1(fy)})`}>
            <path d={brow(-1)} stroke={look.hair} strokeWidth={2.6} fill="none" strokeLinecap="round" />
            <path d={brow(1)} stroke={look.hair} strokeWidth={2.6} fill="none" strokeLinecap="round" />
            {eye(48, `el-${uid}`)}
            {eye(72, `er-${uid}`)}
            {look.glasses && (
              <g stroke="#111" strokeWidth={2.2} fill="none">
                <rect x={40} y={50} width={16} height={12} rx={4} />
                <rect x={64} y={50} width={16} height={12} rx={4} />
                <path d="M56 55 Q60 53 64 55" />
              </g>
            )}
            <path d="M60 60 Q57.5 67 60 69.5 Q62 70 63.5 69" stroke="#111" strokeWidth={1.8} fill="none" strokeLinecap="round" />
            <path d={mouth} stroke={look.beard ? "#F3D2B3" : "#111"} strokeWidth={2.8} fill="none" strokeLinecap="round" />
          </g>
        </g>
      </g>
      <circle cx={60} cy={60} r={57} fill="none" stroke="#111" strokeWidth={3.5} />
    </svg>
  );
}

interface CharacterFaceProps {
  characterId: string;
  name: string;
  difficulty: "Easy" | "Medium" | "Hard";
  mood: MoodState;
  awkwardness?: number;
  outcome: OutcomeStatus;
  /** The latest turn; a new one plays a short reaction. */
  lastTurn?: TurnRecord;
  silence?: { startedAt: number | null; graceMs: number; mode: InputMode; stopped: boolean; category?: ScenarioCategory };
  /** True while your message is being read. */
  thinking?: boolean;
  size: number;
}

const BEAT_MS = 1700;

/** The live, animated face: blinks, glances, reacts to each message. */
export function CharacterFace({
  characterId,
  name,
  difficulty,
  mood,
  awkwardness,
  outcome,
  lastTurn,
  silence,
  thinking,
  size,
}: CharacterFaceProps) {
  const look = lookFor(characterId);
  const firstName = name.replace(/^Dr\.\s*/, "").split(" ")[0];
  const [beat, setBeat] = useState<BeatKind | null>(null);
  const [idle, setIdle] = useState<IdleKind>("none");
  const [shown, setShown] = useState<Expression | null>(null);
  const seenTurn = useRef<number | undefined>(lastTurn?.turnNumber);

  // Reaction beat when a new turn arrives.
  useEffect(() => {
    const n = lastTurn?.turnNumber;
    if (n === seenTurn.current) return;
    seenTurn.current = n;
    const kind = beatFor(lastTurn);
    if (!kind) return;
    setBeat(kind);
    const t = window.setTimeout(() => setBeat(null), BEAT_MS);
    return () => window.clearTimeout(t);
  }, [lastTurn]);

  // Idle cues follow the silence clock.
  useEffect(() => {
    if (thinking) {
      setIdle("thinking");
      return;
    }
    if (!silence || silence.startedAt === null || silence.stopped || outcome !== "ONGOING") {
      setIdle("none");
      return;
    }
    const { startedAt, graceMs, mode, category } = silence;
    const t = silenceThresholds(mode, category);
    const tick = () => {
      const silent = Date.now() - startedAt - graceMs;
      // Halfway from awkward to long they give up waiting and check their phone;
      // at "long" the character actually says something (a silence event).
      if (silent >= (t.awkward + t.long) / 2) setIdle("phone");
      else if (silent >= t.awkward) {
        // Glance away now and then, not constantly.
        setIdle(Math.floor(Date.now() / 1400) % 3 === 0 ? "glance" : "none");
      } else setIdle("none");
    };
    tick();
    const id = window.setInterval(tick, 350);
    return () => window.clearInterval(id);
  }, [silence, thinking, outcome]);

  const { state, expression: target } = targetExpression({
    mood,
    awkwardness,
    outcome,
    beat,
    idle,
    expressiveness: faceExpressiveness(characterId, difficulty),
  });

  // Ease toward the target, blink, and make tiny eye movements.
  const targetRef = useRef(target);
  targetRef.current = target;
  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setShown(null);
      return;
    }
    let raf = 0;
    let last = performance.now();
    let current = { ...targetRef.current };
    let nextBlink = last + 1500 + Math.random() * 3000;
    let blinkEnd = 0;
    let saccade = { x: 0, y: 0 };
    let nextSaccade = last + 1200;
    let lastShown: Expression | null = null;
    const loop = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      const k = 1 - Math.exp(-dt / 160);
      const t = targetRef.current;
      const next = { ...current };
      for (const key of Object.keys(t) as (keyof Expression)[]) {
        next[key] = current[key] + (t[key] - current[key]) * k;
      }
      current = next;
      if (now >= nextBlink) {
        blinkEnd = now + 130;
        nextBlink = now + 2200 + Math.random() * 4000;
      }
      if (now >= nextSaccade) {
        saccade = { x: (Math.random() - 0.5) * 0.18, y: (Math.random() - 0.5) * 0.12 };
        nextSaccade = now + 900 + Math.random() * 2200;
      }
      const frame = {
        ...current,
        gazeX: current.gazeX + saccade.x,
        gazeY: current.gazeY + saccade.y,
        lid: now < blinkEnd ? 0.06 : current.lid,
      };
      // Only re-render when something visibly moved.
      const moved =
        !lastShown ||
        (Object.keys(frame) as (keyof Expression)[]).some((key) => Math.abs(frame[key] - lastShown![key]) > 0.004);
      if (moved) {
        lastShown = frame;
        setShown(frame);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <FaceSvg
      look={look}
      expression={shown ?? target}
      size={size}
      label={describeFace(firstName, state, idle)}
    />
  );
}
