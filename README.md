# ActAKT — Social Practice Gym Powered by Behavioral Game Theory

> **Built for ForgeHacks** · Practice high-stakes real-life conversations against AI characters with hidden agendas, walk-away limits, and a deterministic behavioral game-theory engine — then inspect a turn-by-turn mood replay showing the exact moment you won or lost the room.

---

## Why ActAKT?

Gen Z grew up texting more than negotiating face-to-face. When the first real salary negotiation, tough technical interview, boundary conversation with a manager, or crowded career fair hits, most people only get feedback **after** they've already lost the offer or burned the bridge.

Standard AI roleplay chatbots feel unrealistic because the LLM improvises both the dialogue *and* whether you "won" — usually being way too agreeable (leniency bias) with zero visibility into *why* a conversation shifted.

**ActAKT solves this by decoupling language from strategy.** Every turn runs through a **Judge LLM → Deterministic Behavioral Game-Theory Engine (plain TypeScript) → State-Conditioned Character LLM** pipeline. Hidden mood stays locked during the chat so you practice reading real social cues, and unlocks at the end in an interactive Recharts replay with highlighted turning points, coaching notes, and the exact math rules that fired.

---

## Architecture & Turn Pipeline

```text
User sends reply (Turn t)
        │
        ▼
POST /api/turn (Next.js App Router — stateless, keys strictly server-side)
  │
  ├─ 0. INJECTION PRE-FILTER (regex, zero tokens) flags "ignore previous...", "trust +20", etc.
  │
  ├─ 1. CHECKLIST JUDGE (Groq GPT-OSS 120B, JSON mode, temp 0)
  │      Judges ONLY the latest user message, from the character's point of view,
  │      against the server-only hiddenBrief. It does NOT invent mood numbers: it ticks
  │      ~22 observable behaviours (0/1/2), quoting the user's exact words as proof,
  │      plus which "wins them over / puts them off" items were hit, a tip and a
  │      "Try this instead" rewrite. Validated via Zod with a neutral fallback.
  │
  ├─ 1b. SCORING (Pure TypeScript — src/lib/engine/behaviours.ts)
  │      No exact quote, no credit. Per-scenario weights turn ticked behaviours into
  │      trust/patience/interest deltas (capped per turn); the move label is derived
  │      from what was credited, so the label can never contradict the score.
  │
  ├─ 2. DETERMINISTIC ENGINE (Pure TypeScript — src/lib/engine/gameTheory.ts)
  │      7-step state transition (zero LLM involvement):
  │        • Character tactic sensitivities & context rules (e.g. PRESSURE backfires without trust)
  │        • Anti-spam repetition decay; reciprocity
  │        • Trust typing: integrity breaches (contempt, blame, caught contradictions, gaming
  │          the score, unjustified ultimatums) cost ~2x and need 3 clean turns to repair, then
  │          trust stays capped for the session; competence slips cost less and are repaired at
  │          once by owning it + a fix (Kim et al. 2004; Schweitzer et al. 2006)
  │        • Credibility gate (interest can't grow without trust) & low-patience friction
  │        • Trust asymmetry (losses weigh more), betrayal penalty & diminishing returns
  │        • Time budget: per-turn patience cost (waived on momentum, 2x on stalling)
  │        • Willingness index W = T^wT · P^wP · I^wI (weighted geometric mean) vs. a walk-away threshold
  │
  ├─ 2b. NEGOTIATION OFFER MODEL (src/lib/engine/negotiation.ts) — negotiation characters only
  │      Code owns every number; the secret limits never reach the browser or the character.
  │        • The judge extracts your ask; code keeps it only if the figure is really in your text
  │        • A hidden "reach" (share of the range they'll consider) grows with your first ask,
  │          fresh justifications, packages and a good relationship; extreme asks are an offense
  │        • Faratin "Conceder" curve: big early steps that shrink; never retracts, never above your ask
  │        • Accepts when your ask is no worse for them than their next counter (AC_next);
  │          a deal needs YOUR number or your explicit "deal" — being convinced only puts
  │          their best offer on the table. The binding terms are shown by the app itself.
  │        • End screen: deal value (share of the possible range) + relationship score
  │        • Deterministic outcome (STRONG_WIN / WIN / PARTIAL / LOSS) + stance (with
  │          hysteresis) + tactical counter-move (PROBE, HOLD_FIRM, SMALL_CONCESSION...)
  │
  └─ 3. CHARACTER LLM (Groq GPT-OSS 120B, temp 0.7)
         Receives the persona with hidden figures redacted, then the engine's private scene
         state LAST (mood in words, stance & tactical move). Every reply is post-checked:
         a money figure it wasn't allowed to say, or closing language on a non-closing
         turn, triggers one rewrite, then a safe template.
        │
        ▼
Client updates chat & sessionStorage → on completion (or "End & Review"),
renders the Recharts Mood Trajectory + Turning Points + Engine Rule Trace.
```

