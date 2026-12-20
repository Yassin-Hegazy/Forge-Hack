import { BIG_FIVE_AT_WORK, BIG_FIVE_LABELS, PERSONALITIES, notableTraits, type BigFive } from "@/data/ob/personality";

const LEVEL = ["Low", "Medium", "High"] as const;
const ORDER: (keyof BigFive)[] = ["openness", "conscientiousness", "extraversion", "agreeableness", "emotionalStability"];

/** Big Five profile beside the face (Lecture 3, slides 16–19). */
export function PersonalityCard({ characterId }: { characterId: string }) {
  const pers = PERSONALITIES[characterId];
  if (!pers) return null;
  return (
    <div className="w-full rounded-2xl border-2 border-ink bg-white p-3 text-xs">
      <p className="font-semibold text-ink">Personality (Big Five)</p>
      <ul className="mt-2 space-y-1.5">
        {ORDER.map((k) => {
          const v = pers.bigFive[k];
          return (
            <li key={k} className="flex items-center justify-between gap-2" title={`High: ${BIG_FIVE_AT_WORK[k]}`}>
              <span className="text-ink-2">{BIG_FIVE_LABELS[k]}</span>
              <span className="inline-flex items-center gap-0.5" aria-label={`${LEVEL[v]}`}>
                {[0, 1, 2].map((i) => (
                  <span key={i} className={`h-2.5 w-3.5 rounded-full border-2 border-ink ${i <= v ? "bg-[var(--sit)]" : "bg-white"}`} />
                ))}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[11px] leading-snug text-muted">Big Five, OB Lecture 3. Hover a trait for what it predicts.</p>
    </div>
  );
}

/** The two or three traits worth knowing up front. */
export function TraitChips({ characterId }: { characterId: string }) {
  const traits = notableTraits(characterId);
  if (traits.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {traits.map((t) => (
        <span key={t} className="pop-chip bg-white text-[11px] text-ink-2">
          {t}
        </span>
      ))}
    </div>
  );
}
