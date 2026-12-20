"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type {
  ChatMessage,
  EngineMeta,
  InitialEngineSnapshot,
  MoodState,
  OutcomeStatus,
  PublicCharacterProfile,
  PublicScenario,
  TurnRecord,
} from "@/lib/types";
import {
  recordCalibration,
  toPredicted,
  type Guesses,
  type Prediction,
  type RetryInfo,
  type Snapshot,
} from "@/lib/debrief";
import {
  silenceThresholds,
  transcriptChangeRatio,
  EDIT_LIMIT,
  awkwardLevel,
  readingGraceMs,
  type Delivery,
  type InputMode,
} from "@/lib/engine/conversationFlow";
import { ChatInterface } from "./ChatInterface";
import { ReplayDashboard } from "./ReplayDashboard";

interface PlaySessionClientProps {
  scenario: PublicScenario;
  character: PublicCharacterProfile;
  initialSnapshot: InitialEngineSnapshot;
  initialStateToken: string;
  providerBadge: string;
}

interface StoredSession {
  messages: ChatMessage[];
  turns: TurnRecord[];
  currentState: MoodState;
  engineMeta: EngineMeta;
  outcome: OutcomeStatus;
  outcomeLabel?: string;
  /** Server signature over the current state + conversation. */
  stateToken?: string;
  /** Engine state after each turn (index = turn number) for "retry from here". */
  snapshots?: Snapshot[];
  prediction?: Prediction | null;
  predictionSkipped?: boolean;
  guesses?: Guesses;
  retry?: RetryInfo;
  calibrationRecorded?: boolean;
  /** In-scene cues after long silences, keyed by the message count they follow (UI only, never sent). */
  cues?: Record<string, string>;
}

/** Hands-free: how long the transcript waits before sending (tap Edit to stop it). */
const AUTO_SEND_MS = 2500;

function buildFreshSession(
  character: PublicCharacterProfile,
  init: InitialEngineSnapshot,
  stateToken: string
): StoredSession {
  return {
    messages: [{ role: "assistant", content: character.openingMessage }],
    turns: [
      {
        turnNumber: 0,
        characterReply: character.openingMessage,
        stateAfter: init.state,
        payoffAfter: init.payoff,
        payoffDelta: 0,
        surplusAfter: init.surplus,
        stance: init.stance,
        outcome: "ONGOING",
        ruleTrace: ["Initial Turn 0 state"],
      },
    ],
    currentState: init.state,
    engineMeta: init.meta,
    outcome: "ONGOING",
    outcomeLabel: undefined,
    stateToken,
    snapshots: [{ currentState: init.state, engineMeta: init.meta, messagesLength: 1, stateToken }],
    prediction: null,
  };
}

