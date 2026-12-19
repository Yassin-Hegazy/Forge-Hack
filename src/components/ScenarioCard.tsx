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
  Easy: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  Medium: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  Hard: "border-rose-500/30 bg-rose-500/10 text-rose-300",
};

interface ScenarioCardProps {
  scenario: PublicScenario;
}

export function ScenarioCard({ scenario }: ScenarioCardProps) {
  return (
    <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-6 transition hover:border-zinc-700">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full border border-zinc-700/80 bg-zinc-800/80 px-3 py-1 text-xs font-medium tracking-wide text-zinc-300">
          {CATEGORY_LABELS[scenario.category]}
        </span>
        <span className="text-xs text-zinc-500">
          {scenario.characters.length}{" "}
          {scenario.characters.length === 1 ? "character" : "characters"}
        </span>
      </div>

      <h2 className="mt-3 text-2xl font-semibold tracking-tight text-zinc-50">
        {scenario.title}
      </h2>
      <p className="mt-1 text-sm text-zinc-400">{scenario.tagline}</p>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-zinc-800 bg-zinc-950/60 px-3.5 py-2.5 text-xs text-zinc-300">
        <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" />
        <span>
          <strong className="font-medium text-zinc-200">Objective: </strong>
          {scenario.userObjective}
        </span>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {scenario.characters.map((char) => (
          <Link
            key={char.id}
            href={`/play/${scenario.id}/${char.id}`}
            className="group flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 transition hover:border-violet-500/50 hover:bg-zinc-900"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-xl ring-1 ring-zinc-800"
                    aria-hidden="true"
                  >
                    {char.avatarEmoji}
                  </span>
                  <div>
                    <h3 className="font-semibold text-zinc-100 group-hover:text-white">
                      {char.name}
                    </h3>
                    <p className="text-xs text-zinc-400">{char.role}</p>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${DIFFICULTY_STYLES[char.difficulty] ?? ""}`}
                >
                  {char.difficulty}
                </span>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-zinc-400">
                {char.publicBio}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-zinc-800/80 pt-3 text-xs font-medium text-violet-300 group-hover:text-violet-200">
              <span>Max {char.gameTheory.maxTurns} turns</span>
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
