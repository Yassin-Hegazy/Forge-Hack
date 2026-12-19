import OpenAI from "openai";

export type LLMProviderName = "groq" | "cerebras" | "mock";

export class RateLimitError extends Error {
  readonly retryAfterSeconds: number;
  readonly provider: LLMProviderName;

  constructor(retryAfterSeconds: number, provider: LLMProviderName, message?: string) {
    super(
      message ??
        `Rate limit reached on ${provider}. Please retry in ${retryAfterSeconds}s.`
    );
    this.name = "RateLimitError";
    this.retryAfterSeconds = retryAfterSeconds;
    this.provider = provider;
  }
}

export class ProviderConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderConfigError";
  }
}

interface ProviderConfig {
  name: Exclude<LLMProviderName, "mock">;
  apiKey: string;
  baseURL: string;
  model: string;
}

const PROVIDER_DEFAULTS: Record<
  Exclude<LLMProviderName, "mock">,
  { baseURL: string; defaultModel: string; keyEnv: string; modelEnv: string }
> = {
  // llama-3.3-70b was shut down on Groq (Aug 2026) and deprecated on Cerebras (Feb 2026).
  groq: {
    baseURL: "https://api.groq.com/openai/v1",
    defaultModel: "openai/gpt-oss-120b",
    keyEnv: "GROQ_API_KEY",
    modelEnv: "GROQ_MODEL",
  },
  cerebras: {
    baseURL: "https://api.cerebras.ai/v1",
    defaultModel: "gpt-oss-120b",
    keyEnv: "CEREBRAS_API_KEY",
    modelEnv: "CEREBRAS_MODEL",
  },
};

function readProviderConfig(
  name: Exclude<LLMProviderName, "mock">
): ProviderConfig | null {
  const def = PROVIDER_DEFAULTS[name];
  const apiKey = process.env[def.keyEnv]?.trim();
  if (!apiKey) return null;
  const model = process.env[def.modelEnv]?.trim() || def.defaultModel;
  return {
    name,
    apiKey,
    baseURL: def.baseURL,
    model,
  };
}

/**
 * Resolves the requested primary provider from env vars.
 * Set LLM_PROVIDER=mock for offline testing with zero API keys.
 */
export function getConfiguredProviderName(): LLMProviderName {
  const raw = process.env.LLM_PROVIDER?.trim().toLowerCase();
  if (raw === "mock") return "mock";
  if (raw === "cerebras") return "cerebras";
  return "groq";
}

export interface ChatCompletionParams {
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  temperature: number;
  maxTokens: number;
  jsonMode?: boolean;
}

export interface ChatCompletionResult {
  content: string;
  provider: Exclude<LLMProviderName, "mock">;
}

export class ProviderUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderUnavailableError";
  }
}

function statusOf(err: unknown): number | undefined {
  if (typeof err === "object" && err !== null && "status" in err) {
    const st = (err as { status?: unknown }).status;
    return typeof st === "number" ? st : undefined;
  }
  return undefined;
}

/**
 * Errors worth trying the backup provider for: rate limits, timeouts,
 * connection failures, server errors, and a missing/retired model (404).
 * Bad requests (400/422) and auth errors (401/403) are ours to fix, so the
 * backup wouldn't help.
 */
export function isFailoverError(err: unknown): boolean {
  if (isRateLimitError(err)) return true;
  if (err instanceof OpenAI.APIConnectionTimeoutError || err instanceof OpenAI.APIConnectionError) return true;
  const st = statusOf(err);
  return st === 404 || (st !== undefined && st >= 500);
}

function isRateLimitError(err: unknown): boolean {
  if (err instanceof OpenAI.RateLimitError) return true;
  if (
    typeof err === "object" &&
    err !== null &&
    "status" in err &&
    (err as { status?: number }).status === 429
  ) {
    return true;
  }
  return false;
}

