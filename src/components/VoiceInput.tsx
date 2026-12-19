"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square } from "lucide-react";
import type { Delivery } from "@/lib/engine/conversationFlow";

const MAX_SECONDS = 60;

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
 */
export function VoiceInput({
  disabled,
  onStart,
  onTranscript,
  onError,
}: {
  disabled?: boolean;
  onStart: () => void;
  onTranscript: (text: string, delivery: Delivery) => void;
  onError: (message: string) => void;
}) {
  const [status, setStatus] = useState<"idle" | "recording" | "transcribing">("idle");
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const levels = useRef<number[]>([]);
  const cleanup = useRef<() => void>(() => {});
  const tick = useRef<number | null>(null);

  useEffect(() => () => cleanup.current(), []);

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
    onStart();

    // Mic level sampling for the trailing-off check.
    const ctx = new AudioContext();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    levels.current = [];
    const sampler = window.setInterval(() => {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += v * v;
      levels.current.push(Math.sqrt(sum / buf.length));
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
      onTranscript(data.text as string, { ...(data.delivery as Delivery), trailingOff });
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
      className={`inline-flex h-[46px] min-w-[46px] items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-45 ${
        status === "recording"
          ? "animate-pulse bg-rose-600 text-white"
          : "border border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-violet-500/60"
      }`}
    >
      {status === "recording" ? (
        <>
          <Square className="h-4 w-4" />
          <span className="font-mono text-xs">{seconds}s</span>
        </>
      ) : status === "transcribing" ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Mic className="h-4 w-4" />
      )}
    </button>
  );
}
