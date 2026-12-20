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
  // positive, from the OB course (lecture notes are the source of truth)
  "situational_inquiry",
  "summarizes_their_point",
  "third_story_framing",
  "emotional_awareness",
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
  "contradicts_earlier_claim",
  "meta_or_injection",
  // negative, from the OB course
  "internal_attribution",
  "self_serving_blame",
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
  /** Typed trust fracture (optional so older saved sessions still load). */
  fractureType?: TrustBasis | null;
  /** Trust lost in the breach that opened the fracture. */
  fractureLost?: number;
  /** Consecutive clean turns since an integrity breach (3 repairs it). */
  cleanStreak?: number;
  /** Integrity breach: trust can't exceed this for the rest of the session. */
  trustCeiling?: number | null;
  /** Running awkwardness of the conversation, 0..100 (decays each turn). */
  awkwardness?: number;
  /** Negotiation offer state (negotiation characters only). */
  nego?: NegoState;
}

/** What kind of trust a change concerns (Kim et al. 2004: they behave differently). */
export type TrustBasis = "competence" | "integrity";

// ---------------------------------------------------------------------------
// Negotiation offer model
// ---------------------------------------------------------------------------

export type NegoIssueId = "base" | "signing" | "equity" | "review";

export interface NegoIssue {
  id: NegoIssueId;
  label: string;
  unit: "usd" | "percent" | "flag";
  /** Opening value the counterpart offers. */
  open: number;
  /** The counterpart's secret limit. Server-only (never in prompts or the client). */
  reservation: number;
  /** Rounding step for offers. */
  step: number;
  /** How much this issue costs the counterpart (weights sum to 1). Also the user's value weight. */
  weight: number;
}

export interface NegotiationConfig {
  issues: NegoIssue[];
  /** Concession curve shape: > 1 = Conceder (big early steps that shrink). */
  beta: number;
  /** Share of the hidden range reachable at the start (e.g. 0.35). */
  baseReach: number;
}

/** Client-carried negotiation state. Contains no reservation values. */
export interface NegoState {
  offer: Partial<Record<NegoIssueId, number>>;
  reach: number;
  lastAsk: Partial<Record<NegoIssueId, number>>;
  asked: boolean;
  boostsUsed: number;
  packageBoostsUsed: number;
  offenseStreak: number;
  /** Set when a deal closes. */
  deal?: Partial<Record<NegoIssueId, number>>;
}

export type NegotiationAsk = Partial<Record<NegoIssueId, number>>;

export interface NegotiationTurnInfo {
  offer: Partial<Record<NegoIssueId, number>>;
  ask?: NegotiationAsk;
  decision: "COUNTER" | "ACCEPT" | "CLOSE" | "WALK" | "FINAL_OFFER";
  /** Share of the possible range captured (0..1), when a deal or final offer exists. */
  dealScore?: number;
  /** Human-readable terms, e.g. "$101,500 base + $2,000 signing". */
  termsText?: string;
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
  /**
   * This person runs the conversation (interviewer, recruiter, negotiator): when
   * they're unconvinced they ask a pointed question instead of going quiet.
   * Peers and strangers leave it to the user to carry the conversation.
   */
  leadsConversation?: boolean;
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
  /** Negotiation characters: numeric offer model. Server-only. */
  negotiation?: NegotiationConfig;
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
  /** Negotiation only: the main issue's PUBLIC opening (never the limit). */
  negotiationMain?: { label: string; unit: "usd" | "percent" | "flag"; open: number };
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
  /** Code-derived: which kind of trust this turn's trust change concerns. */
  trustBasis?: TrustBasis;
  /** Contempt (level 2) or a caught contradiction: opens a fracture regardless of size. */
  severeBreach?: boolean;
  /** Negotiation: figures the user asked for, verified against their text. */
  ask?: NegotiationAsk;
  /** Negotiation: the user clearly accepted the character's latest offer. */
  acceptsOffer?: boolean;
  /** Running awkwardness after this turn (computed in conversationFlow.ts). */
  awkwardness?: number;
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
  /** Human outcome text on a final turn (computed for negotiations). */
  outcomeLabel?: string;
  /** Whether the character may ask a question back this turn. */
  askBack?: boolean;
  /** Type of the fracture opened this turn, if any. */
  fractureType?: TrustBasis;
  /** Negotiation characters only. */
  negotiation?: NegotiationTurnInfo;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface TurnRecord {
  /** "silence": you said nothing and the character reacted (no user message). */
  kind?: "silence";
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
  fractureType?: TrustBasis;
  negotiation?: NegotiationTurnInfo;
  /** Silence before replying and how the user replied. */
  timing?: { thinkMs: number; mode: "text" | "voice"; silenceLevel: "none" | "awkward" | "long"; silentMs: number };
  /** Voice delivery metrics, when the user spoke. */
  delivery?: {
    durationMs: number; words: number; wpm: number; fillers: number;
    longestPauseMs: number; leadingSilenceMs: number; trailingOff?: boolean;
  };
  deliveryNotes?: string[];
  /** Running awkwardness after this turn (0..100). */
  awkwardness?: number;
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
