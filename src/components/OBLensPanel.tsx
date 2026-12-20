"use client";

import { GraduationCap } from "lucide-react";
import { OB_CONCEPTS } from "@/data/ob/concepts";
import { STYLE_DIMENSIONS, STYLE_LABELS, STYLE_MEANING, type StyleDimension } from "@/data/ob/characterStyles";
import { compareStyles, conceptSightings, emotionalDissonance } from "@/lib/ob/lens";
import type { Prediction } from "@/lib/debrief";
import type { PublicCharacterProfile, PublicScenario, TurnRecord } from "@/lib/types";

const LEVEL = ["Low", "Medium", "High"] as const;

const EFFECT_STYLE = {
  helped: { fill: "bg-good-tint", label: "Used it" },
  hurt: { fill: "bg-bad-tint", label: "Fell into it" },
  context: { fill: "bg-cream", label: "Worth knowing" },
} as const;

function Dots({ value, filled }: { value: number; filled: string }) {
  return (
    <span className="inline-flex gap-1" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span key={i} className={`h-3 w-5 rounded-full border-2 border-ink ${i <= value ? filled : "bg-white"}`} />
      ))}
    </span>
  );
}

/** What to adapt, per dimension (Lecture 9, slide 7: adapt to the other person's style). */
const ADVICE: Record<StyleDimension, { lean: (n: string) => string; dial: (n: string) => string }> = {
  expressiveness: {
    lean: (n) => `${n} is talkative; give a bit more of yourself than short answers.`,
    dial: (n) => `${n} is brief; keep your messages shorter.`,
  },
  preciseness: {
    lean: (n) => `${n} values facts and detail; bring numbers, examples and a clear ask.`,
    dial: (n) => `${n} wants the gist; go lighter on detail.`,
  },
  verbalAggressiveness: {
    lean: (n) => `${n} pushes harder than you; don't match it, just don't be thrown by it.`,
    dial: (n) => `Dial it down: pressure and put-downs don't fit ${n}.`,
  },
  reflectiveness: {
    lean: (n) => `${n} likes to reflect and debate; ask more questions and reflect their points back.`,
    dial: (n) => `${n} wants to move fast; fewer questions, get to the point.`,
  },
  emotionality: {
    lean: (n) => `${n} shows their feelings; don't match the heat, but name the feeling you notice (emotional intelligence, Lecture 6, slides 30–31).`,
    dial: (n) => `${n} keeps feelings low-key; keep your reactions cooler.`,
  },
  deceptiveness: {
    lean: (n) => `${n} manages impressions more than you; stay straight and check what they don't say.`,
    dial: (n) => `Drop the praise and spin: ${n} responds to straight talk.`,
  },
};

function gapAdvice(d: StyleDimension, you: number, them: number, name: string): string {
  return you < them ? ADVICE[d].lean(name) : ADVICE[d].dial(name);
}

/**
 * The replay through the HROB 502 lens: which course concepts showed up,
 * communication-style fit, and felt vs displayed emotion.
 */
