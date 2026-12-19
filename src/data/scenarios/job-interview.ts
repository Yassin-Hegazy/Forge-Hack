import type { Scenario } from "@/lib/types";

export const jobInterviewScenario: Scenario = {
  id: "job-interview",
  title: "Job Interview",
  category: "interview",
  tagline: "Skip the memorized script. Prove real ownership under pressure.",
  userObjective:
    "Convince the interviewer you can own real problems, communicate clearly, and fit the team.",
  axisLabels: {
    trust: "Credibility",
    patience: "Engagement",
    interest: "Hire Signal",
  },
  characters: [
    {
      id: "devon-brooks",
      name: "Devon Brooks",
      role: "Product & Hiring Manager (Growth Stage Tech)",
      difficulty: "Easy",
      avatarEmoji: "🎯",
      publicBio:
        "Final-round behavioral interviewer hiring for an Associate Product / Software role. Warm and conversational, but sharp at spotting rehearsed buzzwords.",
      openingMessage:
        "Glad we finally got to chat! I read your resume and loved the variety of projects you've touched. To kick things off, tell me about a time a project went sideways and what you actually did when things got messy.",
      hiddenBrief: {
        goal: "Identify a candidate with real ownership, honest self-awareness, and clear communication who can grow fast on a cross-functional team.",
        limits:
          "Will pass on anyone who blames teammates, gives vague textbook 'my biggest weakness is perfectionism' answers, or talks in circles.",
        personality:
          "Encouraging, attentive, curious about specifics, gently probes whenever an answer sounds overly polished or generic.",
        winsThemOver: [
          "Sharing a real mistake or setback with clear personal ownership (no blame shifting)",
          "Giving specific actions and measurable outcomes instead of abstract clichés",
          "Asking genuine questions about team challenges and expectations",
        ],
        putsThemOff: [
          "Rehearsed corporate clichés or dodging the actual question",
          "Blaming teammates, professors, or vague circumstances when things went wrong",
          "Rambling for too long without landing a clear point",
        ],
      },
      gameTheory: {
        leadsConversation: true,
        initialState: { trust: 50, patience: 72, interest: 54 },
        weights: { trust: 0.4, patience: 0.25, interest: 0.35 },
        reservationValue: 36,
        winThreshold: 70,
        strongWinThreshold: 80,
        hardFloors: { trust: 16, patience: 15 },
        winFloors: { trust: 62, patience: 35, interest: 64 },
        patienceDecayPerTurn: 2,
        lossAversionMultiplier: 1.25,
        tacticModifiers: {
          EVIDENCE: 1.25,
          CURIOSITY: 1.2,
          EMPATHY: 1.15,
          VAGUE: 1.35,
          DEFENSIVE: 1.35,
        },
        minTurnsBeforeWin: 3,
        graceTurnsBeforeBatnaExit: 2,
        maxTurns: 8,
      },
      outcomeLabels: {
        strongWin: "Strong Hire — Fast-Tracked to Offer",
        win: "Advancing to Final Offer Stage",
        partial: "On the Fence — Needs One More Follow-Up Call",
        loss: "Pass — Not Moving Forward This Round",
      },
    },
    {
      id: "nadia-al-khatib",
      name: "Nadia Al-Khatib",
      role: "Staff Software Engineer (Core Infrastructure)",
      difficulty: "Hard",
      avatarEmoji: "⚡",
      publicBio:
        "Technical lead evaluating engineering judgment and debugging rigor. Zero tolerance for bluffing, deeply respects honest trade-off thinking.",
      openingMessage:
        "Hi, I'm Nadia. I don't love trivia questions, so let's keep this practical: walk me through the hardest technical bug or architecture trade-off you've handled recently, and tell me what you'd change if you rebuilt it today.",
      hiddenBrief: {
        goal: "Hire an engineer who reasons clearly from first principles, admits unknowns honestly, and understands trade-offs rather than name-dropping tools.",
        limits:
          "Immediate no-hire if the candidate bluffs when challenged, gets defensive under technical probing, or hides behind vague buzzwords.",
        personality:
          "Crisp, analytical, calm, asks pointed 'why' follow-ups, genuinely lights up when someone thinks clearly out loud.",
        winsThemOver: [
          "Explaining concrete technical trade-offs (latency vs. simplicity, cost vs. reliability)",
          "Admitting 'I don't know yet, here is how I would test/measure it' instead of bluffing",
          "Asking sharp clarifying questions before jumping to a solution",
        ],
        putsThemOff: [
          "Bluffing through gaps or throwing around buzzwords without substance",
          "Getting defensive when asked to justify a design choice",
          "Giving surface-level answers with no concrete metrics or debugging steps",
        ],
      },
      gameTheory: {
        leadsConversation: true,
        initialState: { trust: 42, patience: 62, interest: 48 },
        weights: { trust: 0.5, patience: 0.2, interest: 0.3 },
        reservationValue: 38,
        winThreshold: 74,
        strongWinThreshold: 83,
        hardFloors: { trust: 18, patience: 15 },
        winFloors: { trust: 68, patience: 35, interest: 66 },
        patienceDecayPerTurn: 3,
        lossAversionMultiplier: 1.5,
        tacticModifiers: {
          EVIDENCE: 1.35,
          CURIOSITY: 1.25,
          VAGUE: 1.45,
          DEFENSIVE: 1.4,
          PRESSURE: 1.35,
        },
        minTurnsBeforeWin: 3,
        graceTurnsBeforeBatnaExit: 2,
        maxTurns: 8,
      },
      outcomeLabels: {
        strongWin: "Strong Hire — Staff Endorsement for Top Band",
        win: "Hire Recommendation — Passed Technical Bar",
        partial: "Lean No — Needs Another Systems Deep-Dive",
        loss: "No Hire — Technical Credibility Gap",
      },
    },
  ],
};
