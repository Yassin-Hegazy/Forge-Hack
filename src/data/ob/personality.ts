/**
 * Character personalities in the terms of Lecture 3 (HROB 502):
 * the Big Five (slides 16–19) plus two of the "other traits relevant to OB"
 * (slides 21 and 23). The course calls the Big Five the better framework
 * than the MBTI (slide 16), so that is what drives anything here.
 *
 * Which traits do what:
 *  - openness, conscientiousness, extraversion describe settings the engine
 *    ALREADY has (a test keeps them consistent):
 *      openness          <-> how much curiosity is rewarded (CURIOSITY modifier)
 *      conscientiousness <-> how much vagueness costs / evidence counts
 *      extraversion      <-> expressiveness in their communication style (L9 s7)
 *  - self-monitoring sets how much their face shows (slide 23: high
 *    self-monitors act differently in public than in private).
 *  - emotional stability, agreeableness and Machiavellianism are descriptive,
 *    read from each character's brief.
 * These mappings are design choices informed by the course definitions, not
 * claims the course makes.
 */
import { CHARACTER_STYLES } from "./characterStyles";

export type TraitLevel = 0 | 1 | 2; // low, medium, high

export interface BigFive {
  openness: TraitLevel;
  conscientiousness: TraitLevel;
  extraversion: TraitLevel;
  agreeableness: TraitLevel;
  emotionalStability: TraitLevel;
}

export interface Personality {
  bigFive: BigFive;
  /** Lecture 3, slide 23. */
  selfMonitoring: TraitLevel;
  /** Lecture 3, slide 21. Only set when notable. */
  machiavellianism?: TraitLevel;
}

export const BIG_FIVE_LABELS: Record<keyof BigFive, string> = {
  openness: "Openness",
  conscientiousness: "Conscientiousness",
  extraversion: "Extraversion",
  agreeableness: "Agreeableness",
  emotionalStability: "Emotional stability",
};

/** What the trait predicts at work, paraphrasing Lecture 3, slide 19. */
export const BIG_FIVE_AT_WORK: Record<keyof BigFive, string> = {
  openness: "more creative; can make good leaders",
  conscientiousness: "more job knowledge, works harder, performs better",
  extraversion: "happier at work, strong social skills",
  agreeableness: "does well in social situations, gets along with others",
  emotionalStability: "calmer, more satisfied with the job",
};

const ext = (id: string): TraitLevel => (CHARACTER_STYLES[id]?.expressiveness ?? 1) as TraitLevel;

const p = (id: string, o: TraitLevel, c: TraitLevel, a: TraitLevel, es: TraitLevel, sm: TraitLevel, mach?: TraitLevel): Personality => ({
  bigFive: { openness: o, conscientiousness: c, extraversion: ext(id), agreeableness: a, emotionalStability: es },
  selfMonitoring: sm,
  ...(mach !== undefined ? { machiavellianism: mach } : {}),
});

export const PERSONALITIES: Record<string, Personality> = {
  // crisp, pragmatic, calm confidence; a negotiator's poker face
  "maya-chen": p("maya-chen", 0, 2, 1, 2, 2),
  // energetic, blunt, creative problem-solver, bargains hard (slide 21: high Machs win at bargaining)
  "tariq-mansour": p("tariq-mansour", 1, 1, 0, 1, 0, 2),
  // encouraging, attentive, curious about specifics
  "devon-brooks": p("devon-brooks", 1, 1, 2, 2, 1),
  // crisp, analytical, calm, lights up at clear thinking
  "nadia-al-khatib": p("nadia-al-khatib", 2, 2, 1, 2, 1),
  // playful, warm, observant; wears her feelings openly
  "chloe-park": p("chloe-park", 2, 1, 2, 2, 0),
  // calm, dry-witted, guarded at first
  "samir-haddad": p("samir-haddad", 2, 1, 1, 2, 1),
  // overwhelmed, prideful, reactive to blame, cares about the friendship
  "omar-farouk": p("omar-farouk", 0, 0, 2, 0, 0),
  // urgent, sharp, results-obsessed; manages how she comes across
  "elena-morales": p("elena-morales", 0, 1, 0, 1, 2),
  // upbeat, fast, sharp listener; a recruiter's polished public face; brushes off generic pitches
  "rachel-kim": p("rachel-kim", 2, 2, 1, 2, 2),
  // thoughtful, skeptical of schmooze, generous mentor
  "karim-zaki": p("karim-zaki", 2, 2, 1, 2, 1),
};

/**
 * How much of what they feel reaches their face: high self-monitors show
 * least (surface acting, Lecture 6 slides 21–25). Falls back to difficulty
 * for characters without a profile.
 */
export function faceExpressiveness(characterId: string, difficulty: "Easy" | "Medium" | "Hard"): number {
  const sm = PERSONALITIES[characterId]?.selfMonitoring;
  if (sm === undefined) return difficulty === "Easy" ? 1 : difficulty === "Medium" ? 0.8 : 0.5;
  return sm === 2 ? 0.5 : sm === 1 ? 0.8 : 1;
}

/** Up to three traits worth knowing before you talk to them (the highs and lows). */
export function notableTraits(characterId: string): string[] {
  const pers = PERSONALITIES[characterId];
  if (!pers) return [];
  const out: string[] = [];
  if (pers.machiavellianism === 2) out.push("Hard bargainer (high Mach)");
  if (pers.selfMonitoring === 2) out.push("Hides feelings well");
  if (pers.selfMonitoring === 0) out.push("Shows feelings openly");
  const order: (keyof BigFive)[] = ["emotionalStability", "agreeableness", "conscientiousness", "openness", "extraversion"];
  for (const k of order) {
    const v = pers.bigFive[k];
    if (v === 1) continue;
    out.push(`${v === 2 ? "High" : "Low"} ${BIG_FIVE_LABELS[k].toLowerCase()}`);
  }
  return out.slice(0, 3);
}
