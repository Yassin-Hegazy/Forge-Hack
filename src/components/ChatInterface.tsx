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
  ScenarioCategory,
  TurnRecord,
} from "@/lib/types";
import type { Prediction } from "@/lib/debrief";
import { PreChatPrediction } from "./DebriefPanels";
import { SilenceRing } from "./SilenceRing";
import { VoiceInput } from "./VoiceInput";
import { CharacterFace } from "./CharacterFace";
import { DifficultyChip } from "./ui";
import { PersonalityCard } from "./PersonalityCard";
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
  silence?: { startedAt: number | null; graceMs: number; mode: InputMode; stopped: boolean; category?: ScenarioCategory };
  onVoiceStart?: () => void;
  /** Hands-free voice: auto-listen on your turn, auto-send after a short window. */
  handsFree?: boolean;
  onToggleHandsFree?: () => void;
  listenSignal?: number;
  /** Seconds until the transcript sends itself, or null. */
  autoSendIn?: number | null;
  onCancelAutoSend?: () => void;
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
    border: "border-ink",
    bg: "bg-good-tint",
    badge: "bg-good-tint text-good-text",
    title: "Strong win",
  },
  WIN: {
    border: "border-ink",
    bg: "bg-good-tint",
    badge: "bg-good-tint text-good-text",
    title: "Won them over",
  },
  PARTIAL: {
    border: "border-ink",
    bg: "bg-warn-tint",
    badge: "bg-warn-tint text-warn-text",
    title: "Partial",
  },
  LOSS: {
    border: "border-ink",
    bg: "bg-bad-tint",
    badge: "bg-bad-tint text-bad-text",
    title: "Lost them",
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
  handsFree = false,
  onToggleHandsFree,
  listenSignal,
  autoSendIn = null,
  onCancelAutoSend,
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
    <div data-sit={scenario.category} className="pop-card flex h-[calc(100vh-8.5rem)] min-h-[540px] flex-col overflow-hidden">
      {/* Top Room Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink bg-white px-5 py-3.5">
        <div className="flex items-center gap-3">
          {face ? (
            <span className="shrink-0 lg:hidden">{faceEl(48)}</span>
          ) : null}
          <span
            className={`h-10 w-10 items-center justify-center rounded-xl bg-white text-xl ring-1 ring-ink ${face ? "hidden" : "flex"}`}
            aria-hidden="true"
          >
            {character.avatarEmoji}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h1 className="whitespace-nowrap font-display text-xl font-bold text-ink">
                {character.name}
              </h1>
              <DifficultyChip difficulty={character.difficulty} />
              {providerBadge === "mock" && (
                <span className="pop-chip bg-cream text-ink" title="No API key: replies come from offline templates">
                  Offline mode
                </span>
              )}
            </div>
            <p className="text-xs text-muted">{character.role}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-1.5 rounded-full border-2 border-ink bg-white px-3 py-1 text-xs font-medium text-ink-2"
            title="Hidden mood dimensions stay locked until the end-of-session replay"
          >
            <Lock className="h-3.5 w-3.5 text-ink" />
            <span className="hidden sm:inline">Mood hidden</span>
            <span className="text-muted-2">•</span>
            <span className="font-mono text-ink">
              Turn {turnNumber}/{maxTurns}
            </span>
          </div>

          {vibe && (
            <span
              title="How the conversation feels: silences, pauses, short replies and topic jumps make it awkward"
              className={`pop-chip py-1 text-ink ${
                vibe === "awkward" ? "bg-bad-tint" : vibe === "a bit awkward" ? "bg-warn-tint" : "bg-good-tint"
              }`}
            >
              Vibe: {vibe}
            </span>
          )}

          {turnNumber >= 1 && !isFinished && (
            <button
              type="button"
              onClick={onEndEarly}
              className="pop-btn pop-btn-secondary px-3 py-1.5 text-xs"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              End & Review
            </button>
          )}

          {turnNumber >= 1 && (
            <button
              type="button"
              onClick={onReset}
              className="pop-btn pop-btn-secondary px-3 py-1.5 text-xs font-medium"
              title="Restart conversation"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Objective Bar */}
      <div className="border-b-2 border-ink bg-[var(--sit-tint)] px-5 py-2 text-xs text-ink-2">
        <span className="font-bold text-ink">Your goal:</span>{" "}
        {scenario.userObjective}
      </div>

      <div className="flex min-h-0 flex-1">
      {face && (
        <aside className="hidden w-60 shrink-0 flex-col items-center gap-3 overflow-y-auto border-r-2 border-ink bg-paper px-4 py-6 lg:flex">
          {faceEl(184)}
          <p className="font-display text-lg font-bold text-ink">{character.name.split(" ").slice(0, 2).join(" ")}</p>
          <p className="text-center text-xs leading-relaxed text-muted">
            Watch their face. It shows roughly how it&apos;s going, but people hide things.
          </p>
          <PersonalityCard characterId={character.id} />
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
                className={`max-w-[82%] rounded-[20px] border-2 border-ink px-4 py-3 text-[15px] leading-relaxed text-ink shadow-[3px_3px_0_#111] sm:max-w-[75%] ${
                  isUser ? "rounded-br-md bg-[var(--sit-tint)]" : "rounded-bl-md bg-white"
                }`}
              >
                {!isUser && (
                  <p className="mb-1 text-xs font-bold text-ink">
                    {character.name}
                  </p>
                )}
                <p className="whitespace-pre-wrap">{msg.content}</p>
              </div>
            </div>
            {cue && <p className="text-center text-xs italic text-muted-2">{cue}</p>}
            </div>
          );
        })}

        {showPrediction && onPredict && onSkipPrediction && (
          <PreChatPrediction character={character} onSubmit={onPredict} onSkip={onSkipPrediction} />
        )}

        {isLoading && (
          <div className="flex justify-start">
            <div className="rounded-[20px] rounded-bl-md border-2 border-dashed border-ink bg-white px-4 py-3 text-xs text-muted">
              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--sit)]" />
                {character.name.replace(/^Dr\.\s*/, "").split(" ")[0]} is thinking…
              </span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {offerCard && (
        <div
          className={`mx-5 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 px-4 py-2.5 text-xs shadow-[3px_3px_0_#111] ${
            offerCard.tone === "deal"
              ? "border-ink bg-good-tint text-ink"
              : offerCard.tone === "withdrawn"
                ? "border-ink bg-bad-tint text-ink"
                : "border-ink bg-white text-ink"
          }`}
          title="The binding terms come from the engine, not from the character's wording"
        >
          <span className="font-semibold uppercase tracking-wide text-[11px] opacity-80">{offerCard.title}</span>
          <span className="font-mono text-sm">{offerCard.text}</span>
        </div>
      )}

      {retryFromTurn !== undefined && !isFinished && (
        <div className="mx-5 mb-3 flex items-center gap-2 rounded-2xl border-2 border-ink bg-info-tint px-4 py-2.5 text-xs text-ink">
          <RotateCcw className="h-4 w-4 shrink-0" />
          <span>
            Retrying turn {retryFromTurn}. Your original reply is in the box: change it and send. The replay will compare both versions.
          </span>
        </div>
      )}

      {/* Error / 429 Retry Banner */}
      {errorMessage && (
        <div className="mx-5 mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-ink bg-warn-tint px-4 py-2.5 text-xs text-ink">
          <div className="flex items-center gap-2">
            {retryCountdown > 0 ? (
              <Clock className="h-4 w-4 shrink-0 text-warn-text" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-warn-text" />
            )}
            <span>{errorMessage}</span>
          </div>
          {retryCountdown > 0 ? (
            <span className="rounded-md bg-warn-tint px-2.5 py-1 font-mono text-[11px] text-warn-text">
              Retry in {retryCountdown}s
            </span>
          ) : (
            <button
              type="button"
              onClick={onSend}
              disabled={isLoading || !draft.trim()}
              className="pop-btn pop-btn-secondary px-3 py-1 text-xs"
            >
              Retry Now
            </button>
          )}
        </div>
      )}

      {/* Footer: Either Finished Outcome CTA OR Message Composer */}
      {isFinished ? (
        <div className="border-t-2 border-ink bg-paper p-4">
          <div
            className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 p-4 shadow-[3px_3px_0_#111] ${OUTCOME_BANNER_STYLE[outcome].border} ${OUTCOME_BANNER_STYLE[outcome].bg}`}
          >
            <div>
              <span
                className="pop-chip bg-white text-ink"
              >
                {OUTCOME_BANNER_STYLE[outcome].title}
              </span>
              <p className="mt-2 font-display text-lg font-bold text-ink">
                {outcomeLabel ?? "Conversation concluded."}
              </p>
            </div>
            <button
              type="button"
              onClick={onViewReplay}
              className="pop-btn pop-btn-primary px-5 py-2.5 text-sm"
            >
              <Sparkles className="h-4 w-4" />
              See what they felt
            </button>
          </div>
        </div>
      ) : (
        <div className="border-t-2 border-ink bg-paper p-4">
          {onToggleHandsFree && onVoiceStart && (
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <button
                type="button"
                role="switch"
                aria-checked={handsFree}
                onClick={onToggleHandsFree}
                className="inline-flex items-center gap-2 font-semibold text-ink-2"
                title="Talk without touching anything: the mic opens on your turn, stops when you pause, and sends after a moment"
              >
                <span className={`relative h-5 w-9 rounded-full border-2 border-ink transition ${handsFree ? "bg-[var(--sit)]" : "bg-white"}`}>
                  <span className={`absolute top-0.5 h-3 w-3 rounded-full border-2 border-ink bg-white transition-all ${handsFree ? "left-[18px]" : "left-0.5"}`} />
                </span>
                Hands-free voice
              </button>
              {autoSendIn !== null && (
                <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-warn-tint px-3 py-0.5 font-semibold text-ink" role="status">
                  Sending in {autoSendIn}s
                  <button type="button" onClick={onCancelAutoSend} className="underline underline-offset-2">
                    Edit
                  </button>
                </span>
              )}
            </div>
          )}
          <div className="flex items-end gap-2.5">
            {silence && (
              <SilenceRing
                startedAt={silence.startedAt}
                graceMs={silence.graceMs}
                mode={silence.mode}
                stopped={silence.stopped}
                category={silence.category}
              />
            )}
            <textarea
              value={draft}
              onChange={(e) => onDraftChange(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={2}
              maxLength={1500}
              disabled={isLoading}
              placeholder="Say something…"
              className="flex-1 resize-none rounded-2xl border-2 border-ink bg-white px-4 py-2.5 text-[15px] text-ink placeholder-muted-2 outline-none transition focus:shadow-[3px_3px_0_var(--sit)] disabled:opacity-60"
            />
            {onVoiceStart && onTranscript && onVoiceError && (
              <VoiceInput
                disabled={isLoading || retryCountdown > 0}
                onStart={onVoiceStart}
                onTranscript={onTranscript}
                onError={onVoiceError}
                handsFree={handsFree}
                listenSignal={listenSignal}
              />
            )}
            <button
              type="button"
              onClick={onSend}
              disabled={isLoading || retryCountdown > 0 || !draft.trim()}
              className="pop-btn pop-btn-primary h-[46px] px-5 text-sm"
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
