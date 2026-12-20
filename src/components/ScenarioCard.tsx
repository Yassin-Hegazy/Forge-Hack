import Link from "next/link";
import { ArrowRight, Target } from "lucide-react";
import type { PublicScenario } from "@/lib/types";

const CATEGORY_LABELS: Record<PublicScenario["category"], string> = {
  interview: "Job Interview",
  negotiation: "Negotiation",
  social: "Meeting Someone New",
  conflict: "Hard Conversation",
  networking: "Networking",
};

const DIFFICULTY_STYLES: Record<string, string> = {
  Easy: "border-ink bg-good-tint text-good-text",
  Medium: "border-ink bg-warn-tint text-warn-text",
  Hard: "border-ink bg-bad-tint text-bad-text",
};

interface ScenarioCardProps {
  scenario: PublicScenario;
}

export function ScenarioCard({ scenario }: ScenarioCardProps) {
  return (
    <section className="rounded-2xl border border-ink bg-white p-6 transition hover:border-ink">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full border border-ink bg-cream px-3 py-1 text-xs font-medium tracking-wide text-ink-2">
          {CATEGORY_LABELS[scenario.category]}
        </span>
        <span className="text-xs text-muted-2">
          {scenario.characters.length}{" "}
          {scenario.characters.length === 1 ? "character" : "characters"}
        </span>
      </div>

      <h2 className="mt-3 text-2xl font-semibold tracking-tight text-ink">
        {scenario.title}
      </h2>
      <p className="mt-1 text-sm text-muted">{scenario.tagline}</p>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-ink bg-paper px-3.5 py-2.5 text-xs text-ink-2">
        <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-info-text" />
        <span>
          <strong className="font-medium text-ink">Objective: </strong>
          {scenario.userObjective}
        </span>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {scenario.characters.map((char) => (
          <Link
            key={char.id}
            href={`/play/${scenario.id}/${char.id}`}
            className="group flex flex-col justify-between rounded-xl border border-ink bg-paper p-4 transition hover:border-ink hover:bg-cream"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-xl ring-1 ring-ink"
                    aria-hidden="true"
                  >
                    {char.avatarEmoji}
                  </span>
                  <div>
                    <h3 className="font-semibold text-ink group-hover:text-ink">
                      {char.name}
                    </h3>
                    <p className="text-xs text-muted">{char.role}</p>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${DIFFICULTY_STYLES[char.difficulty] ?? ""}`}
                >
                  {char.difficulty}
                </span>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-muted">
                {char.publicBio}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-ink pt-3 text-xs font-medium text-info-text group-hover:text-info-text">
              <span>Max {char.maxTurns} turns</span>
              <span className="inline-flex items-center gap-1">
                Enter room
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
