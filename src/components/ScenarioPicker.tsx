"use client";

import { useState } from "react";
import type { PublicScenario, ScenarioCategory } from "@/lib/types";
import { ScenarioCard } from "./ScenarioCard";

const FILTER_OPTIONS: Array<{ value: "all" | ScenarioCategory; label: string }> = [
  { value: "all", label: "All Situations" },
  { value: "negotiation", label: "Negotiation" },
  { value: "interview", label: "Job Interview" },
  { value: "social", label: "Meeting Someone" },
  { value: "conflict", label: "Hard Conversation" },
  { value: "networking", label: "Networking" },
];

interface ScenarioPickerProps {
  scenarios: PublicScenario[];
}

export function ScenarioPicker({ scenarios }: ScenarioPickerProps) {
  const [activeCategory, setActiveCategory] = useState<
    "all" | ScenarioCategory
  >("all");

  const visibleScenarios =
    activeCategory === "all"
      ? scenarios
      : scenarios.filter((s) => s.category === activeCategory);

  const totalCharacters = scenarios.reduce(
    (sum, s) => sum + s.characters.length,
    0
  );

  return (
    <div className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {FILTER_OPTIONS.map((opt) => {
            const active = activeCategory === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setActiveCategory(opt.value)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? "border-violet-500/60 bg-violet-500/20 text-violet-200"
                    : "border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <span className="text-xs text-zinc-500">
          {scenarios.length} situations • {totalCharacters} characters
        </span>
      </div>

      <div className="mt-6 space-y-6">
        {visibleScenarios.map((scenario) => (
          <ScenarioCard key={scenario.id} scenario={scenario} />
        ))}
      </div>
    </div>
  );
}