---

## Feels Like a Real Conversation

- **People, not eager friends.** Characters are polite but not trying to make a friend: the engine decides whether they ask you anything back (only when genuinely interested or probing) and how long they talk (neutral = a sentence or two). Keeping the conversation alive is your job.
- **The silence clock.** Real turn gaps are ~0.2 s (Stivers et al. 2009) and a single 4-second silence already produces feelings of rejection (Koudenburg et al. 2011). A ring counts the silence after you've had time to read their message; it gets awkward at 4 s when speaking (10 s when typing) and costs patience when it drags. How silence lands depends on the situation (design choices): at Rachel's busy booth it gets long sooner and costs more; after an offer or hard news a pause can be deliberate, so it comes later and costs less. The clock pauses while you're on the replay or in another tab.
- **They don't wait forever.** A long silence is a real event, not just a visual cue: the character reacts on their own ("No rush, but I do need something to go on", or moving on to the next student), the engine charges the silence and uses up a turn, and the replay shows it as a silence turn. At most two in a row, so an idle tab can't loop.
- **Voice input.** Tap the mic and speak; Groq Whisper (`whisper-large-v3-turbo`) transcribes it, prompted to keep "um", "uh" and "like,". From the word timestamps ActAKT measures *delivery* — pace, the longest pause mid-answer, silence before your first word, filler words — plus trailing off (measured from your mic level in the browser). This is delivery, not emotion detection, which isn't reliable enough to score people on. Voice needs `GROQ_API_KEY`. **Hands-free voice** makes it a conversation: the mic opens when it's your turn, your turn starts when you actually start speaking, recording stops after ~1.5 s of quiet, and the transcript sends itself after a short window you can cancel to edit. If you edit a spoken answer by more than ~10% of its words, its pace, pause and filler metrics are dropped for that turn, because they no longer describe what was sent.
- **A face to read.** Each character has an animated face drawn in SVG and driven by the engine, not by the LLM. The hidden mood leaks onto it coarsely, the way it does in person: a handful of broad expressions (neutral, interested, warm, unconvinced, impatient, cold, uncomfortable), a one-or-two-second reaction when your message lands (eyebrows up at real evidence, a flinch at something dismissive, a skeptical look at a vague answer), glances away during an awkward silence and a look down at their phone in a long one. Characters who are high self-monitors (Maya, Elena, Rachel) keep a poker face, so you have to read them from what they say. The replay shows what their face showed after each turn next to what they actually felt.
- **Who asks the questions.** Interviewers, recruiters and negotiators run the conversation, so when they're unconvinced they ask one pointed question instead of going quiet. Peers and strangers leave it to you. How a conversation ends is a private note the character acts out in its own words; a reply that reads the note out is rejected and rewritten.
- **The awkwardness monitor.** Silences, long pauses, heavy fillers, short replies to something they shared, and abrupt topic switches make a conversation awkward; follow-up questions, sharing something of your own and common ground ease it. You feel it live as a coarse "Vibe" (calm / a bit awkward / awkward), and the replay draws the full awkwardness line.

