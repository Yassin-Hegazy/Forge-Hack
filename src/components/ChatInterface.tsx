"use client";

import { useEffect, useRef } from "react";
import {
  AlertTriangle,
  BarChart3,
  Clock,
  Lock,
  RotateCcw,
  Send,
  Sparkles,
} from "lucide-react";
import type {
  ChatMessage,
  MoodState,
  OutcomeStatus,
  PublicCharacterProfile,
  PublicScenario,
  TurnRecord,
} from "@/lib/types";
import type { Prediction } from "@/lib/debrief";
import { PreChatPrediction } from "./DebriefPanels";
import { SilenceRing } from "./SilenceRing";
import { VoiceInput } from "./VoiceInput";
import { CharacterFace } from "./CharacterFace";
import type { AwkwardLevel, Delivery, InputMode } from "@/lib/engine/conversationFlow";

interface ChatInterfaceProps {
  scenario: PublicScenario;
  character: PublicCharacterProfile;
  messages: ChatMessage[];
  draft: string;
  onDraftChange: (value: string) => void;
  onSend: () => void;
  onEndEarly: () => void;
  onViewReplay: () => void;
  onReset: () => void;
  turnNumber: number;
  maxTurns: number;
  outcome: OutcomeStatus;
  outcomeLabel?: string;
  isLoading: boolean;
  errorMessage: string | null;
  retryCountdown: number;
  providerBadge: string;
  showPrediction?: boolean;
  onPredict?: (p: Prediction) => void;
  onSkipPrediction?: () => void;
  /** Set while the user is redoing this turn. */
  retryFromTurn?: number;
  /** In-scene cues after long silences, keyed by the message count they follow. */
  cues?: Record<string, string>;
  silence?: { startedAt: number | null; graceMs: number; mode: InputMode; stopped: boolean };
  onVoiceStart?: () => void;
  onTranscript?: (text: string, delivery: Delivery) => void;
  onVoiceError?: (message: string) => void;
  /** Coarse, felt awkwardness ("calm" / "a bit awkward" / "awkward"). */
  vibe?: AwkwardLevel;
  /** Negotiation: the binding terms, rendered by the app (not the AI). */
  offerCard?: { title: string; text: string; tone: "offer" | "deal" | "final" | "withdrawn" };
  /** What drives the character's face: the hidden mood leaks onto it, coarsely. */
  face?: { mood: MoodState; awkwardness?: number; lastTurn?: TurnRecord };
}

const OUTCOME_BANNER_STYLE: Record<
  Exclude<OutcomeStatus, "ONGOING">,
  { border: string; bg: string; badge: string; title: string }
> = {
  STRONG_WIN: {
    border: "border-emerald-500/40",
    bg: "bg-emerald-500/10",
    badge: "bg-emerald-500/20 text-emerald-300",
    title: "Strong Win",
  },
  WIN: {
    border: "border-emerald-500/35",
    bg: "bg-emerald-500/10",
    badge: "bg-emerald-500/20 text-emerald-300",
    title: "Won Them Over",
  },
  PARTIAL: {
    border: "border-amber-500/35",
    bg: "bg-amber-500/10",
    badge: "bg-amber-500/20 text-amber-300",
    title: "Partial / Stalemate",
  },
  LOSS: {
    border: "border-rose-500/40",
    bg: "bg-rose-500/10",
    badge: "bg-rose-500/20 text-rose-300",
    title: "Lost the Room",
  },
};

