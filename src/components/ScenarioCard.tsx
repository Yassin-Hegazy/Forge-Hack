import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { PublicScenario } from "@/lib/types";
import { FaceSvg } from "./CharacterFace";
import { NEUTRAL } from "@/lib/face/expression";
import { lookFor } from "@/lib/face/looks";
import { DifficultyChip, SituationChip } from "./ui";
import { TraitChips } from "./PersonalityCard";

/** One situation: a heading in its colour, then its characters as sticker cards. */
export function ScenarioCard({ scenario }: { scenario: PublicScenario }) {
  return (
    <section data-sit={scenario.category} aria-labelledby={`sit-${scenario.id}`}>
      <div className="flex flex-wrap items-center gap-3">
        <SituationChip category={scenario.category} />
        <h3 id={`sit-${scenario.id}`} className="font-display text-2xl font-bold tracking-tight">
          {scenario.title}
        </h3>
      </div>
      <p className="mt-1.5 text-base text-ink-2">{scenario.tagline}</p>
      <p className="mt-1 text-sm text-muted">
        <span className="font-semibold text-ink">Your goal: </span>
        {scenario.userObjective}
      </p>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {scenario.characters.map((char) => {
          const firstName = char.name.replace(/^Dr\.\s*/, "").split(" ")[0];
          return (
            <Link
              key={char.id}
              href={`/play/${scenario.id}/${char.id}`}
              className="pop-card pop-lift group flex flex-col overflow-hidden"
            >
              <div className="flex items-center gap-4 border-b-2 border-ink bg-[var(--sit-tint)] px-5 py-4">
                <FaceSvg look={lookFor(char.id)} expression={NEUTRAL} size={76} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-display text-xl font-bold">{char.name}</h4>
                    <DifficultyChip difficulty={char.difficulty} />
                  </div>
                  <p className="mt-0.5 text-sm text-ink-2">{char.role}</p>
                </div>
              </div>
              <p className="flex-1 px-5 pt-4 text-sm leading-relaxed text-ink-2">{char.publicBio}</p>
              <div className="px-5 pt-3">
                <TraitChips characterId={char.id} />
              </div>
              <div className="flex items-center justify-between px-5 pb-4 pt-4 text-sm">
                <span className="text-muted">Up to {char.maxTurns} turns</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                  Talk to {firstName}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