---

## Grounded in an Organizational Behavior Course

ActAKT's coaching layer is built on the HROB 502 Organizational Behavior lecture notes. Those notes are the single source of truth for every course concept: each one lives in [`src/data/ob/concepts.ts`](src/data/ob/concepts.ts) with the lecture and slide it comes from, and the replay cites that slide wherever the concept appears.

| Course concept | Lecture | Where it shows up |
|---|---|---|
| Attribution theory, fundamental attribution error | L5, slides 10–17 | The judge credits asking about the situation before judging, and flags blaming the person ("you're careless"). Both count most in hard conversations. |
| Self-serving bias | L5, slide 18 | Blaming your past failures on others is flagged; it costs most in interviews. |
| Anchoring bias | L5, slides 37–38 | Your first justified number raises their hidden ceiling, and the pre-chat card asks for your target and walk-away first, as the lecture advises. |
| First impressions in the interview | L5, slide 24 | The engine weighs your first interview answer ×1.3, good or bad. |
| Communication style (six dimensions) and style fit | L9, slide 7 | Each turn, matching a dimension the character is high on earns +1 interest; being at the opposite end costs -1 patience. The replay compares your style with theirs and says what to adapt. |
| Active listening, third story technique | L9, slide 29 | The judge credits summarising their point and checking it, and describing the problem as a shared situation. |
| Emotional intelligence | L6, slides 30–31 | The judge credits naming your own feeling calmly and noticing theirs; reading their face is the "detect emotions in others" part. |
| Emotional labour (surface acting) | L6, slides 21–25 | High self-monitors keep a poker face, and the replay compares what they felt with what their face showed. |
| Affective events theory, positivity offset | L6, slides 12, 27–29 | Every message is an event that shifts the hidden mood, and missteps cost more than good moves earn. |
| Big Five, self-monitoring, Machiavellianism | L3, slides 16–23 | Every character has a Big Five profile beside their face. Openness, conscientiousness and extraversion match how the engine treats curiosity, vagueness and talkativeness (a test keeps them consistent). High self-monitors keep a poker face; Tariq is a high-Mach bargainer. |

The balance check proves the course's point in the engine: in the hard conversations, a player who checks the situation, summarises and holds a boundary wins Omar and gets halfway with the precise Elena (she also wants specifics), while a player who blames the person loses both by turn 2.

The judge still only scores observable behaviour with a verbatim quote; plain code turns those scores into course concepts, so the labels are as checkable as the rest of the scoring.

---

## Validation

Automated checks show the engine does what it says; they can't show people agree with it. [`docs/validation-protocol.md`](docs/validation-protocol.md) is a small human pilot: players rate realism after live sessions, the replay's **Download session** button exports each conversation (no hidden limits), [`scripts/validation/make-rating-sheet.ts`](scripts/validation/make-rating-sheet.ts) turns them into a blind, shuffled rating sheet, and [`scripts/validation/agreement.ts`](scripts/validation/agreement.ts) reports Cohen's kappa between each rater and the judge, and between raters, per behaviour. Success criteria are fixed in the protocol before any data is collected. Results will be reported here, whatever they show.

---

## The Debrief: Where Skill Is Earned

Practice without feedback raised confidence while skill dropped in a 2026 RCT (CARE, d = −0.52), so the end of a session is built to earn *accurate* confidence:

- **Predict before you play.** Two taps record the outcome you expect and how sure you are (plus your target and walk-away number in negotiations). The end screen compares it with reality and tracks your hit rate across runs.
- **Predict, then reveal.** Before the hidden mood is shown, you pick the turn where you won them over and the turn where you lost them; the replay then shows whether you read them right.
- **What landed / what cost you + "Try this instead".** Every turn shows the behaviours that counted (with your quoted words) and a better version of your message.
- **Retry from any turn.** Rewind to a moment with your original reply pre-filled, try it differently, and see both versions side by side.