export function OBLensPanel({
  scenario,
  character,
  turns,
  prediction,
}: {
  scenario: PublicScenario;
  character: PublicCharacterProfile;
  turns: TurnRecord[];
  prediction?: Prediction | null;
}) {
  const name = character.name.replace(/^Dr\.\s*/, "").split(" ")[0];
  const sightings = conceptSightings(turns, { category: scenario.category, prediction });
  const style = compareStyles(turns, character.id);
  const dissonance = emotionalDissonance(turns, character.id, character.difficulty);
  const aet = OB_CONCEPTS.affective_events_theory;

  return (
    <section className="pop-card p-6" aria-labelledby="ob-lens-title">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink bg-warn-tint">
          <GraduationCap className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 id="ob-lens-title" className="font-display text-xl font-bold">
            Through the OB lens
          </h2>
          <p className="text-sm text-muted">Concepts from the Organizational Behavior course (HROB 502), with where they&apos;re taught.</p>
        </div>
      </div>

      <p className="mt-4 rounded-2xl border-2 border-ink bg-[var(--sit-tint)] px-4 py-3 text-sm text-ink-2">
        <span className="font-semibold text-ink">{aet.term}: </span>
        every message you sent was an event that moved {name}&apos;s mood, which is why the chart rises and falls.{" "}
        <span className="text-muted">({aet.source})</span>
      </p>

      {/* Concepts */}
      <h3 className="mt-6 font-display text-lg font-bold">What you did, in course terms</h3>
      {sightings.length === 0 ? (
        <p className="mt-2 text-sm text-ink-2">
          No course concepts showed up this time.{" "}
          {scenario.category === "conflict"
            ? "Try asking what got in the way before judging the person (attribution theory, Lecture 5)."
            : "Try summarising their point and checking you got it right (active listening, Lecture 9)."}
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {sightings.map((s, i) => {
            const c = OB_CONCEPTS[s.concept];
            const e = EFFECT_STYLE[s.effect];
            return (
              <li key={`${s.concept}-${s.turnNumber}-${i}`} className="rounded-2xl border-2 border-ink bg-white p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`pop-chip ${e.fill} text-ink`}>{e.label}</span>
                  <span className="font-semibold text-ink">{c.term}</span>
                  <span className="font-mono text-xs text-muted">T{s.turnNumber}</span>
                  <span className="ml-auto text-xs text-muted">{c.source}</span>
                </div>
                <p className="mt-2 text-sm text-ink-2">{s.note}</p>
                {s.quote && <p className="mt-1 text-sm italic text-ink">&ldquo;{s.quote}&rdquo;</p>}
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  <span className="font-semibold text-ink-2">The lecture: </span>
                  {c.definition}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      {/* Communication style */}
      {style && (
        <>
          <h3 className="mt-7 font-display text-lg font-bold">Communication style fit</h3>
          <p className="mt-1 text-sm text-muted">
            Your style is estimated from what the judge saw in your messages. The lecture says a fit between your style and
            theirs makes communication work better, and to adapt when they differ. ({OB_CONCEPTS.communication_style.source})
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="py-1.5 font-semibold">Dimension</th>
                  <th className="py-1.5 font-semibold">You</th>
                  <th className="py-1.5 font-semibold">{name}</th>
                </tr>
              </thead>
              <tbody>
                {STYLE_DIMENSIONS.map((d) => (
                  <tr key={d} className="border-t-2 border-ink/10" title={STYLE_MEANING[d]}>
                    <td className="py-2 pr-3 font-medium text-ink">{STYLE_LABELS[d]}</td>
                    <td className="py-2 pr-3">
                      <span className="inline-flex items-center gap-2">
                        <Dots value={style.userLevel[d]} filled="bg-ink" />
                        <span className="text-xs text-muted">{LEVEL[style.userLevel[d]]}</span>
                      </span>
                    </td>
                    <td className="py-2">
                      <span className="inline-flex items-center gap-2">
                        <Dots value={style.character[d]} filled="bg-[var(--sit)]" />
                        <span className="text-xs text-muted">{LEVEL[style.character[d]]}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 space-y-1.5 text-sm text-ink-2">
            {style.gaps.length === 0 ? (
              <p>
                <span className="font-semibold text-ink">Good fit.</span> You were never at the opposite end from {name} on any dimension.
              </p>
            ) : (
              style.gaps.map((d) => (
                <p key={d}>
                  <span className="font-semibold text-ink">{STYLE_LABELS[d]}: </span>
                  {gapAdvice(d, style.userLevel[d], style.character[d], name)}
                </p>
              ))
            )}
          </div>
        </>
      )}

      {/* Felt vs displayed */}
      {dissonance.turns.length > 0 && (
        <>
          <h3 className="mt-7 font-display text-lg font-bold">What they felt vs what they showed</h3>
          <p className="mt-2 text-sm text-ink-2">
            {dissonance.hardToRead ? (
              <>
                On turn{dissonance.turns.length > 1 ? "s" : ""} {dissonance.turns.join(", ")}, {name} felt unconvinced or worse while
                keeping a near-neutral face. That&apos;s surface acting: showing the expected emotion, not the felt one. With
                people like {name}, read what they say more than their face.
              </>
            ) : (
              <>
                {name} shows most of what they feel, so the face was a fair guide. It dropped on turn
                {dissonance.turns.length > 1 ? "s" : ""} {dissonance.turns.join(", ")}.
              </>
            )}{" "}
            <span className="text-muted">({OB_CONCEPTS.emotional_labor.term}, {OB_CONCEPTS.emotional_labor.source})</span>
          </p>
        </>
      )}
    </section>
  );
}
