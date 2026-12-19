import { Cpu, Eye, MessageSquare } from "lucide-react";
import { getAllPublicScenarios } from "@/data/scenarios";
import { ScenarioPicker } from "@/components/ScenarioPicker";

export default function HomePage() {
  const scenarios = getAllPublicScenarios();

  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      {/* Hero */}
      <header className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-300">
          ActAKT • Behavioral Game-Theory Social Gym
        </span>
        <h1 className="mt-4 text-4xl font-bold tracking-tight text-zinc-50 sm:text-5xl">
          Practice high-stakes conversations{" "}
          <span className="text-violet-400">before they count.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
          Talk to AI characters with hidden goals and walk-away limits. Every
          turn is scored by a strict judge and driven by a deterministic
          game-theory engine — then replayed turn-by-turn so you see the exact
          moment you won or lost the room.
        </p>

        {/* 3-Step Loop Pills */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5 text-xs text-zinc-300">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/70 px-3.5 py-2">
            <MessageSquare className="h-3.5 w-3.5 text-violet-400" />
            1. Read real social cues (mood stays hidden)
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/70 px-3.5 py-2">
            <Cpu className="h-3.5 w-3.5 text-emerald-400" />
            2. A deterministic engine drives every reaction
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/70 px-3.5 py-2">
            <Eye className="h-3.5 w-3.5 text-sky-400" />
            3. Replay mood curves, turning points & coaching
          </span>
        </div>
      </header>

      {/* Interactive Scenario & Character Picker */}
      <ScenarioPicker scenarios={scenarios} />

      {/* Compact Architecture Footer for Users & Judges */}
      <footer className="mt-16 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-300">
          Under the Hood — Not a Simple Chat Wrapper
        </h2>
        <div className="mt-4 grid gap-4 text-xs leading-relaxed text-zinc-400 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3.5">
            <p className="font-semibold text-zinc-200">1. Calibrated Judge</p>
            <p className="mt-1">
              Scores each reply in strict Zod-validated JSON (reason generated
              before numbers) and classifies 10 strategic social tactics.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3.5">
            <p className="font-semibold text-zinc-200">
              2. Willingness Index
            </p>
            <p className="mt-1">
              Pure TypeScript computes a weighted geometric mean{" "}
              <span className="font-mono text-zinc-300">
                T^wT · P^wP · I^wI
              </span>{" "}
              against hidden walk-away thresholds and dealbreaker floors.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3.5">
            <p className="font-semibold text-zinc-200">
              3. Evidence-Informed Rules
            </p>
            <p className="mt-1">
              Trust is lost faster than it is built, broken trust is repaired by
              deeds rather than words, credibility gates interest, and every turn
              costs time.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3.5">
            <p className="font-semibold text-zinc-200">
              4. State-Driven Replies
            </p>
            <p className="mt-1">
              The engine selects a deterministic stance &amp; tactical
              counter-move before the character speaks — then replays every
              turning point.
            </p>
          </div>
        </div>
      </footer>
    </main>
  );
}
