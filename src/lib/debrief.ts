import type { EngineMeta, MoodState, OutcomeStatus, TurnRecord } from "./types";

/**
 * Debrief features (client-side, no LLM calls):
 *  - Pre-chat prediction + calibration: the weakest performers overestimate
 *    themselves most (Louie et al., CHI '26), and self-efficacy mostly follows
 *    past performance (Sitzmann & Yeo 2013). Predicting the outcome and seeing
 *    the real one is how confidence becomes accurate instead of inflated.
 *  - Predict -> reveal: debriefs work best when the learner discovers the lesson
 *    (Tannenbaum & Cerasoli 2013, d = .67), so the user guesses the turning
 *    points before the chart is shown.
 *  - Retry from a turn: comparing two versions of the same moment is what
 *    transferred in negotiation training (Loewenstein, Thompson & Gentner 2003).
 *  - Negotiation target / walk-away set beforehand protects against reading the
 *    counterpart's shrinking concessions as "I'm at my limit" (Tey et al. 2021).
 */

export type PredictedOutcome = "WIN" | "PARTIAL" | "LOSS";

export interface Prediction {
  outcome: PredictedOutcome;
  confidence: 1 | 2 | 3 | 4 | 5;
  /** Negotiation only: the user's target and walk-away for the main issue. */
  target?: number;
  walkAway?: number;
}

export interface Guesses {
  won: number | null;
  lost: number | null;
}

/** Engine state after each turn (index = turn number), for "retry from here". */
export interface Snapshot {
  currentState: MoodState;
  engineMeta: EngineMeta;
  messagesLength: number;
  /** Server signature for this state, so a retry can resume from it. */
  stateToken?: string;
}

export interface RetryInfo {
  fromTurn: number;
  original: TurnRecord;
  originalOutcome: OutcomeStatus;
  originalFinalPayoff: number;
  originalOutcomeLabel?: string;
}

export function toPredicted(outcome: OutcomeStatus): PredictedOutcome | null {
  if (outcome === "STRONG_WIN" || outcome === "WIN") return "WIN";
  if (outcome === "PARTIAL") return "PARTIAL";
  if (outcome === "LOSS") return "LOSS";
  return null;
}

export const PREDICTED_LABEL: Record<PredictedOutcome, string> = {
  WIN: "Win them over",
  PARTIAL: "Partial / stalemate",
  LOSS: "They walk away",
};

// ---- Calibration history (localStorage, per browser) ------------------------

const CAL_KEY = "actakt_calibration_v1";

export interface CalibrationEntry {
  characterId: string;
  predicted: PredictedOutcome;
  confidence: number;
  actual: PredictedOutcome;
  at: number;
}

export function readCalibration(): CalibrationEntry[] {
  try {
    const raw = window.localStorage.getItem(CAL_KEY);
    const parsed = raw ? (JSON.parse(raw) as CalibrationEntry[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordCalibration(entry: CalibrationEntry): void {
  try {
    const all = [...readCalibration(), entry].slice(-100);
    window.localStorage.setItem(CAL_KEY, JSON.stringify(all));
  } catch {
    // storage unavailable: calibration history is a convenience only
  }
}

export interface CalibrationStats {
  runs: number;
  hits: number;
  confidentRuns: number;
  confidentHits: number;
  overconfident: number; // predicted better than reality
  underconfident: number; // predicted worse than reality
}

const RANK: Record<PredictedOutcome, number> = { LOSS: 0, PARTIAL: 1, WIN: 2 };

export function calibrationStats(entries: CalibrationEntry[]): CalibrationStats {
  const s: CalibrationStats = { runs: 0, hits: 0, confidentRuns: 0, confidentHits: 0, overconfident: 0, underconfident: 0 };
  for (const e of entries) {
    s.runs++;
    const hit = e.predicted === e.actual;
    if (hit) s.hits++;
    if (e.confidence >= 4) {
      s.confidentRuns++;
      if (hit) s.confidentHits++;
    }
    if (RANK[e.predicted] > RANK[e.actual]) s.overconfident++;
    if (RANK[e.predicted] < RANK[e.actual]) s.underconfident++;
  }
  return s;
}
