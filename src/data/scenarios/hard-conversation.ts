import type { Scenario } from "@/lib/types";

export const hardConversationScenario: Scenario = {
  id: "hard-conversation",
  title: "Hard Conversation",
  category: "conflict",
  tagline: "Say no or address real conflict without blowing up the relationship.",
  userObjective:
    "Hold a clear, honest boundary and reach a concrete resolution while keeping respect intact.",
  axisLabels: {
    trust: "Respect",
    patience: "Composure",
    interest: "Openness",
  },
  characters: [
    {
      id: "omar-farouk",
      name: "Omar Farouk",
      role: "Capstone Project Partner (University Final Week)",
      difficulty: "Medium",
      avatarEmoji: "🧩",
      publicBio:
        "A good friend and your capstone teammate who just missed two backend deadlines 4 days before final demo. Stressed, embarrassed, and primed to get defensive.",
      openingMessage:
        "Hey man, I know I'm late on the API endpoints — I've been slammed with two other exams and barely slept. I'll pull an all-nighter Thursday and get it done, okay? Please don't freak out on me right now.",
      hiddenBrief: {
        goal: "Save face and avoid being attacked, while secretly needing a realistic, scaled-down plan and clear checkpoints so he doesn't tank the team's grade.",
        limits:
          "Shuts down or snaps back if lectured, shamed, or accused of not caring; will agree to a real daily checkpoint or scope split only if approached with empathy plus firm facts.",
        personality:
          "Overwhelmed, prideful, genuinely cares about the friendship, reactive to blame but relieved by calm structure.",
        winsThemOver: [
          "Validating his stress briefly before addressing the real deadline risk",
          "Focusing on specific deliverables and impact instead of attacking his character",
          "Proposing a concrete, realistic scope split or checkpoint before Thursday",
        ],
        putsThemOff: [
          "Blaming, lecturing, or passive-aggressive guilt trips",
          "Caving completely ('it's fine, don't worry') without securing a real plan",
          "Threatening to report him to the professor right out of the gate",
        ],
      },
      gameTheory: {
        initialState: { trust: 44, patience: 56, interest: 46 },
        weights: { trust: 0.45, patience: 0.3, interest: 0.25 },
        reservationValue: 34,
        winThreshold: 70,
        strongWinThreshold: 79,
        hardFloors: { trust: 16, patience: 15 },
        winFloors: { trust: 64, patience: 35, interest: 62 },
        patienceDecayPerTurn: 2,
        lossAversionMultiplier: 1.4,
        tacticModifiers: {
          EMPATHY: 1.35,
          EVIDENCE: 1.2,
          ANCHOR: 1.15,
          PRESSURE: 1.35,
          DEFENSIVE: 1.3,
          DISMISSIVE: 1.45,
        },
        minTurnsBeforeWin: 3,
        graceTurnsBeforeBatnaExit: 2,
        maxTurns: 8,
      },
      outcomeLabels: {
        strongWin: "Full Alignment — Clear Scope Split & Tomorrow's Checkpoint",
        win: "Constructive Reset — Agreed to Deliver Core Endpoints Early",
        partial: "Uneasy Truce — Vague Promise to Try Before Thursday",
        loss: "Argument Escalated — Shut Down & Walked Out",
      },
    },
    {
      id: "elena-morales",
      name: "Elena Morales",
      role: "Fast-Moving Team Lead (Friday 5:15 PM)",
      difficulty: "Hard",
      avatarEmoji: "🛡️",
      publicBio:
        "Your ambitious manager who just dropped an unplanned weekend dashboard rebuild on your desk at 5:15 PM Friday. Expects pushback to sound solution-oriented, not resentful.",
      openingMessage:
        "Hey, quick favor before you log off — leadership just asked for a redesigned analytics view for Monday morning's board deck. You're the fastest on the frontend, so could you knock it out over the weekend?",
      hiddenBrief: {
        goal: "Get something presentable for Monday's board meeting without looking unprepared — secretly a lightweight Monday-morning static slice or reduced scope is enough, even though she asked for the full rebuild.",
        limits:
          "Will escalate tension if the employee snaps disrespectfully or gives excuses with zero alternative; respects calm, firm boundaries paired with a smart Monday alternative.",
        personality:
          "Urgent, sharp, results-obsessed, tests boundaries automatically, surprisingly respectful of calm professionals who hold their ground.",
        winsThemOver: [
          "Saying no clearly and calmly without over-apologizing or sounding resentful",
          "Acknowledging Monday's board goal while proposing a realistic Monday-morning alternative",
          "Framing trade-offs cleanly (what slips if this jumps priority)",
        ],
        putsThemOff: [
          "Snapping, venting, or making it personal",
          "Being wishy-washy ('maybe I can try a little?') with no clear boundary",
          "Refusing bluntly without helping think through Monday's actual goal",
        ],
      },
      gameTheory: {
        initialState: { trust: 46, patience: 58, interest: 50 },
        weights: { trust: 0.45, patience: 0.3, interest: 0.25 },
        reservationValue: 37,
        winThreshold: 73,
        strongWinThreshold: 81,
        hardFloors: { trust: 18, patience: 16 },
        winFloors: { trust: 66, patience: 35, interest: 64 },
        patienceDecayPerTurn: 3,
        lossAversionMultiplier: 1.4,
        tacticModifiers: {
          PUSHBACK: 1.3,
          ANCHOR: 1.2,
          EVIDENCE: 1.2,
          EMPATHY: 1.15,
          VAGUE: 1.35,
          DEFENSIVE: 1.35,
          DISMISSIVE: 1.45,
        },
        minTurnsBeforeWin: 3,
        graceTurnsBeforeBatnaExit: 2,
        maxTurns: 8,
      },
      outcomeLabels: {
        strongWin: "Boundary Respected — Agreed on Lean Monday AM Alternative",
        win: "Protected Your Weekend — Shifted Deliverable to Monday Afternoon",
        partial: "Tense Compromise — Asked You to Check Slack Sunday Night",
        loss: "Bridge Burned — Pulled You Off High-Visibility Work",
      },
    },
  ],
};
