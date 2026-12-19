/**
 * Per-IP sliding-window rate limit for /api/turn.
 *
 * In-memory, so on serverless each warm instance keeps its own window: it won't
 * stop a determined attacker spread across instances, but it does stop a single
 * script or an over-eager tab from burning the shared free-tier LLM quota.
 * Configure with TURN_RATE_LIMIT (turns per window, default 30) and
 * TURN_RATE_WINDOW_SECONDS (default 600).
 */

const hits = new Map<string, number[]>();
let lastSweep = 0;

function config() {
  const limit = Number.parseInt(process.env.TURN_RATE_LIMIT ?? "", 10);
  const windowS = Number.parseInt(process.env.TURN_RATE_WINDOW_SECONDS ?? "", 10);
  return {
    limit: Number.isFinite(limit) && limit > 0 ? limit : 30,
    windowMs: (Number.isFinite(windowS) && windowS > 0 ? windowS : 600) * 1000,
  };
}

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip")?.trim();
  return ip || "unknown";
}

/** Records one request; returns how long to wait if over the limit. */
export function checkRateLimit(
  key: string,
  now: number = Date.now()
): { ok: true } | { ok: false; retryAfterSeconds: number } {
  const { limit, windowMs } = config();

  // Occasionally drop idle keys so the map can't grow without bound.
  if (now - lastSweep > windowMs) {
    for (const [k, times] of hits) {
      if (times.length === 0 || now - times[times.length - 1] > windowMs) hits.delete(k);
    }
    lastSweep = now;
  }

  const times = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (times.length >= limit) {
    hits.set(key, times);
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((times[0] + windowMs - now) / 1000)) };
  }
  times.push(now);
  hits.set(key, times);
  return { ok: true };
}

/** Test helper. */
export function resetRateLimit(): void {
  hits.clear();
  lastSweep = 0;
}
