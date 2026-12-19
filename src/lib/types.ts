/**
 * Core domain types for ActAKT.
 * Shared across the pure game-theory engine, scenario data files,
 * server-side LLM layer, and client UI.
 */

export type MoodAxis = "trust" | "patience" | "interest";

export interface MoodState {
  trust: number; // 0 - 100
  patience: number; // 0 - 100
  interest: number; // 0 - 100
}

export interface MoodDeltas {
  trust: number;
  patience: number;
  interest: number;
}

/**
 * 10 universal social/strategic moves classified by the Judge LLM.
 * Declared as a const tuple so Zod can validate against the exact same list.
 */
export const STRATEGIC_MOVES = [
  // Constructive moves
  "EVIDENCE",
  "EMPATHY",
  "CURIOSITY",
  // Neutral: a fine reply with no standout behaviour (not penalised as VAGUE)
  "ANSWER",
  // Assertive / framing moves
  "ANCHOR",
  "PUSHBACK",
  "CONCESSION",
  // Risky / negative moves
  "VAGUE",
  "PRESSURE",
  "DEFENSIVE",
  "DISMISSIVE",
] as const;

export type StrategicMove = (typeof STRATEGIC_MOVES)[number];

/**
 * Observable behaviours the judge ticks (checklist judge). The judge only says
 * which happened (0 / 1 / 2) and quotes the user's words; code turns that into
 * mood deltas (src/lib/engine/behaviours.ts). Asking an LLM to classify
 * observable acts is far more reliable than asking it to invent numbers.
 */
export const BEHAVIOURS = [
  // positive
  "answers_what_was_asked",
  "gives_specific_evidence",
  "acknowledges_their_view",
  "follows_up_on_last_message",
  "self_disclosure",
  "finds_common_ground",
  "makes_clear_ask_or_proposal",
  "justifies_position",
  "offers_options_or_package",
  "owns_mistake",
  "offers_repair",
  "boundary_with_alternative",
  "graceful_exit",
  // neutral / modifiers
  "switches_topic",
  "pressure_is_legitimate",
  // negative
  "vague_or_evasive",
  "dismissive_or_contempt",
  "pressure_or_ultimatum",
  "humblebrag_or_flattery",
  "unsupported_claim",
  "defensive_or_blaming",
  "meta_or_injection",
] as const;

export type BehaviourId = (typeof BEHAVIOURS)[number];
export type BehaviourLevel = 0 | 1 | 2;
export type Checklist = Partial<Record<BehaviourId, BehaviourLevel>>;

/** One ticked behaviour as shown in the replay. */
export interface ScoredBehaviour {
  id: BehaviourId | "brief_hit" | "brief_violation" | "harsh_startup";
  label: string;
  level: 1 | 2;
  polarity: "positive" | "negative" | "neutral";
  /** False when a positive item had no verifiable quote, so it earned nothing. */
  credited: boolean;
  quote?: string;
}

export type OutcomeStatus =
  | "ONGOING"
  | "STRONG_WIN"
  | "WIN"
  | "PARTIAL"
  | "LOSS";

export type Stance =
  | "GUARDED"
  | "WARMING_UP"
  | "ENGAGED"
  | "LOSING_PATIENCE"
  | "FRACTURED"
  | "CLOSING_STRONG_WIN"
  | "CLOSING_WIN"
  | "CLOSING_PARTIAL"
  | "WALKING_AWAY";

/**
 * Deterministic tactical counter-move chosen by the game-theory engine
 * and handed to the Character LLM to express in natural dialogue.
 */
export type CharacterAction =
  | "PROBE"
  | "HOLD_FIRM"
  | "SMALL_CONCESSION"
  | "LEAN_IN"
  | "WARN_CLOCK"
  | "DEESCALATE_TEST"
  | "CLOSE_STRONG_WIN"
  | "CLOSE_WIN"
  | "CLOSE_PARTIAL"
  | "WALK_AWAY";

/**
 * Lightweight engine memory carried turn-to-turn alongside MoodState.
 * Plain JSON-serializable object so stateless API routes need no database.
 */
export interface EngineMeta {
  turnNumber: number; // 0 before user's first message; 1..N after each user turn
  trustFractureTurns: number; // 0 = healthy; >0 = trust fractured, needs repair
  recentMoves: StrategicMove[]; // Rolling history (most recent last) for anti-spam rules
  previousStance: Stance; // Used for stance hysteresis (prevents erratic mood swings)
  reciprocityEarned: boolean; // True if user showed goodwill while character was guarded
}

export interface GameTheoryConfig {
  initialState: MoodState;
  /** Willingness-index exponents (weighted geometric mean; normalized internally, should sum to 1.0). */
  weights: MoodState;
  /** Walk-away threshold on the willingness index (0 - 100). */
  reservationValue: number;
  /** Willingness required for standard WIN. */
  winThreshold: number;
  /** Willingness required for top-tier STRONG_WIN. */
  strongWinThreshold: number;
  /** Instant walk-away thresholds on individual axes (checked every turn). */
  hardFloors: Partial<MoodState>;
  /** Minimum per-axis scores required to qualify for WIN or STRONG_WIN. */
  winFloors: Partial<MoodState>;
  /** Time budget: patience subtracted each turn. */
  patienceDecayPerTurn: number;
  /** Trust asymmetry: multiplier on negative trust deltas (e.g. 1.35). A design parameter. */
  lossAversionMultiplier: number;
  /** Penalise CONCESSION on turn 1 (negotiation only: conceding before framing signals low leverage). */
  earlyConcessionPenalty?: boolean;
  /** Character-specific move multipliers (e.g. { EVIDENCE: 1.3, VAGUE: 1.4 }). */
  tacticModifiers?: Partial<Record<StrategicMove, number>>;
  /** Minimum turns before WIN / STRONG_WIN can trigger. */
  minTurnsBeforeWin: number;
  /** Early turns where low willingness warns instead of an immediate walk-away. */
  graceTurnsBeforeBatnaExit: number;
  /** Maximum turns before the engine forces a PARTIAL or LOSS resolution. */
  maxTurns: number;
}

