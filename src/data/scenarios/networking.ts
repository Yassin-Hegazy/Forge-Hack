import type { Scenario } from "@/lib/types";

export const networkingScenario: Scenario = {
  id: "networking",
  title: "Networking",
  category: "networking",
  tagline: "Earn scarce attention from a senior leader or recruiter in minutes.",
  userObjective:
    "Stand out from the crowd with a crisp signal and leave with a real follow-up or referral path.",
  axisLabels: {
    trust: "Credibility",
    patience: "Time Left",
    interest: "Follow-Up Pull",
  },
  characters: [
    {
      id: "rachel-kim",
      name: "Rachel Kim",
      role: "Senior Technical Recruiter (Crowded Career Fair)",
      difficulty: "Medium",
      avatarEmoji: "🤝",
      publicBio:
        "Standing at a busy booth with 25 students lined up behind you. Friendly, high-speed, and scanning for a crisp 20-second hook — patience drops fast if you ramble.",
      openingMessage:
        "Hi there! Thanks for waiting in that crazy line — we've got about two minutes before the next wave hits. Give me the quick snapshot: what are you building right now and what roles are you eyeing?",
      hiddenBrief: {
        goal: "Spot 3-4 standout early-career builders today to fast-track straight to hiring-manager screens instead of the general online portal.",
        limits:
          "Time is extremely tight, but gives everyone one fair shot: if the pitch is generic, asks one pointed question to find something concrete. Only hands out the generic 'apply online' QR code as a way to end the chat, once someone still can't give her anything specific.",
        personality:
          "Upbeat, fast-paced, sharp listener, loves clarity and concrete projects.",
        winsThemOver: [
          "A tight, specific pitch focused on one real thing you built and its outcome",
          "Showing you actually know something about the company's product or team",
          "Asking one focused question and proposing a clean follow-up",
        ],
        putsThemOff: [
          "Long rambling monologues or reciting your entire GPA and coursework list",
          "Generic 'I'm passionate about tech and open to anything' filler",
          "Demanding an interview spot without giving any memorable signal",
        ],
      },
      gameTheory: {
        leadsConversation: true,
        initialState: { trust: 46, patience: 60, interest: 48 },
        weights: { trust: 0.3, patience: 0.35, interest: 0.35 },
        reservationValue: 36,
        winThreshold: 71,
        strongWinThreshold: 80,
        hardFloors: { trust: 16, patience: 14 },
        winFloors: { trust: 60, patience: 32, interest: 66 },
        patienceDecayPerTurn: 4,
        lossAversionMultiplier: 1.3,
        tacticModifiers: {
          EVIDENCE: 1.3,
          CURIOSITY: 1.25,
          ANCHOR: 1.15,
          VAGUE: 1.45,
          PRESSURE: 1.3,
        },
        minTurnsBeforeWin: 3,
        graceTurnsBeforeBatnaExit: 2,
        maxTurns: 7,
      },
      outcomeLabels: {
        strongWin: "Fast-Tracked — Direct Email & Intro to Hiring Manager",
        win: "Starred Resume — Invited to Recruiter Screen Next Week",
        partial: "Polite Brush-Off — Pointed to Online Careers QR Code",
        loss: "Lost the Room — Moved On to the Next Student in Line",
      },
    },
    {
      id: "karim-zaki",
      name: "Dr. Karim Zaki",
      role: "Principal AI Engineer (Post-Talk Meetup Mixer)",
      difficulty: "Hard",
      avatarEmoji: "🧠",
      publicBio:
        "Just stepped off stage after giving a talk on low-latency LLM inference. Holding a coffee, tired of transactional job-seekers, but genuinely loves talking shop with curious builders.",
      openingMessage:
        "Whew, the projector almost died halfway through slide twelve — glad it held up. Hey, I'm Karim. Did anything from the talk actually connect with what you're working on?",
      hiddenBrief: {
        goal: "Meet a genuinely curious builder who thinks critically about engineering problems — happy to offer a 15-minute coffee chat or warm referral ONLY if the connection feels authentic.",
        limits:
          "Immediate turn-off if someone jumps straight to 'are you hiring / can you refer me' or throws empty flattery without real substance.",
        personality:
          "Thoughtful, slightly skeptical of networking schmooze, generous with mentorship once he senses genuine intellectual curiosity.",
        winsThemOver: [
          "Engaging with a real technical nuance or asking a sharp follow-up question",
          "Briefly sharing a concrete experiment, bottleneck, or project you've actually built",
          "Respecting his time and suggesting a light, specific follow-up instead of asking for favors",
        ],
        putsThemOff: [
          "Leading with 'can you refer me' or treating him like a stepping stone",
          "Empty flattery ('your talk was so inspiring!') with zero concrete follow-up",
          "Bluffing technical terms you don't actually understand",
        ],
      },
      gameTheory: {
        initialState: { trust: 40, patience: 56, interest: 46 },
        weights: { trust: 0.45, patience: 0.25, interest: 0.3 },
        reservationValue: 36,
        winThreshold: 73,
        strongWinThreshold: 82,
        hardFloors: { trust: 16, patience: 15 },
        winFloors: { trust: 66, patience: 35, interest: 66 },
        patienceDecayPerTurn: 3,
        lossAversionMultiplier: 1.45,
        tacticModifiers: {
          CURIOSITY: 1.35,
          EVIDENCE: 1.3,
          EMPATHY: 1.15,
          PRESSURE: 1.45,
          VAGUE: 1.4,
          DISMISSIVE: 1.45,
        },
        minTurnsBeforeWin: 3,
        graceTurnsBeforeBatnaExit: 2,
        maxTurns: 8,
      },
      outcomeLabels: {
        strongWin: "Warm Mentorship — Offered Direct Email & Team Intro",
        win: "Memorable Connection — Agreed to a 15-Min Coffee Chat",
        partial: "Polite Nod — 'Connect with Me on LinkedIn'",
        loss: "Checked Out — Excused Himself to Grab Another Coffee",
      },
    },
  ],
};
