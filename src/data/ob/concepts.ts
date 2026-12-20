/**
 * Organisational behaviour concepts used by ActAKT.
 *
 * Source of truth: the HROB 502 Organizational Behavior lecture notes. Each
 * definition is a short paraphrase of the slide it cites, not outside
 * literature. A concept is only listed if the course teaches it AND it can be
 * seen in a single chat message or in the engine's behaviour.
 */
export type ObConceptId =
  | "attribution"
  | "fundamental_attribution_error"
  | "self_serving_bias"
  | "anchoring_bias"
  | "interview_first_impressions"
  | "communication_style"
  | "active_listening"
  | "third_story"
  | "emotional_intelligence"
  | "emotional_labor"
  | "affective_events_theory"
  | "positivity_offset"
  | "big_five"
  | "self_monitoring"
  | "machiavellianism";

export interface ObConcept {
  id: ObConceptId;
  /** The course's own term. */
  term: string;
  /** Short paraphrase of the lecture's definition. */
  definition: string;
  /** Where it is taught, e.g. "Lecture 5, slide 17". */
  source: string;
  /** How it shows up in ActAKT. */
  inApp: string;
}

export const OB_CONCEPTS: Record<ObConceptId, ObConcept> = {
  attribution: {
    id: "attribution",
    term: "Attribution theory",
    definition:
      "When we see someone act, we decide whether it is because of who they are (internal) or the situation they are in (external), using distinctiveness, consensus and consistency.",
    source: "Lecture 5, slides 10–15",
    inApp: "The judge credits asking about the situation before judging the person.",
  },
  fundamental_attribution_error: {
    id: "fundamental_attribution_error",
    term: "Fundamental attribution error",
    definition:
      "Underestimating the situation and overestimating personal factors when judging someone else's behaviour: we blame the person first.",
    source: "Lecture 5, slide 17",
    inApp: "The judge flags explaining their behaviour by their character (\"you're careless\"). It costs most in hard conversations.",
  },
  self_serving_bias: {
    id: "self_serving_bias",
    term: "Self-serving bias",
    definition: "Crediting our successes to our own ability and effort, and blaming our failures on luck or other people.",
    source: "Lecture 5, slide 18",
    inApp: "The judge flags blaming a past failure on others, which costs most in interviews.",
  },
  anchoring_bias: {
    id: "anchoring_bias",
    term: "Anchoring bias",
    definition:
      "Giving too much weight to the first information received. In a salary negotiation the first number mentioned pulls the final offer toward it; decide your own range before hearing theirs.",
    source: "Lecture 5, slides 37–38",
    inApp: "The engine lets your first justified ask raise their hidden ceiling, and the pre-chat card asks for your target and walk-away first.",
  },
  interview_first_impressions: {
    id: "interview_first_impressions",
    term: "First impressions in the employment interview",
    definition:
      "Interviewers form first impressions very quickly and they stick: information early in the interview counts more, and a good candidate is often one who shows no bad characteristics.",
    source: "Lecture 5, slide 24",
    inApp: "In interviews the engine weighs your first answer ×1.3, good or bad, and the replay points to how it set the tone.",
  },
  communication_style: {
    id: "communication_style",
    term: "Communication style and style fit",
    definition:
      "Six dimensions, each from low to high: expressiveness, preciseness, verbal aggressiveness, reflectiveness, emotionality and deceptiveness. A fit between sender and receiver makes communication more successful; when styles differ, adapt to the other person's.",
    source: "Lecture 9, slide 7",
    inApp: "Each turn, matching a dimension they're high on earns +1 interest and being at the opposite end costs -1 patience; the replay compares your overall style with theirs.",
  },
  active_listening: {
    id: "active_listening",
    term: "Active listening",
    definition:
      "Pay attention, don't assume you understand, ask questions as they tell their story, then summarise what they said and get agreement on it.",
    source: "Lecture 9, slide 29",
    inApp: "The judge credits summarising their point and checking it's right.",
  },
  third_story: {
    id: "third_story",
    term: "Third story technique",
    definition:
      "Tell what happened from a neutral third party's view, avoid 'you said / I said', and build on what both stories have in common.",
    source: "Lecture 9, slide 29",
    inApp: "The judge credits describing the problem as a shared situation.",
  },
  emotional_intelligence: {
    id: "emotional_intelligence",
    term: "Emotional intelligence",
    definition:
      "The ability to be aware of your own emotions, detect emotions in others, and manage emotional cues and information.",
    source: "Lecture 6, slides 30–31",
    inApp: "The judge credits naming your own feeling calmly and noticing theirs. Reading their face is the 'detect emotions in others' part.",
  },
  emotional_labor: {
    id: "emotional_labor",
    term: "Emotional labour (surface acting)",
    definition:
      "Showing the emotions a role requires (displayed) rather than what you feel (felt). Surface acting hides the inner feeling; the gap between the two is emotional dissonance.",
    source: "Lecture 6, slides 21–25",
    inApp: "Hard characters keep a poker face: their face shows less than they feel, so the replay compares the two.",
  },
  affective_events_theory: {
    id: "affective_events_theory",
    term: "Affective events theory",
    definition:
      "Events cause emotional reactions, shaped by mood and personality, which then influence attitudes and behaviour. Each new event shifts the emotion, so it rises and falls over time.",
    source: "Lecture 6, slides 27–29",
    inApp: "Every message is an event: the engine shifts their hidden mood after each one, and the replay chart shows it rising and falling.",
  },
  big_five: {
    id: "big_five",
    term: "Big Five model",
    definition:
      "Five basic personality dimensions (openness, conscientiousness, extraversion, agreeableness, emotional stability) that cover most important differences between people; research shows it is a better framework than the MBTI.",
    source: "Lecture 3, slides 16–19",
    inApp: "Every character has a Big Five profile, shown beside their face; openness, conscientiousness and extraversion match how the engine treats curiosity, vagueness and talkativeness.",
  },
  self_monitoring: {
    id: "self_monitoring",
    term: "Self-monitoring",
    definition: "The ability to adjust your behaviour to the situation; high self-monitors can act differently in public than in private.",
    source: "Lecture 3, slide 23",
    inApp: "High self-monitors (Maya, Elena, Rachel) keep a poker face; low self-monitors show what they feel.",
  },
  machiavellianism: {
    id: "machiavellianism",
    term: "Machiavellianism",
    definition: "Being pragmatic and emotionally distant, believing the ends justify the means; high Machs persuade more and do well in bargaining.",
    source: "Lecture 3, slide 21",
    inApp: "Tariq is a high Mach: a hard bargainer in the salary negotiation.",
  },
  positivity_offset: {
    id: "positivity_offset",
    term: "Positivity offset",
    definition:
      "With nothing happening, people sit in a mildly positive mood, so negative events stand out: people dwell on strongly negative events about five times as long as on positive ones.",
    source: "Lecture 6, slide 12",
    inApp: "The engine makes a misstep cost more trust than a good move earns.",
  },
};

/** Which course concept each OB behaviour evidences. */
export const BEHAVIOUR_CONCEPT: Partial<Record<string, ObConceptId>> = {
  situational_inquiry: "attribution",
  internal_attribution: "fundamental_attribution_error",
  self_serving_blame: "self_serving_bias",
  summarizes_their_point: "active_listening",
  third_story_framing: "third_story",
  emotional_awareness: "emotional_intelligence",
};

/** Short reference for chips, e.g. "L5". */
export function shortSource(id: ObConceptId): string {
  const m = OB_CONCEPTS[id].source.match(/Lecture (\d+)/);
  return m ? `L${m[1]}` : "OB";
}
