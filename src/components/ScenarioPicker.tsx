"use client";

import { useState } from "react";
import type { PublicScenario, ScenarioCategory } from "@/lib/types";
import { ScenarioCard } from "./ScenarioCard";
import { SITUATION_LABELS } from "./ui";

const FILTERS: Array<"all" | ScenarioCategory> = ["all", "negotiation", "interview", "social", "conflict", "networking"];

export function ScenarioPicker({ scenarios }: { scenarios: PublicScenario[] }) {
  const [active, setActive] = useState<"all" | ScenarioCategory>("all");
  const visible = active === "all" ? scenarios : scenarios.filter((s) => s.category === active);
  const people = scenarios.reduce((sum, s) => sum + s.characters.length, 0);

  return (
    <section id="people" className="mt-14 scroll-mt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-3xl font-extrabold tracking-tight">Who do you want to talk to?</h2>
        <span className="text-sm text-muted">
          {people} people · {scenarios.length} situations
        </span>
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter by situation">
        {FILTERS.map((f) => {
          const on = active === f;
          return (
            <button
              key={f}
              type="button"
              data-sit={f === "all" ? undefined : f}
              aria-pressed={on}
              onClick={() => setActive(f)}
              className={`rounded-full border-2 border-ink px-4 py-1.5 text-sm font-semibold transition ${
                on
                  ? `${f === "all" ? "bg-ink text-white" : "bg-[var(--sit-tint)] text-ink"} shadow-[3px_3px_0_#111]`
                  : "bg-white text-ink-2 hover:bg-cream"
              }`}
            >
              {f === "all" ? "Everyone" : SITUATION_LABELS[f]}
            </button>
          );
        })}
      </div>

      <div className="mt-8 space-y-12">
        {visible.map((scenario) => (
          <ScenarioCard key={scenario.id} scenario={scenario} />
        ))}
      </div>
    </section>
  );
}