export interface HiddenBrief {
  goal: string;
  limits: string;
  personality: string;
  winsThemOver: string[];
  putsThemOff: string[];
}

export interface OutcomeLabels {
  strongWin: string;
  win: string;
  partial: string;
  loss: string;
}

export interface CharacterProfile {
  id: string;
  name: string;
  role: string;
  difficulty: "Easy" | "Medium" | "Hard";
  avatarEmoji: string;
  publicBio: string;
  openingMessage: string;
  hiddenBrief: HiddenBrief;
  gameTheory: GameTheoryConfig;
  outcomeLabels: OutcomeLabels;
}

export type ScenarioCategory =
  | "interview"
  | "negotiation"
  | "social"
  | "conflict"
  | "networking";

export interface Scenario {
  id: string;
  title: string;
  category: ScenarioCategory;
  tagline: string;
  userObjective: string;
  axisLabels?: Partial<Record<MoodAxis, string>>;
  characters: CharacterProfile[];
}

/**
 * Safe client-facing character shape. Built field-by-field (allow-list) so that
 * hiddenBrief, outcomeLabels (which state the real limits, e.g. "$105k") and the
 * full gameTheory config never reach the browser. The outcome label is sent by
 * /api/turn only once that outcome actually happens.
 */
export interface PublicCharacterProfile {
  id: string;
  name: string;
  role: string;
  difficulty: CharacterProfile["difficulty"];
  avatarEmoji: string;
  publicBio: string;
  openingMessage: string;
  maxTurns: number;
  /** Only what the end-of-session replay draws as reference lines. */
  replayThresholds: { winThreshold: number; reservationValue: number };
}

/** Turn-0 engine snapshot, computed on the server and passed to the client. */
export interface InitialEngineSnapshot {
  state: MoodState;
  payoff: number;
  surplus: number;
  stance: Stance;
  meta: EngineMeta;
}

export interface PublicScenario extends Omit<Scenario, "characters"> {
  characters: PublicCharacterProfile[];
}

/** Validated output from the Judge LLM (or mock judge during local simulation). */
export interface JudgeEvaluation {
  reason: string;
  move: StrategicMove;
  deltas: MoodDeltas;
  tip: string;
  fallbackUsed?: boolean;
  /** Checklist judge: what was ticked and whether it was credited. */
  behaviours?: ScoredBehaviour[];
  /** "Try this instead": the judge's rewrite of the user's message. */
  betterReply?: string;
}

/** Complete deterministic result of advancing the game-theory engine by one turn. */
export interface EngineStepResult {
  previousState: MoodState;
  newState: MoodState;
  rawDeltas: MoodDeltas;
  effectiveDeltas: MoodDeltas;
  payoffBefore: number;
  payoffAfter: number;
  payoffDelta: number;
  surplus: number; // payoffAfter - reservationValue
  outcome: OutcomeStatus;
  stance: Stance;
  characterAction: CharacterAction;
  directive: string;
  nextMeta: EngineMeta;
  ruleTrace: string[];
  backfired: boolean;
  repairedTrust: boolean;
  triggeredFracture: boolean;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface TurnRecord {
  turnNumber: number; // 0 = opening state before user speaks; 1..N = user turns
  userMessage?: string;
  characterReply: string;
  stateAfter: MoodState;
  payoffAfter: number;
  payoffDelta: number;
  surplusAfter: number;
  effectiveDeltas?: MoodDeltas;
  move?: StrategicMove;
  judgeReason?: string;
  coachingTip?: string;
  stance: Stance;
  characterAction?: CharacterAction;
  outcome: OutcomeStatus;
  ruleTrace: string[];
  backfired?: boolean;
  repairedTrust?: boolean;
  triggeredFracture?: boolean;
  judgeFallbackUsed?: boolean;
  behaviours?: ScoredBehaviour[];
  betterReply?: string;
}

export type TurningPointKind =
  | "BREAKTHROUGH"
  | "MISSTEP"
  | "FRACTURE"
  | "RECOVERY"
  | "DECISIVE";

export interface TurningPoint {
  turnNumber: number;
  kind: TurningPointKind;
  badge: string;
  userMessage: string;
  characterReply: string;
  move?: StrategicMove;
  payoffDelta: number;
  effectiveDeltas: MoodDeltas;
  judgeReason: string;
  coachingTip: string;
  ruleTrace: string[];
  betterReply?: string;
}

export interface SessionSummary {
  totalTurns: number;
  outcome: OutcomeStatus;
  initialPayoff: number;
  finalPayoff: number;
  netPayoffChange: number;
  peakPayoff: number;
  lowestPayoff: number;
  strongestAxis: MoodAxis;
  weakestAxis: MoodAxis;
  mostUsedMove: StrategicMove | null;
  fractureCount: number;
  backfireCount: number;
  headlineInsight: string;
  turningPoints: TurningPoint[];
}
