"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square } from "lucide-react";
import type { Delivery } from "@/lib/engine/conversationFlow";

const MAX_SECONDS = 60;
/** Mic level that counts as speech, and how long a quiet gap ends the turn (hands-free). */
const SPEECH_LEVEL = 0.03;
const END_OF_TURN_MS = 1500;

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  return undefined;
}

/**
 * Did the voice trail off? Compares the loudness of the last quarter of the
 * voiced audio with the rest. Measured in the browser from the mic level.
 */
function detectTrailingOff(levels: number[]): boolean {
  const voiced = levels.filter((l) => l > 0.02);
  if (voiced.length < 12) return false;
  const cut = Math.floor(voiced.length * 0.75);
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  return mean(voiced.slice(cut)) < 0.55 * mean(voiced.slice(0, cut));
}

/**
 * Tap to talk, tap to stop. The recording is transcribed by Whisper on the
 * server; the text lands in the message box so you can fix mistakes.
 *
 * Hands-free mode: listening starts by itself when it's your turn (listenSignal),
 * your turn "starts" when you actually begin speaking, and recording stops after
 * ~1.5s of quiet, like a pause at the end of a sentence.
 */
export function VoiceInput({
  disabled,
  onStart,
  onTranscript,
  onError,
  handsFree = false,
  listenSignal = 0,
}: {
  disabled?: boolean;
  onStart: () => void;
  onTranscript: (text: string, delivery: Delivery) => void;
  onError: (message: string) => void;
  handsFree?: boolean;
  listenSignal?: number;
}) {
  const [status, setStatus] = useState<"idle" | "recording" | "transcribing">("idle");
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const levels = useRef<number[]>([]);
  const cleanup = useRef<() => void>(() => {});
  const tick = useRef<number | null>(null);
  const heard = useRef(false);
  const discard = useRef(false);

  useEffect(() => () => cleanup.current(), []);

  // Hands-free: start listening whenever it becomes your turn.
  useEffect(() => {
    if (handsFree && listenSignal > 0 && !disabled && status === "idle") void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listenSignal, handsFree]);

  // If the turn is taken away (e.g. they spoke first after your silence) before
  // you said anything, quietly drop the recording.
  useEffect(() => {
    if (disabled && status === "recording" && !heard.current) cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled]);

  function cancel() {
    discard.current = true;
    stop();
  }

  async function start() {
    if (status !== "idle" || disabled) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      onError("Voice isn't supported in this browser. You can type instead.");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      onError("Microphone access was blocked. Allow it in your browser, or type instead.");
      return;
    }
    heard.current = false;
    discard.current = false;
    // Hands-free: your turn starts when you start speaking, not when the mic opens.
    if (!handsFree) onStart();

    // Mic level sampling: trailing-off check, and end-of-turn detection.
    const ctx = new AudioContext();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    levels.current = [];
    let lastVoiceAt = 0;
    const sampler = window.setInterval(() => {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += v * v;
      const level = Math.sqrt(sum / buf.length);
      levels.current.push(level);
      if (level > SPEECH_LEVEL) {
        if (!heard.current) {
          heard.current = true;
          if (handsFree) onStart();
        }
        lastVoiceAt = Date.now();
      } else if (handsFree && heard.current && Date.now() - lastVoiceAt > END_OF_TURN_MS) {
        stop();
      }
    }, 100);

    const mimeType = pickMimeType();
    const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    chunks.current = [];
    rec.ondataavailable = (e) => e.data.size > 0 && chunks.current.push(e.data);
    rec.onstop = () => void upload(rec.mimeType || mimeType || "audio/webm");
    recorder.current = rec;

    cleanup.current = () => {
      window.clearInterval(sampler);
      if (tick.current) window.clearInterval(tick.current);
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close().catch(() => {});
    };

    rec.start();
    setSeconds(0);
    setStatus("recording");
    const startedAt = Date.now();
    tick.current = window.setInterval(() => {
      const s = Math.floor((Date.now() - startedAt) / 1000);
      setSeconds(s);
      if (s >= MAX_SECONDS) stop();
    }, 250);
  }

  function stop() {
    if (recorder.current && recorder.current.state === "recording") {
      recorder.current.stop();
    }
  }

  async function upload(mimeType: string) {
    const trailingOff = detectTrailingOff(levels.current);
    cleanup.current();
    if (discard.current || (handsFree && !heard.current)) {
      setStatus("idle");
      return;
    }
    setStatus("transcribing");
    try {
      const blob = new Blob(chunks.current, { type: mimeType.split(";")[0] });
      const form = new FormData();
      form.append("audio", blob, "speech");
      const res = await fetch("/api/transcribe", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(data.error ?? "Couldn't transcribe that. Try again or type instead.");
        return;
      }
      const delivery = data.delivery as Delivery;
      // Hands-free: the wait before speaking is already measured from speech onset.
      onTranscript(data.text as string, { ...delivery, trailingOff, ...(handsFree ? { leadingSilenceMs: 0 } : {}) });
    } catch {
      onError("Network error while transcribing. Try again or type instead.");
    } finally {
      setStatus("idle");
    }
  }

  return (
    <button
      type="button"
      onClick={status === "recording" ? stop : start}
      disabled={disabled || status === "transcribing"}
      title={status === "recording" ? "Stop and transcribe" : "Speak your reply"}
      className={`pop-btn h-[46px] min-w-[46px] px-3 text-sm ${
        status === "recording" ? "animate-pulse bg-bad-tint text-ink shadow-[2px_2px_0_#111]" : "pop-btn-secondary"
      }`}
    >
      {status === "recording" ? (
        <>
          <Square className="h-4 w-4" />
          <span className="font-mono text-xs">{handsFree && !heard.current ? "Listening" : `${seconds}s`}</span>
        </>
      ) : status === "transcribing" ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Mic className="h-4 w-4" />
      )}
    </button>
  );
}