---

## Five Real-Life Situations (10 Characters)

All scenarios and characters live purely in `src/data/scenarios/` — adding a new situation or persona requires **zero changes** to the engine, API route, or UI.

| Situation | Characters | Difficulty | Custom Replay Axes | Core Dynamic |
| :--- | :--- | :--- | :--- | :--- |
| **Salary Negotiation** | Maya Chen (Hiring Manager) · Tariq Mansour (Startup Founder) | Medium · Hard | Credibility · Patience · Deal Value | Evidence-backed anchoring vs. runway empathy & premature ultimatum backfire |
| **Job Interview** | Devon Brooks (Hiring Manager) · Nadia Al-Khatib (Staff Engineer) | Easy · Hard | Credibility · Engagement · Hire Signal | Real ownership & trade-off rigor vs. rehearsed clichés and bluffing penalties |
| **Meeting Someone New** | Chloe Park (Design Student) · Samir Haddad (Indie Filmmaker) | Easy · Medium | Comfort · Social Battery · Spark | Genuine curiosity & reciprocity vs. low social battery and interview-style small talk |
| **Hard Conversation** | Omar Farouk (Capstone Partner) · Elena Morales (Team Lead) | Medium · Hard | Respect · Composure · Openness | Empathy + firm boundaries (`PUSHBACK` rewarded calmly) without triggering defensiveness |
| **Networking** | Rachel Kim (Tech Recruiter) · Dr. Karim Zaki (Principal AI Eng) | Medium · Hard | Credibility · Time Left · Follow-Up Pull | Fast time-budget decay at a crowded booth; anti-transactional curiosity filter |

---

## Evidence & Honest Limits

