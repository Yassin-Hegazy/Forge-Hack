import OpenAI, { toFile } from "openai";
import { countFillers, type Delivery } from "@/lib/engine/conversationFlow";
import { ProviderConfigError, ProviderUnavailableError, RateLimitError, isFailoverError } from "./client";

/**
 * Speech-to-text via Groq Whisper (whisper-large-v3-turbo). Returns the text
 * plus delivery measurements from the word timestamps: pace, the longest pause
 * mid-answer, silence before the first word, and filler words.
 *
 * Whisper normally cleans up disfluencies, so the prompt is written with
 * fillers in it, which nudges the model to keep "um", "uh" and "like,".
 * This measures DELIVERY, not emotion: vocal emotion recognition isn't reliable
 * enough to score people on.
 */

const STT_MODEL_DEFAULT = "whisper-large-v3-turbo";
const DISFLUENT_PROMPT = "Umm, so, like, I was, uh... hmm, you know, I mean, yeah. Okay.";

interface WhisperWord {
  word: string;
  start: number;
  end: number;
}

interface WhisperVerbose {
  text?: string;
  duration?: number;
  words?: WhisperWord[];
  segments?: Array<{ start: number; end: number; text: string }>;
}

export function deliveryFromTranscript(v: WhisperVerbose): { text: string; delivery: Delivery } {
  const text = (v.text ?? "").trim();
  const words = (v.words ?? []).filter((w) => w.word.trim().length > 0);
  // Fall back to segment boundaries if word timestamps aren't returned.
  const marks: Array<{ start: number; end: number }> =
    words.length > 0 ? words : (v.segments ?? []).map((s) => ({ start: s.start, end: s.end }));

  const wordTotal = words.length || text.split(/\s+/).filter(Boolean).length;
  let longestPause = 0;
  for (let i = 1; i < marks.length; i++) {
    longestPause = Math.max(longestPause, marks[i].start - marks[i - 1].end);
  }
  const first = marks[0]?.start ?? 0;
  const last = marks[marks.length - 1]?.end ?? v.duration ?? 0;
  const span = Math.max(0, last - first);

  return {
    text,
    delivery: {
      durationMs: Math.round((v.duration ?? last) * 1000),
      words: wordTotal,
      wpm: span > 1 ? Math.round((wordTotal / span) * 60) : 0,
      fillers: countFillers(text),
      longestPauseMs: Math.round(Math.max(0, longestPause) * 1000),
      leadingSilenceMs: Math.round(Math.max(0, first) * 1000),
    },
  };
}

export async function transcribeAudio(
  audio: Buffer,
  filename: string,
  mimeType: string
): Promise<{ text: string; delivery: Delivery }> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey || process.env.LLM_PROVIDER?.trim().toLowerCase() === "mock") {
    throw new ProviderConfigError("Voice input needs a Groq API key (GROQ_API_KEY) and a non-mock LLM_PROVIDER.");
  }
  const client = new OpenAI({
    apiKey,
    baseURL: "https://api.groq.com/openai/v1",
    maxRetries: 0,
    timeout: 20_000,
  });

  try {
    const result = (await client.audio.transcriptions.create({
      file: await toFile(audio, filename, { type: mimeType }),
      model: process.env.GROQ_STT_MODEL?.trim() || STT_MODEL_DEFAULT,
      response_format: "verbose_json",
      timestamp_granularities: ["word", "segment"],
      language: "en",
      temperature: 0,
      prompt: DISFLUENT_PROMPT,
    })) as unknown as WhisperVerbose;
    return deliveryFromTranscript(result);
  } catch (err) {
    if (err instanceof OpenAI.RateLimitError) {
      const raw = err.headers?.get?.("retry-after");
      const secs = raw ? Math.ceil(Number.parseFloat(raw)) : 15;
      throw new RateLimitError(Number.isFinite(secs) ? Math.min(60, secs) : 15, "groq");
    }
    if (isFailoverError(err)) {
      throw new ProviderUnavailableError("Voice transcription is unavailable right now.");
    }
    throw err;
  }
}
