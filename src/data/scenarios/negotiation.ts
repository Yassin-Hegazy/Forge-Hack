import type { Scenario } from "@/lib/types";

export const negotiationScenario: Scenario = {
  id: "negotiation",
  title: "Salary Negotiation",
  category: "negotiation",
  tagline: "You got the offer. Ask for what you're worth without losing the room.",
  userObjective:
    "Negotiate a stronger total compensation package while keeping credibility and goodwill intact.",
  axisLabels: {
    trust: "Credibility",
    patience: "Patience",
    interest: "Deal Value",
  },
  characters: [
    {
      id: "maya-chen",
      name: "Maya Chen",
      role: "Senior Engineering Manager (Series B SaaS)",
      difficulty: "Medium",
      avatarEmoji: "💼",
      publicBio:
        "Just extended a $92k base offer for a Junior-to-Mid Software Engineer role. Direct, data-driven, and juggling back-to-back interviews today.",
      openingMessage:
        "Hey, thanks for hopping on quickly. The team really enjoyed your final round, so we put together $92,000 base plus standard equity. How are you feeling about the offer?",
      hiddenBrief: {
        goal: "Close a strong engineer quickly within the approved $92k-$105k base band (plus up to $5k signing bonus) without needing VP approval.",
        limits:
          "Hard ceiling is $105k base + $5k signing bonus. Will never exceed $105k and will pull the offer if the candidate feels entitled, dishonest, or combative.",
        personality:
          "Crisp, pragmatic, respects structured evidence and calm confidence, impatient with vague fluff or hollow bluffs.",
        winsThemOver: [
          "Citing concrete market benchmarks or measurable past project impact",
          "Framing compensation around role scope and value delivered to the team",
          "Asking sharp, collaborative questions about leveling, bonus, or growth milestones",
          "Owning missteps calmly if tension rises",
        ],
        putsThemOff: [
          "Issuing premature ultimatums or threatening with vague competing offers",
          "Demanding more money with zero rationale ('I just feel I deserve more')",
          "Rambling, dodging direct questions, or getting defensive",
        ],
      },
      gameTheory: {
        leadsConversation: true,
        initialState: { trust: 48, patience: 68, interest: 54 },
        weights: { trust: 0.45, patience: 0.25, interest: 0.3 },
        reservationValue: 38,
        winThreshold: 72,
        strongWinThreshold: 81,
        hardFloors: { trust: 16, patience: 15 },
        winFloors: { trust: 65, patience: 35, interest: 65 },
        patienceDecayPerTurn: 3,
        lossAversionMultiplier: 1.35,
        earlyConcessionPenalty: true,
        tacticModifiers: {
          EVIDENCE: 1.3,
          ANCHOR: 1.15,
          VAGUE: 1.35,
          PRESSURE: 1.25,
        },
        minTurnsBeforeWin: 3,
        graceTurnsBeforeBatnaExit: 2,
        maxTurns: 8,
      },
      negotiation: {
        issues: [
          { id: "base", label: "base", unit: "usd", open: 92000, reservation: 105000, step: 500, weight: 0.8 },
          { id: "signing", label: "signing bonus", unit: "usd", open: 0, reservation: 5000, step: 500, weight: 0.2 },
        ],
        beta: 1.6,
        baseReach: 0.35,
      },
      outcomeLabels: {
        strongWin: "Upgraded Offer: $105k Base + $5k Signing Bonus",
        win: "Improved Offer: $100k Base",
        partial: "Holding at $92k — Will Check with Comp Team",
        loss: "Offer Pulled — Moving Forward with Another Candidate",
      },
    },
    {
      id: "tariq-mansour",
      name: "Tariq Mansour",
      role: "Co-Founder & CTO (Bootstrapped Fintech)",
      difficulty: "Hard",
      avatarEmoji: "🚀",
      publicBio:
        "Co-founder of a lean, profitable 14-person fintech startup. Offered $78k base + 0.15% equity. Candid, fast-talking, and fiercely protective of runway.",
      openingMessage:
        "Honestly, we loved your take-home project — you ship fast, and that's rare. We're lean, so we sent over $78k plus 0.15% equity. Tell me straight, does that work for you?",
      hiddenBrief: {
        goal: "Hire a high-agency builder who cares about the mission. Can flex to $86k base or 0.30% equity + a 6-month milestone raise if they prove ownership.",
        limits:
          "Cannot exceed $86k cash due to strict runway discipline. Prefers creative trade-offs (equity, milestone review, upside) over pure cash demands.",
        personality:
          "Energetic, blunt, respects honesty and creative problem-solving, sharply defensive if treated like a Big Tech ATM.",
        winsThemOver: [
          "Acknowledging runway reality and proposing creative trade-offs (equity, 6-month performance milestone)",
          "Tying compensation directly to measurable product outcomes they will own",
          "Direct, authentic conversation without rehearsed corporate jargon",
        ],
        putsThemOff: [
          "Comparing startup cash to Big Tech pay while ignoring equity and stage",
          "Issuing rigid ultimatums or acting transactional",
          "Being vague, overly scripted, or caving immediately with zero conviction",
        ],
      },
      gameTheory: {
        leadsConversation: true,
        initialState: { trust: 44, patience: 62, interest: 56 },
        weights: { trust: 0.4, patience: 0.25, interest: 0.35 },
        reservationValue: 40,
        winThreshold: 74,
        strongWinThreshold: 82,
        hardFloors: { trust: 18, patience: 16 },
        winFloors: { trust: 68, patience: 35, interest: 68 },
        patienceDecayPerTurn: 3,
        lossAversionMultiplier: 1.45,
        earlyConcessionPenalty: true,
        tacticModifiers: {
          EMPATHY: 1.25,
          EVIDENCE: 1.2,
          CONCESSION: 1.15,
          PRESSURE: 1.4,
          VAGUE: 1.35,
        },
        minTurnsBeforeWin: 3,
        graceTurnsBeforeBatnaExit: 2,
        maxTurns: 8,
      },
      negotiation: {
        issues: [
          { id: "base", label: "base", unit: "usd", open: 78000, reservation: 86000, step: 500, weight: 0.7 },
          { id: "equity", label: "equity", unit: "percent", open: 0.15, reservation: 0.3, step: 0.05, weight: 0.2 },
          { id: "review", label: "6-month milestone review", unit: "flag", open: 0, reservation: 1, step: 1, weight: 0.1 },
        ],
        // Bootstrapped founder protects cash: closer to linear, so smaller early
        // steps than Maya (beta > 1 = bigger early steps that shrink).
        beta: 1.2,
        baseReach: 0.35,
      },
      outcomeLabels: {
        strongWin: "Founder Package: $86k Base + 0.30% Equity + 6-Mo Review",
        win: "Revised Offer: $83k Base + 0.25% Equity",
        partial: "Keeping $78k Offer Open for 48 Hours",
        loss: "Passed — Not the Right Stage Fit",
      },
    },
  ],
};