export function ChatInterface({
  scenario,
  character,
  messages,
  draft,
  onDraftChange,
  onSend,
  onEndEarly,
  onViewReplay,
  onReset,
  turnNumber,
  maxTurns,
  outcome,
  outcomeLabel,
  isLoading,
  errorMessage,
  retryCountdown,
  providerBadge,
  showPrediction,
  onPredict,
  onSkipPrediction,
  retryFromTurn,
  offerCard,
  cues,
  silence,
  onVoiceStart,
  onTranscript,
  onVoiceError,
  vibe,
  face,
}: ChatInterfaceProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const isFinished = outcome !== "ONGOING";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading, outcome]);

  const faceEl = (size: number) =>
    face ? (
      <CharacterFace
        characterId={character.id}
        name={character.name}
        difficulty={character.difficulty}
        mood={face.mood}
        awkwardness={face.awkwardness}
        outcome={outcome}
        lastTurn={face.lastTurn}
        silence={silence}
        thinking={isLoading}
        size={size}
      />
    ) : null;

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isLoading && !isFinished && retryCountdown === 0 && draft.trim()) {
        onSend();
      }
    }
  }

  return (
    <div className="flex h-[calc(100vh-8.5rem)] min-h-[540px] flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/50">
      {/* Top Room Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-950/70 px-5 py-3.5">
        <div className="flex items-center gap-3">
          {face ? (
            <span className="shrink-0 lg:hidden">{faceEl(48)}</span>
          ) : null}
          <span
            className={`h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-xl ring-1 ring-zinc-800 ${face ? "hidden" : "flex"}`}
            aria-hidden="true"
          >
            {character.avatarEmoji}
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-semibold text-zinc-50">
                {character.name}
              </h1>
              <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-400">
                {character.difficulty}
              </span>
              {providerBadge === "mock" && (
                <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-300">
                  Offline Sim Mode
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400">{character.role}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300"
            title="Hidden mood dimensions stay locked until the end-of-session replay"
          >
            <Lock className="h-3.5 w-3.5 text-violet-400" />
            <span className="hidden sm:inline">Mood hidden</span>
            <span className="text-zinc-600">•</span>
            <span className="font-mono text-zinc-200">
              Turn {turnNumber}/{maxTurns}
            </span>
          </div>

          {vibe && (
            <span
              title="How the conversation feels: silences, pauses, short replies and topic jumps make it awkward"
              className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                vibe === "awkward"
                  ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                  : vibe === "a bit awkward"
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
                    : "border-zinc-800 bg-zinc-900 text-zinc-300"
              }`}
            >
              Vibe: {vibe}
            </span>
          )}

          {turnNumber >= 1 && !isFinished && (
            <button
              type="button"
              onClick={onEndEarly}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-violet-500/50 hover:bg-zinc-800"
            >
              <BarChart3 className="h-3.5 w-3.5 text-violet-400" />
              End & Review
            </button>
          )}

          {turnNumber >= 1 && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200"
              title="Restart conversation"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Objective Bar */}
      <div className="border-b border-zinc-800/70 bg-zinc-950/40 px-5 py-2 text-xs text-zinc-400">
        <span className="font-medium text-zinc-300">{scenario.title}:</span>{" "}
        {scenario.userObjective}
      </div>

      <div className="flex min-h-0 flex-1">
      {face && (
        <aside className="hidden w-56 shrink-0 flex-col items-center gap-3 border-r border-zinc-800 bg-zinc-950/40 px-4 py-6 lg:flex">
          {faceEl(176)}
          <p className="text-sm font-medium text-zinc-200">{character.name.split(" ").slice(0, 2).join(" ")}</p>
          <p className="text-center text-[11px] leading-relaxed text-zinc-500">
            Watch their face. It shows roughly how it&apos;s going, but people hide things.
          </p>
        </aside>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
      {/* Message Stream */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
        {messages.map((msg, idx) => {
          const isUser = msg.role === "user";
          const cue = cues?.[String(idx + 1)];
          return (
            <div key={idx} className="space-y-2">
            <div
              className={`flex ${isUser ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[75%] ${
                  isUser
                    ? "rounded-br-sm bg-violet-600 text-white shadow-sm"
                    : "rounded-bl-sm border border-zinc-800 bg-zinc-950/90 text-zinc-100"
                }`}
              >
                {!isUser && (
                  <p className="mb-1 text-[11px] font-medium text-zinc-400">
                    {character.name}
                  </p>
                )}
                <p className="whitespace-pre-wrap">{msg.content}</p>
              </div>
            </div>
            {cue && <p className="text-center text-xs italic text-zinc-500">{cue}</p>}
            </div>
          );
        })}

        {showPrediction && onPredict && onSkipPrediction && (
          <PreChatPrediction character={character} onSubmit={onPredict} onSkip={onSkipPrediction} />
        )}

        {isLoading && (
          <div className="flex justify-start">
            <div className="rounded-2xl rounded-bl-sm border border-zinc-800 bg-zinc-950/90 px-4 py-3 text-xs text-zinc-400">
              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-violet-400" />
                {character.name.split(" ")[0]} is weighing your reply...
              </span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {offerCard && (
        <div
          className={`mx-5 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs ${
            offerCard.tone === "deal"
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-100"
              : offerCard.tone === "withdrawn"
                ? "border-rose-500/35 bg-rose-500/10 text-rose-100"
                : "border-zinc-700 bg-zinc-900/80 text-zinc-200"
          }`}
          title="The binding terms come from the engine, not from the character's wording"
        >
          <span className="font-semibold uppercase tracking-wide text-[11px] opacity-80">{offerCard.title}</span>
          <span className="font-mono text-sm">{offerCard.text}</span>
        </div>
      )}

      {retryFromTurn !== undefined && !isFinished && (
        <div className="mx-5 mb-3 flex items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-2.5 text-xs text-violet-100">
          <RotateCcw className="h-4 w-4 shrink-0 text-violet-300" />
          <span>
            Retrying turn {retryFromTurn}. Your original reply is in the box: change it and send. The replay will compare both versions.
          </span>
        </div>
      )}

      {/* Error / 429 Retry Banner */}
      {errorMessage && (
        <div className="mx-5 mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            {retryCountdown > 0 ? (
              <Clock className="h-4 w-4 shrink-0 text-amber-400" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            )}
            <span>{errorMessage}</span>
          </div>
          {retryCountdown > 0 ? (
            <span className="rounded-md bg-amber-500/20 px-2.5 py-1 font-mono text-[11px] text-amber-200">
              Retry in {retryCountdown}s
            </span>
          ) : (
            <button
              type="button"
              onClick={onSend}
              disabled={isLoading || !draft.trim()}
              className="rounded-md bg-amber-500/20 px-3 py-1 font-medium text-amber-100 transition hover:bg-amber-500/30 disabled:opacity-50"
            >
              Retry Now
            </button>
          )}
        </div>
      )}

      {/* Footer: Either Finished Outcome CTA OR Message Composer */}
      {isFinished ? (
        <div className="border-t border-zinc-800 bg-zinc-950/90 p-4">
          <div
            className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 ${OUTCOME_BANNER_STYLE[outcome].border} ${OUTCOME_BANNER_STYLE[outcome].bg}`}
          >
            <div>
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${OUTCOME_BANNER_STYLE[outcome].badge}`}
              >
                {OUTCOME_BANNER_STYLE[outcome].title}
              </span>
              <p className="mt-1.5 text-sm font-medium text-zinc-100">
                {outcomeLabel ?? "Conversation concluded."}
              </p>
            </div>
            <button
              type="button"
              onClick={onViewReplay}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-500"
            >
              <Sparkles className="h-4 w-4" />
              Reveal Mood Replay
            </button>
          </div>
        </div>
      ) : (
        <div className="border-t border-zinc-800 bg-zinc-950/80 p-4">
          <div className="flex items-end gap-2.5">
            {silence && (
              <SilenceRing
                startedAt={silence.startedAt}
                graceMs={silence.graceMs}
                mode={silence.mode}
                stopped={silence.stopped}
              />
            )}
            <textarea
              value={draft}
              onChange={(e) => onDraftChange(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={2}
              maxLength={1500}
              disabled={isLoading}
              placeholder="Type or tap the mic to speak... (Enter to send)"
              className="flex-1 resize-none rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-violet-500/60 disabled:opacity-60"
            />
            {onVoiceStart && onTranscript && onVoiceError && (
              <VoiceInput
                disabled={isLoading || retryCountdown > 0}
                onStart={onVoiceStart}
                onTranscript={onTranscript}
                onError={onVoiceError}
              />
            )}
            <button
              type="button"
              onClick={onSend}
              disabled={isLoading || retryCountdown > 0 || !draft.trim()}
              className="inline-flex h-[46px] items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-4 text-sm font-medium text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
        </div>
      )}
      </div>
      </div>
    </div>
  );
}