The engine is **evidence-informed, not validated**. Its rules follow the *direction* of published findings (for example: trust is lost faster than it is built; apologies alone don't repair broken trust, concrete steps do; pressure without rapport backfires). Every coefficient (multipliers, thresholds, decay rates) is a **design parameter tuned by playtesting**, not an empirical constant. No study yet shows that practising with an LLM chat simulator transfers to real conversations; the closest real-world evidence for scored simulation practice comes from VR job-interview training. ActAKT is practice with feedback, not a proven confidence treatment.

---

## Tech Stack & Constraints

- **Framework:** Next.js 16 (App Router, TypeScript), Tailwind CSS v4
- **LLM Layer:** OpenAI-compatible client (`openai` SDK) targeting **Groq (`openai/gpt-oss-120b`)** with automatic **Cerebras (`gpt-oss-120b`)** backup failover on HTTP `429`, plus a built-in **Offline Mock Mode (`LLM_PROVIDER=mock`)** for zero-key development and testing
- **Validation:** `zod` for both `/api/turn` request payloads and Judge JSON outputs (with safe neutral fallback)
- **Visualization:** `recharts` multi-line mood & willingness chart with walk-away / win reference lines and interactive turning-point markers
- **State:** Zero database — stateless serverless API routes + client-side React state mirrored to `sessionStorage`. Every state the server hands out is **HMAC-signed** together with a fingerprint of the conversation, so edited trust, rewound offers or rewritten character replies are rejected
- **Abuse protection:** per-IP rate limit on `/api/turn` (30 turns / 10 min by default) and Groq ↔ Cerebras failover on rate limits, timeouts, outages and retired models
- **Free-Tier Rate-Limit Care:**
  - `0` LLM calls on session start (`openingMessage` is authored in scenario data)
  - `2` compact calls per user turn (`max_completion_tokens`: 800 Judge / 700 Character, including low-effort reasoning)
  - Automatic Groq → Cerebras failover on `429`; if still rate-limited, returns `429` + `Retry-After` so the UI displays a live countdown without losing the user's draft message

---

## Getting Started Locally

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

**Option A — Live AI with Groq (recommended):**
```env
LLM_PROVIDER=groq
GROQ_API_KEY=gsk_your_key_here
GROQ_MODEL=openai/gpt-oss-120b

# Optional automatic backup on HTTP 429
CEREBRAS_API_KEY=
CEREBRAS_MODEL=gpt-oss-120b
```

**Option B — Offline Simulator Mode (zero API keys needed):**
```env
LLM_PROVIDER=mock
```

### 3. Run the dev server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Verification & Offline Engine Simulator

Because the game-theory engine is pure TypeScript, you can verify all behavioral dynamics and all 10 character configs directly from the terminal with zero API calls:

```bash
# Run willingness-index math assertions, 5-scenario/10-character audit, and 7 scripted paths
npm run sim

# Test Judge Zod parsing, malformed-JSON fallback safety, and /api/turn mock pipeline
npm run test:llm

# Balance: strong / generic / weak scripted players vs all 10 characters
# (targets: strong wins by turn 6, generic doesn't win, weak gets walked away from)
npm run balance

# Judge reliability against the real model (needs your key in .env.local; ~25 calls)
npm run judge:consistency

# TypeScript strict check & Next.js production build
npm run typecheck
npm run build
```

---

## Adding a New Scenario or Character

1. Create a new file in `src/data/scenarios/<your-scenario>.ts` exporting a `Scenario` object (bio, opening message, `hiddenBrief`, `gameTheory` config, and `outcomeLabels`).
2. Import and add it to the `SCENARIOS` array in `src/data/scenarios/index.ts`.
3. Run `npm run sim` to automatically verify your weights, walk-away margins, and thresholds.

No engine, API route, or UI code needs to be touched.

---

## Deploying to Vercel (Free Tier)

1. Push this repository to GitHub (`git push -u origin main`).
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Add environment variables in **Project Settings → Environment Variables**:
   - `LLM_PROVIDER` = `groq`
   - `GROQ_API_KEY` = your Groq API key
   - *(Optional)* `CEREBRAS_API_KEY` = your Cerebras backup key
   - *(Optional)* `STATE_SECRET` = any long random string (otherwise derived from your API key)
4. Deploy — Next.js App Router and `/api/turn` work out of the box with zero extra configuration.

---

## Project Structure

```text
src/
├── app/
│   ├── page.tsx                              # Lobby with category-filtered scenario picker
│   ├── not-found.tsx                         # Clean 404 fallback
│   ├── play/[scenarioId]/[characterId]/      # Server-guarded room (strips hiddenBrief)
│   └── api/turn/route.ts                     # Judge -> Game-Theory Engine -> Character endpoint
├── components/
│   ├── ScenarioPicker.tsx / ScenarioCard.tsx # Home category filter & character cards
│   ├── PlaySessionClient.tsx                 # Client state, sessionStorage & 429 countdown
│   ├── ChatInterface.tsx                     # Hidden-mood chat room & outcome banner
│   ├── ReplayDashboard.tsx                   # End-of-session debrief & engine rule traces
│   ├── MoodChart.tsx                         # Recharts trajectory + walk-away/win reference lines
│   └── TurningPointList.tsx                  # Highlighted breakthrough/misstep coaching cards
├── data/scenarios/                           # 5 pure-data scenario modules (10 characters)
└── lib/
    ├── types.ts                              # Shared domain contracts
    ├── engine/
    │   ├── gameTheory.ts                     # Pure 7-step behavioral game-theory engine
    │   └── turningPoints.ts                  # Deterministic replay & turning-point analyzer
    └── llm/
        ├── client.ts                         # Swappable Groq / Cerebras / Mock client + 429 failover
        ├── judge.ts                          # Calibrated Judge prompt + Zod validator + fallback
        └── character.ts                      # State-conditioned Character prompt builder
scripts/
├── simulate-engine.ts                        # 7-path offline engine simulator & registry audit
└── test-llm-layer.ts                         # Zod judge parser & /api/turn integration tests
```