function extractRetryAfterSeconds(err: unknown): number {
  if (typeof err === "object" && err !== null && "headers" in err) {
    const headers = (err as { headers?: unknown }).headers;
    let raw: string | null | undefined;
    if (headers instanceof Headers) {
      raw = headers.get("retry-after");
    } else if (typeof headers === "object" && headers !== null) {
      const rec = headers as Record<string, string | undefined>;
      raw = rec["retry-after"] ?? rec["Retry-After"];
    }
    if (raw) {
      const parsed = Number.parseFloat(raw);
      if (Number.isFinite(parsed) && parsed > 0) {
        return Math.min(60, Math.ceil(parsed));
      }
    }
  }
  return 15;
}

async function callSingleProvider(
  cfg: ProviderConfig,
  params: ChatCompletionParams
): Promise<ChatCompletionResult> {
  const client = new OpenAI({
    apiKey: cfg.apiKey,
    baseURL: cfg.baseURL,
    maxRetries: 0, // Handle 429 cleanly ourselves for fast backup failover & user feedback
    timeout: 20_000,
  });

  // gpt-oss models "think" before answering, and that thinking counts toward the
  // token limit. Keep it short so the actual answer isn't cut off.
  const isReasoningModel = /gpt-oss/i.test(cfg.model);

  const completion = await client.chat.completions.create({
    model: cfg.model,
    messages: params.messages,
    temperature: params.temperature,
    // max_tokens is deprecated on both Groq and Cerebras
    max_completion_tokens: params.maxTokens,
    ...(isReasoningModel ? { reasoning_effort: "low" as const } : {}),
    ...(params.jsonMode
      ? { response_format: { type: "json_object" as const } }
      : {}),
  });

  const choice = completion.choices[0];
  const content = choice?.message?.content?.trim() ?? "";
  if (!content) {
    console.warn(
      `[llm] Empty content from ${cfg.name}/${cfg.model} (finish_reason=${choice?.finish_reason ?? "unknown"}). ` +
        "If finish_reason is 'length', the token limit was used up by reasoning."
    );
  }
  return { content, provider: cfg.name };
}

/**
 * Executes a chat completion against the configured primary provider (Groq by default),
 * with automatic failover to the backup provider on rate limits, timeouts, outages and
 * missing models, if a backup key is configured.
 */
export async function runChatCompletion(
  params: ChatCompletionParams
): Promise<ChatCompletionResult> {
  const primaryName = getConfiguredProviderName();
  if (primaryName === "mock") {
    throw new ProviderConfigError(
      "runChatCompletion called while LLM_PROVIDER=mock."
    );
  }

  const backupName: Exclude<LLMProviderName, "mock"> =
    primaryName === "groq" ? "cerebras" : "groq";

  const primaryCfg = readProviderConfig(primaryName);
  const backupCfg = readProviderConfig(backupName);

  if (!primaryCfg && !backupCfg) {
    throw new ProviderConfigError(
      `Missing ${PROVIDER_DEFAULTS[primaryName].keyEnv}. Add it to .env.local or set LLM_PROVIDER=mock to test offline.`
    );
  }

  const activePrimary = primaryCfg ?? (backupCfg as ProviderConfig);
  const activeBackup = primaryCfg && backupCfg ? backupCfg : null;

  try {
    return await callSingleProvider(activePrimary, params);
  } catch (err) {
    if (!isFailoverError(err)) throw err;
    if (!isRateLimitError(err)) {
      console.warn(`[llm] ${activePrimary.name} failed (${statusOf(err) ?? (err as Error).name}); ${activeBackup ? `trying ${activeBackup.name}` : "no backup configured"}`);
    }
    if (activeBackup) {
      try {
        return await callSingleProvider(activeBackup, params);
      } catch (backupErr) {
        if (isRateLimitError(backupErr)) {
          throw new RateLimitError(extractRetryAfterSeconds(backupErr), activeBackup.name);
        }
        if (isFailoverError(backupErr)) {
          throw new ProviderUnavailableError("Both AI providers are unavailable right now.");
        }
        throw backupErr;
      }
    }
    if (isRateLimitError(err)) {
      throw new RateLimitError(extractRetryAfterSeconds(err), activePrimary.name);
    }
    throw new ProviderUnavailableError(`The AI provider (${activePrimary.name}) is unavailable right now.`);
  }
}
