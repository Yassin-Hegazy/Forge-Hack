import { NextResponse } from "next/server";
import { ProviderConfigError, ProviderUnavailableError, RateLimitError } from "@/lib/llm/client";
import { transcribeAudio } from "@/lib/llm/stt";
import { checkRateLimit, clientKey } from "@/lib/rateLimit";

/** Vercel caps request bodies at ~4.5 MB; 60 s of Opus audio is well under 1 MB. */
const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED = ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav", "audio/x-m4a", "audio/aac"];

export async function POST(request: Request) {
  const limited = checkRateLimit(`stt:${clientKey(request)}`);
  if (!limited.ok) {
    return NextResponse.json(
      { error: `Too many voice messages. Try again in ${limited.retryAfterSeconds}s.`, code: "TOO_MANY_TURNS", retryAfterSeconds: limited.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSeconds) } }
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form data with an 'audio' file.", code: "BAD_REQUEST" }, { status: 400 });
  }
  const file = form.get("audio");
  if (!(file instanceof Blob) || file.size === 0) {
    return NextResponse.json({ error: "No audio received.", code: "BAD_REQUEST" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "That recording is too long. Keep it under a minute.", code: "TOO_LARGE" }, { status: 413 });
  }
  const type = (file.type || "audio/webm").split(";")[0];
  if (!ALLOWED.includes(type)) {
    return NextResponse.json({ error: `Unsupported audio type: ${type}`, code: "BAD_REQUEST" }, { status: 415 });
  }

  try {
    const ext = type.split("/")[1].replace("x-", "").replace("mpeg", "mp3");
    const result = await transcribeAudio(Buffer.from(await file.arrayBuffer()), `speech.${ext}`, type);
    if (!result.text) {
      return NextResponse.json({ error: "Didn't catch that. Try again a bit closer to the mic.", code: "NO_SPEECH" }, { status: 422 });
    }
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof RateLimitError) {
      return NextResponse.json(
        { error: `Voice limit reached. Wait ${err.retryAfterSeconds}s or type instead.`, code: "RATE_LIMITED", retryAfterSeconds: err.retryAfterSeconds },
        { status: 429, headers: { "Retry-After": String(err.retryAfterSeconds) } }
      );
    }
    if (err instanceof ProviderConfigError) {
      return NextResponse.json({ error: err.message, code: "VOICE_UNAVAILABLE" }, { status: 503 });
    }
    if (err instanceof ProviderUnavailableError) {
      return NextResponse.json({ error: `${err.message} You can type instead.`, code: "PROVIDER_UNAVAILABLE" }, { status: 503 });
    }
    console.error("[/api/transcribe] Unexpected error:", err);
    return NextResponse.json({ error: "Couldn't transcribe that. Try again or type instead.", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