export function PlaySessionClient({
  scenario,
  character,
  initialSnapshot,
  initialStateToken,
  providerBadge,
}: PlaySessionClientProps) {
  const storageKey = `actakt_session_${scenario.id}_${character.id}`;

  const [session, setSession] = useState<StoredSession>(() =>
    buildFreshSession(character, initialSnapshot, initialStateToken)
  );
  const [view, setView] = useState<"chat" | "replay">("chat");
  const [draft, setDraft] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryCountdown, setRetryCountdown] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  // Silence clock: when their message appeared, and when you started replying.
  const [clockStartedAt, setClockStartedAt] = useState<number | null>(null);
  const [firstInputAt, setFirstInputAt] = useState<number | null>(null);
  const [inputMode, setInputMode] = useState<InputMode>("text");
  const [pendingDelivery, setPendingDelivery] = useState<Delivery | null>(null);
  // What the box held right after the last transcription, to detect edits.
  const [spokenText, setSpokenText] = useState<string | null>(null);
  // The clock pauses while you're on the replay or in another tab.
  const [tabHidden, setTabHidden] = useState(false);
  // When the clock was paused, and which clock it was (a reset clock isn't resumed).
  const pausedRef = useRef<{ at: number; clock: number | null } | null>(null);
  // Hands-free voice: auto-listen on your turn, auto-send after a short window.
  const [handsFree, setHandsFree] = useState(false);
  const [listenSignal, setListenSignal] = useState(0);
  const [autoSendAt, setAutoSendAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // Restore session from sessionStorage on mount so refreshes don't wipe progress
  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as StoredSession;
        if (
          Array.isArray(parsed.messages) &&
          Array.isArray(parsed.turns) &&
          parsed.currentState &&
          parsed.engineMeta
        ) {
          setSession(parsed);
        }
      }
    } catch {
      // Ignore corrupted storage
    } finally {
      setHydrated(true);
    }
  }, [storageKey]);

  // Mirror state to sessionStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(session));
    } catch {
      // Ignore storage quota errors
    }
  }, [session, storageKey, hydrated]);

  // Countdown timer for HTTP 429 rate-limit feedback
  useEffect(() => {
    if (retryCountdown <= 0) return;
    const timer = window.setInterval(() => {
      setRetryCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [retryCountdown]);

  const showPrediction =
    hydrated &&
    session.engineMeta.turnNumber === 0 &&
    !session.prediction &&
    !session.predictionSkipped &&
    !session.retry;
  const lastCharacterText =
    [...session.messages].reverse().find((m) => m.role === "assistant")?.content ?? "";
  const graceMs = readingGraceMs(lastCharacterText);

  // Start the silence clock whenever it's your turn.
  useEffect(() => {
    if (!hydrated || isLoading || session.outcome !== "ONGOING" || showPrediction) return;
    if (clockStartedAt === null) setClockStartedAt(Date.now());
  }, [hydrated, isLoading, session.outcome, showPrediction, clockStartedAt, session.messages.length]);

  // Pause the clock off the chat (replay, another tab) and resume where it was:
  // shifting the start time forward keeps every silence measure honest.
  useEffect(() => {
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);
  const paused = view !== "chat" || tabHidden;
  useEffect(() => {
    if (paused) {
      if (pausedRef.current === null) pausedRef.current = { at: Date.now(), clock: clockStartedAt };
      return;
    }
    const p = pausedRef.current;
    if (p !== null) {
      pausedRef.current = null;
      const away = Date.now() - p.at;
      // Only resume the clock that was paused; a clock restarted meanwhile
      // (retry, reset, a new message) is already correct.
      setClockStartedAt((c) => (c !== null && c === p.clock ? c + away : c));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);

  // How many times in a row they've already reacted to your silence.
  let trailingCharacterMessages = 0;
  for (let i = session.messages.length - 1; i >= 0 && session.messages[i].role === "assistant"; i--) {
    trailingCharacterMessages++;
  }
  const silenceEventsLeft = trailingCharacterMessages < 3;

  // A long silence is a real event: the character reacts on their own, through
  // the engine (it costs mood and a turn). At most two in a row.
  useEffect(() => {
    if (clockStartedAt === null || firstInputAt !== null || isLoading || paused) return;
    if (session.outcome !== "ONGOING" || !silenceEventsLeft || showPrediction) return;
    const long = silenceThresholds(inputMode, scenario.category).long;
    const id = window.setInterval(() => {
      const silent = Date.now() - clockStartedAt - graceMs;
      if (silent >= long) {
        window.clearInterval(id);
        void sendSilenceEvent(Math.max(0, Math.round(Date.now() - clockStartedAt)));
      }
    }, 400);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clockStartedAt, firstInputAt, isLoading, paused, graceMs, inputMode, session.outcome, silenceEventsLeft, showPrediction, scenario.category]);

  // Hands-free: listen again whenever it becomes your turn.
  const lastRole = session.messages[session.messages.length - 1]?.role;
  useEffect(() => {
    if (!handsFree || !hydrated || isLoading || paused || showPrediction) return;
    if (session.outcome !== "ONGOING" || lastRole !== "assistant") return;
    setListenSignal((n) => n + 1);
  }, [handsFree, hydrated, isLoading, paused, showPrediction, session.outcome, lastRole, session.messages.length]);

  // Hands-free: send the transcript after a short window you can cancel.
  useEffect(() => {
    if (autoSendAt === null) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    const due = window.setTimeout(() => {
      setAutoSendAt(null);
      void handleSend();
    }, Math.max(0, autoSendAt - Date.now()));
    return () => {
      window.clearInterval(id);
      window.clearTimeout(due);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSendAt, draft]);

  function handleDraftChange(value: string) {
    if (autoSendAt !== null) setAutoSendAt(null);
    if (firstInputAt === null && value.trim().length > 0) {
      setFirstInputAt(Date.now());
      setInputMode("text");
    }
    setDraft(value);
  }

  function handleVoiceStart() {
    if (firstInputAt === null) setFirstInputAt(Date.now());
    setInputMode("voice");
  }

  function handleTranscript(text: string, delivery: Delivery) {
    const next = draft.trim() ? `${draft.trim()} ${text}` : text;
    setDraft(next);
    setSpokenText(next);
    setPendingDelivery(delivery);
    setErrorMessage(null);
    if (handsFree && next.trim()) setAutoSendAt(Date.now() + AUTO_SEND_MS);
  }

  async function handleSend() {
    const trimmed = draft.trim();
    if (!trimmed || isLoading || retryCountdown > 0 || session.outcome !== "ONGOING") {
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);

    // Speech metrics only describe what was said: if the transcript was
    // edited more than a little, drop them for this turn.
    const voiceEdited =
      inputMode === "voice" && !!pendingDelivery && spokenText !== null &&
      transcriptChangeRatio(spokenText, trimmed) > EDIT_LIMIT;
    const sendDelivery = inputMode === "voice" && pendingDelivery && !voiceEdited ? pendingDelivery : null;

    const nextMessages: ChatMessage[] = [
      ...session.messages,
      { role: "user", content: trimmed },
    ];

    try {
      const res = await fetch("/api/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioId: scenario.id,
          characterId: character.id,
          messages: nextMessages,
          currentState: session.currentState,
          engineMeta: session.engineMeta,
          stateToken: session.stateToken ?? "",
          ...(clockStartedAt !== null && firstInputAt !== null
            ? {
                timing: {
                  thinkMs: Math.max(
                    0,
                    firstInputAt - clockStartedAt + (inputMode === "voice" ? pendingDelivery?.leadingSilenceMs ?? 0 : 0)
                  ),
                  mode: inputMode,
                },
              }
            : {}),
          ...(sendDelivery ? { delivery: sendDelivery } : {}),
          ...(voiceEdited ? { voiceEdited: true } : {}),
        }),
      });

      const data = await res.json();

      if (res.status === 429) {
        const waitSec =
          typeof data.retryAfterSeconds === "number"
            ? data.retryAfterSeconds
            : 15;
        setRetryCountdown(waitSec);
        setErrorMessage(
          data.error ??
            `Rate limit reached — please wait ${waitSec}s and retry.`
        );
        return;
      }

      if (!res.ok) {
        setErrorMessage(
          data.error ?? "Could not complete turn. Please try again."
        );
        return;
      }

      // Success: clear draft, reset the silence clock, and commit turn atomically
      setDraft("");
      setClockStartedAt(null);
      setFirstInputAt(null);
      setPendingDelivery(null);
      setSpokenText(null);
      setSession((prev) => ({
        ...prev,
        messages: [
          ...prev.messages,
          { role: "user", content: trimmed },
          { role: "assistant", content: data.characterReply },
        ],
        turns: [...prev.turns, data.turnRecord as TurnRecord],
        currentState: data.nextState as MoodState,
        engineMeta: data.nextMeta as EngineMeta,
        outcome: data.outcome as OutcomeStatus,
        outcomeLabel: data.outcomeLabel as string | undefined,
        stateToken: data.stateToken as string,
        snapshots: prev.snapshots
          ? [
              ...prev.snapshots,
              {
                currentState: data.nextState as MoodState,
                engineMeta: data.nextMeta as EngineMeta,
                messagesLength: prev.messages.length + 2,
                stateToken: data.stateToken as string,
              },
            ]
          : undefined,
        // A sent message without a prediction counts as skipping it.
        predictionSkipped: prev.prediction ? prev.predictionSkipped : true,
      }));
    } catch {
      setErrorMessage(
        "Network error reaching /api/turn. Your draft is preserved — try again."
      );
    } finally {
      setIsLoading(false);
    }
  }

  /** You stayed silent too long: the character reacts on their own (a real engine turn). */
  async function sendSilenceEvent(silentMs: number) {
    if (isLoading || session.outcome !== "ONGOING") return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioId: scenario.id,
          characterId: character.id,
          messages: session.messages,
          currentState: session.currentState,
          engineMeta: session.engineMeta,
          stateToken: session.stateToken ?? "",
          event: { type: "silence", silentMs, mode: inputMode },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        // A failed silence event isn't worth an error banner: just stop the clock.
        setFirstInputAt(Date.now());
        return;
      }
      const secs = Math.round(silentMs / 1000);
      setClockStartedAt(null);
      setFirstInputAt(null);
      setSession((prev) => ({
        ...prev,
        messages: [...prev.messages, { role: "assistant", content: data.characterReply }],
        turns: [...prev.turns, data.turnRecord as TurnRecord],
        currentState: data.nextState as MoodState,
        engineMeta: data.nextMeta as EngineMeta,
        outcome: data.outcome as OutcomeStatus,
        outcomeLabel: data.outcomeLabel as string | undefined,
        stateToken: data.stateToken as string,
        cues: { ...(prev.cues ?? {}), [String(prev.messages.length)]: `You said nothing for ${secs}s.` },
        snapshots: prev.snapshots
          ? [
              ...prev.snapshots,
              {
                currentState: data.nextState as MoodState,
                engineMeta: data.nextMeta as EngineMeta,
                messagesLength: prev.messages.length + 1,
                stateToken: data.stateToken as string,
              },
            ]
          : undefined,
        predictionSkipped: prev.prediction ? prev.predictionSkipped : true,
      }));
    } catch {
      setFirstInputAt(Date.now());
    } finally {
      setIsLoading(false);
    }
  }

  /**
   * Rewind to just before turn k, with the original reply in the box to edit.
   * The original turn is kept so the replay can show both versions side by side.
   */
  function handleRetryFromTurn(k: number) {
    const snap = session.snapshots?.[k - 1];
    const original = session.turns.find((t) => t.turnNumber === k);
    if (!snap || !original) return;
    const last = session.turns[session.turns.length - 1];
    setSession((prev) => ({
      ...prev,
      messages: prev.messages.slice(0, snap.messagesLength),
      turns: prev.turns.filter((t) => t.turnNumber < k),
      currentState: snap.currentState,
      engineMeta: snap.engineMeta,
      stateToken: snap.stateToken,
      outcome: "ONGOING",
      outcomeLabel: undefined,
      snapshots: prev.snapshots?.slice(0, k),
      guesses: undefined,
      cues: Object.fromEntries(
        Object.entries(prev.cues ?? {}).filter(([key]) => Number(key) <= snap.messagesLength)
      ),
      retry: {
        fromTurn: k,
        original,
        originalOutcome: prev.outcome,
        originalFinalPayoff: last.payoffAfter,
        originalOutcomeLabel: prev.outcomeLabel,
      },
    }));
    setDraft(original.userMessage ?? "");
    setErrorMessage(null);
    setClockStartedAt(null);
    setFirstInputAt(null);
    setPendingDelivery(null);
    setView("chat");
  }

  // Record predicted vs actual once per first run (retries don't count).
  useEffect(() => {
    if (!hydrated || session.calibrationRecorded || session.retry) return;
    const actual = toPredicted(session.outcome);
    if (!actual || !session.prediction) return;
    recordCalibration({
      characterId: character.id,
      predicted: session.prediction.outcome,
      confidence: session.prediction.confidence,
      actual,
      at: Date.now(),
    });
    setSession((prev) => ({ ...prev, calibrationRecorded: true }));
  }, [hydrated, session.outcome, session.prediction, session.calibrationRecorded, session.retry, character.id]);

  function handleReset() {
    const fresh = buildFreshSession(character, initialSnapshot, initialStateToken);
    setSession(fresh);
    setDraft("");
    setErrorMessage(null);
    setRetryCountdown(0);
    setClockStartedAt(null);
    setFirstInputAt(null);
    setPendingDelivery(null);
    setView("chat");
    try {
      window.sessionStorage.removeItem(storageKey);
    } catch {
      // Ignore
    }
  }

  // Negotiation: the binding terms, from the engine's own numbers.
  const lastNego = [...session.turns].reverse().find((t) => t.negotiation)?.negotiation;
  const main = character.negotiationMain;
  const offerCard = main
    ? lastNego
      ? lastNego.decision === "ACCEPT" || lastNego.decision === "CLOSE"
        ? { title: "Deal", text: lastNego.termsText ?? "", tone: "deal" as const }
        : lastNego.decision === "WALK"
          ? { title: "Offer withdrawn", text: "No deal", tone: "withdrawn" as const }
          : lastNego.decision === "FINAL_OFFER"
            ? { title: "Final offer on the table", text: lastNego.termsText ?? "", tone: "final" as const }
            : { title: "Offer on the table", text: lastNego.termsText ?? "", tone: "offer" as const }
      : {
          title: "Opening offer",
          text:
            main.unit === "usd"
              ? `$${main.open.toLocaleString("en-US")} ${main.label}`
              : `${main.open} ${main.label}`,
          tone: "offer" as const,
        }
    : undefined;

  return (
    <main data-sit={scenario.category} className="mx-auto max-w-4xl px-4 py-5 sm:px-6 lg:max-w-5xl">
      <div className="mb-4 flex items-center justify-between">
        <Link href="/" className="pop-btn pop-btn-secondary px-3.5 py-1.5 text-xs">
          <ArrowLeft className="h-3.5 w-3.5" />
          Everyone
        </Link>
        <Link href="/" className="font-display text-xl font-extrabold tracking-tight">
          Act<span className="rounded-md border-2 border-ink bg-warn-tint px-1">AKT</span>
        </Link>
      </div>

      {view === "chat" ? (
        <ChatInterface
          scenario={scenario}
          character={character}
          messages={session.messages}
          draft={draft}
          onDraftChange={handleDraftChange}
          onSend={handleSend}
          onEndEarly={() => setView("replay")}
          onViewReplay={() => setView("replay")}
          onReset={handleReset}
          turnNumber={session.engineMeta.turnNumber}
          maxTurns={character.maxTurns}
          outcome={session.outcome}
          outcomeLabel={session.outcomeLabel}
          isLoading={isLoading}
          errorMessage={errorMessage}
          retryCountdown={retryCountdown}
          providerBadge={providerBadge}
          showPrediction={showPrediction}
          cues={session.cues}
          silence={{ startedAt: clockStartedAt, graceMs, mode: inputMode, stopped: firstInputAt !== null || isLoading || paused || !silenceEventsLeft, category: scenario.category }}
          onVoiceStart={handleVoiceStart}
          handsFree={handsFree}
          onToggleHandsFree={() => {
            setHandsFree((h) => !h);
            setAutoSendAt(null);
          }}
          listenSignal={listenSignal}
          autoSendIn={autoSendAt !== null ? Math.max(0, Math.ceil((autoSendAt - now) / 1000)) : null}
          onCancelAutoSend={() => setAutoSendAt(null)}
          onTranscript={handleTranscript}
          onVoiceError={(m) => setErrorMessage(m)}
          vibe={
            session.engineMeta.turnNumber > 0
              ? awkwardLevel(session.engineMeta.awkwardness ?? 0)
              : undefined
          }
          onPredict={(p) => setSession((prev) => ({ ...prev, prediction: p }))}
          onSkipPrediction={() => setSession((prev) => ({ ...prev, predictionSkipped: true }))}
          offerCard={offerCard}
          face={{
            mood: session.currentState,
            awkwardness: session.engineMeta.awkwardness,
            lastTurn: session.turns[session.turns.length - 1],
          }}
          retryFromTurn={
            session.retry && session.engineMeta.turnNumber === session.retry.fromTurn - 1
              ? session.retry.fromTurn
              : undefined
          }
        />
      ) : (
        <ReplayDashboard
          scenario={scenario}
          character={character}
          turns={session.turns}
          outcomeLabel={session.outcomeLabel}
          outcome={session.outcome}
          onBackToChat={() => setView("chat")}
          onRetry={handleReset}
          prediction={session.prediction}
          guesses={session.guesses}
          onReveal={(g) => setSession((prev) => ({ ...prev, guesses: g }))}
          retry={session.retry}
          onRetryFromTurn={session.snapshots ? handleRetryFromTurn : undefined}
        />
      )}
    </main>
  );
}
