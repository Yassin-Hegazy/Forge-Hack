import type { Checklist, MoodDeltas } from "../types";

/**
 * CONVERSATION FLOW: silence, delivery and awkwardness.
 *
 * Grounding (direction from research; thresholds and penalties are design
 * parameters to playtest):
 *  - Turn gaps in conversation cluster around 0–200 ms across 10 languages
 *    (Stivers et al. 2009, PNAS): silence is noticed fast.
 *  - A single ~4-second silence was enough to produce feelings of rejection and
 *    lower belonging (Koudenburg, Postmes & Gordijn 2011, JESP; lab studies, N = 162).
 *  - Typing is slower than speaking, so text replies get more slack, and reading
 *    the character's message never counts as silence.
 *  - "um"/"uh" are signals that the speaker is planning, not plain errors
 *    (Clark & Fox Tree 2002), so filler use is mostly coaching, with only a small
 *    effect when very heavy.
 */

export type InputMode = "text" | "voice";

export interface TurnTiming {
  /** From the character's message appearing to the user's first keystroke / speech. */
  thinkMs: number;
  mode: InputMode;
}

export interface Delivery {
  durationMs: number;
  words: number;
  wpm: number;
  fillers: number;
  longestPauseMs: number;
  leadingSilenceMs: number;
  trailingOff?: boolean;
}

export type SilenceLevel = "none" | "awkward" | "long";

export const SILENCE_THRESHOLDS: Record<InputMode, { awkward: number; long: number }> = {
  voice: { awkward: 4000, long: 15000 },
  text: { awkward: 10000, long: 30000 },
};

/** Time to read the character's message (~250 wpm + a moment to take it in). */
export function readingGraceMs(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(15000, words * 240 + 800);
}

export function measureSilence(
  timing: TurnTiming,
  lastCharacterMessage: string
): { level: SilenceLevel; silentMs: number } {
  const silentMs = Math.max(0, Math.round(timing.thinkMs - readingGraceMs(lastCharacterMessage)));
  const t = SILENCE_THRESHOLDS[timing.mode];
  const level: SilenceLevel = silentMs >= t.long ? "long" : silentMs >= t.awkward ? "awkward" : "none";
  return { level, silentMs };
}

export type AwkwardLevel = "calm" | "a bit awkward" | "awkward";

export function awkwardLevel(a: number): AwkwardLevel {
  return a >= 55 ? "awkward" : a >= 25 ? "a bit awkward" : "calm";
}

export interface FlowResult {
  extraDeltas: MoodDeltas;
  awkwardness: number;
  turnAwkwardness: number;
  silence?: { level: SilenceLevel; silentMs: number };
  deliveryNotes: string[];
  trace: string[];
}

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export function assessTurnFlow(params: {
  timing?: TurnTiming;
  delivery?: Delivery;
  lastCharacterMessage: string;
  userText: string;
  credited: Checklist;
  prevAwkwardness: number;
}): FlowResult {
  const { timing, delivery, lastCharacterMessage, userText, credited, prevAwkwardness } = params;
  const extra: MoodDeltas = { trust: 0, patience: 0, interest: 0 };
  const trace: string[] = [];
  const deliveryNotes: string[] = [];
  let turn = 0;

  // ---- Silence before replying --------------------------------------------
  let silence: FlowResult["silence"];
  if (timing) {
    silence = measureSilence(timing, lastCharacterMessage);
    const secs = (silence.silentMs / 1000).toFixed(1);
    const t = SILENCE_THRESHOLDS[timing.mode];
    if (silence.level === "long") {
      extra.patience -= 5;
      extra.interest -= 3;
      turn += 35;
      trace.push(`Long silence before you replied (${secs}s after reading): -5 patience, -3 interest`);
    } else if (silence.level === "awkward") {
      extra.patience -= 2;
      extra.interest -= 1;
      turn += 15;
      trace.push(`Awkward silence (${secs}s after reading; awkward after ${t.awkward / 1000}s when ${timing.mode === "voice" ? "speaking" : "typing"}): -2 patience, -1 interest`);
    }
  }

  // ---- Delivery (voice) -----------------------------------------------------
  if (delivery && delivery.words > 0) {
    const fillersPer100 = (delivery.fillers / delivery.words) * 100;
    if (delivery.longestPauseMs > 3000) {
      extra.patience -= 1;
      extra.interest -= 1;
      turn += 10;
      trace.push(`Long pause mid-answer (${(delivery.longestPauseMs / 1000).toFixed(1)}s): -1 patience, -1 interest`);
      deliveryNotes.push(`You paused ${(delivery.longestPauseMs / 1000).toFixed(1)}s in the middle of your answer.`);
    }
    if (fillersPer100 > 10) {
      extra.patience -= 1;
      turn += 10;
      trace.push(`Very heavy filler use (${delivery.fillers} in ${delivery.words} words): -1 patience`);
    }
    if (delivery.fillers > 0) {
      deliveryNotes.push(`${delivery.fillers} filler word${delivery.fillers === 1 ? "" : "s"} (um, uh, "like,").`);
    }
    if (delivery.wpm > 0 && delivery.wpm < 100) deliveryNotes.push(`Slow pace (${Math.round(delivery.wpm)} words/min).`);
    if (delivery.wpm > 190) deliveryNotes.push(`Fast pace (${Math.round(delivery.wpm)} words/min): slow down a little.`);
    if (delivery.trailingOff) deliveryNotes.push("Your voice trailed off at the end: finish strong.");
  }

  // ---- Conversational flow from what was said -------------------------------
  const userWords = wordCount(userText);
  const theyShared = wordCount(lastCharacterMessage) >= 15;
  const engaged = credited.follows_up_on_last_message || credited.self_disclosure || credited.answers_what_was_asked === 2;
  if (theyShared && userWords < 8 && !engaged) {
    turn += 10;
    trace.push(`Short reply to something they shared, with nothing to build on`);
  }
  if (credited.switches_topic) turn += 10;
  if (credited.vague_or_evasive) turn += 10;
  if (credited.dismissive_or_contempt) turn += 15;
  if (credited.follows_up_on_last_message) turn -= 10;
  if (credited.self_disclosure) turn -= 8;
  if (credited.finds_common_ground) turn -= 8;
  if (credited.graceful_exit) turn -= 5;

  const awkwardness = Math.max(0, Math.min(100, Math.round(0.5 * prevAwkwardness + turn)));
  return { extraDeltas: extra, awkwardness, turnAwkwardness: turn, silence, deliveryNotes, trace };
}

// ---- Filler detection, shared by the transcriber -----------------------------

const FILLER_RE = /\b(u+m+|u+h+|e+r+m+|hmm+|you know|i mean)\b|\blike,/gi;

export function countFillers(text: string): number {
  return (text.match(FILLER_RE) ?? []).length;
}
