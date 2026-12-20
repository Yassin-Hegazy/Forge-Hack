import { ArrowDown, Eye, MessageCircle, Mic } from "lucide-react";
import { getAllPublicScenarios } from "@/data/scenarios";
import { ScenarioPicker } from "@/components/ScenarioPicker";
import { FaceSvg } from "@/components/CharacterFace";
import { targetExpression } from "@/lib/face/expression";
import { lookFor } from "@/lib/face/looks";

const HERO_FACES = [
  { id: "chloe-park", sit: "social", mood: { trust: 70, patience: 70, interest: 75 }, say: "wait, you design too?", rot: "-rotate-6", pos: "left-0 top-8" },
  { id: "rachel-kim", sit: "networking", mood: { trust: 38, patience: 60, interest: 50 }, say: "…and what do you actually build?", rot: "rotate-3", pos: "right-3 top-0" },
  { id: "tariq-mansour", sit: "negotiation", mood: { trust: 55, patience: 60, interest: 60 }, say: "convince me.", rot: "rotate-2", pos: "left-[120px] bottom-2" },
] as const;

const STEPS = [
  { icon: MessageCircle, title: "Pick someone", text: "A recruiter, a hiring manager, a stranger at a party. Each one has goals and limits you can't see." },
  { icon: Mic, title: "Talk it out", text: "Type or speak. Watch their face, mind the silences, and say the thing that actually lands." },
  { icon: Eye, title: "See what they felt", text: "The replay reveals the hidden mood turn by turn: the exact moment you won them over or lost them." },
];

export default function HomePage() {
  const scenarios = getAllPublicScenarios();

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
      <nav className="flex items-center justify-between py-6">
        <span className="font-display text-2xl font-extrabold tracking-tight">
          Act<span className="rounded-lg border-2 border-ink bg-warn-tint px-1.5">AKT</span>
        </span>
        <span className="pop-chip bg-white">Social practice gym</span>
      </nav>

      {/* Hero */}
      <header className="grid items-center gap-10 py-6 md:grid-cols-[1.1fr_1fr] md:py-10">
        <div>
          <h1 className="font-display text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-6xl">
            Practice the talk{" "}
            <span className="box-decoration-clone bg-[linear-gradient(transparent_64%,#FFD3E2_64%,#FFD3E2_92%,transparent_92%)]">
              before it counts.
            </span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-2 sm:text-lg">
            Job interviews, salary talks, awkward first chats, hard conversations. Rehearse them with
            characters who react like real people, then see exactly how they felt.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a href="#people" data-sit="social" className="pop-btn pop-btn-primary px-6 py-3 text-base">
              Pick someone to talk to
              <ArrowDown className="h-4 w-4" />
            </a>
            <span className="text-sm text-muted">Free · no sign-up · 5 minutes a round</span>
          </div>
        </div>

        <div className="relative mx-auto h-[370px] w-full max-w-[380px]" aria-hidden="true">
          {HERO_FACES.map((f) => (
            <div key={f.id} data-sit={f.sit} className={`absolute ${f.pos} ${f.rot}`}>
              <div className="relative">
                <FaceSvg look={lookFor(f.id)} expression={targetExpression({ mood: f.mood }).expression} size={140} />
                <span className="absolute -bottom-3 left-1/2 w-max max-w-[190px] -translate-x-1/2 rounded-2xl border-2 border-ink bg-white px-3 py-1 text-xs font-semibold shadow-[2px_2px_0_#111]">
                  {f.say}
                </span>
              </div>
            </div>
          ))}
        </div>
      </header>

      {/* How it works */}
      <section className="mt-6 grid gap-4 sm:grid-cols-3" aria-label="How it works">
        {STEPS.map((s, i) => (
          <div key={s.title} className="pop-card p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink bg-warn-tint font-display text-lg font-bold">
                {i + 1}
              </span>
              <h2 className="font-display text-lg font-bold">{s.title}</h2>
              <s.icon className="ml-auto h-5 w-5 text-ink" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-2">{s.text}</p>
          </div>
        ))}
      </section>

      <ScenarioPicker scenarios={scenarios} />

      <footer className="mt-16 flex flex-wrap items-center justify-between gap-3 border-t-2 border-ink pt-6 text-sm text-muted">
        <span>
          Built for ForgeHacks 2026. Characters run on a judge LLM, a game-theory engine you can read, and a character LLM.
        </span>
        <a
          href="https://github.com/Yassin-Hegazy/Forge-Hack#readme"
          className="font-semibold text-ink underline decoration-2 underline-offset-4"
        >
          How the engine works
        </a>
      </footer>
    </main>
  );
}
