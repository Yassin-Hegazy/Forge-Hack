import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { ChatMessage, EngineMeta, MoodState } from "./types";
import { EngineMetaSchema, MoodSchema } from "./schemas";

/**
 * SIGNED ENGINE STATE (server only)
 *
 * The browser carries the hidden mood and engine memory between turns (there's
 * no database), so without a check a user could edit their trust in devtools,
 * rewind the negotiation, or rewrite what the character said. The server signs
 * every state it hands out together with a fingerprint of the conversation so
 * far, and refuses any request whose state or history doesn't match.
 *
 * Secret: STATE_SECRET if set; otherwise derived from the provider API key, so
 * every serverless instance agrees without extra setup. In offline mock mode
 * with no keys, a fixed development secret is used.
 */

let warned = false;

function secret(): string {
  const explicit = process.env.STATE_SECRET?.trim();
  if (explicit) return explicit;
  const key = process.env.GROQ_API_KEY?.trim() || process.env.CEREBRAS_API_KEY?.trim();
  if (key) return createHash("sha256").update(`actakt-state:${key}`).digest("hex");
  if (!warned) {
    console.warn("[state] No STATE_SECRET or API key set; using the development signing secret.");
    warned = true;
  }
  return "actakt-dev-only-state-secret";
}

/** JSON with sorted keys and no undefined values, so equal data signs equally. */
function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
}

function historyDigest(messages: ChatMessage[]): string {
  const normalised = messages.map((m) => ({ role: m.role, content: m.content.trim() }));
  return createHash("sha256").update(canonical(normalised)).digest("base64url");
}

/**
 * Signs a state. `history` is the conversation as it stands after this state
 * was produced (ending with the character's message).
 */
export function signState(params: {
  scenarioId: string;
  characterId: string;
  state: MoodState;
  meta: EngineMeta;
  history: ChatMessage[];
}): string {
  // Normalise through the same schemas the route validates with.
  const payload = canonical({
    v: 1,
    scenarioId: params.scenarioId,
    characterId: params.characterId,
    state: MoodSchema.parse(params.state),
    meta: EngineMetaSchema.parse(params.meta),
    history: historyDigest(params.history),
  });
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function verifyState(
  token: string,
  params: Parameters<typeof signState>[0]
): boolean {
  let expected: string;
  try {
    expected = signState(params);
  } catch {
    return false;
  }
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
