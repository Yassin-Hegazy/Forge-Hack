import type { Scenario } from "@/lib/types";

export const meetingSomeoneScenario: Scenario = {
  id: "meeting-someone",
  title: "Meeting Someone New",
  category: "social",
  tagline: "Move past awkward small talk and build a genuine connection.",
  userObjective:
    "Keep the conversation natural, curious, and balanced enough that they genuinely want to hang out again.",
  axisLabels: {
    trust: "Comfort",
    patience: "Social Battery",
    interest: "Spark",
  },
  characters: [
    {
      id: "chloe-park",
      name: "Chloe Park",
      role: "Product Design Junior (Campus Coffee Spot)",
      difficulty: "Easy",
      avatarEmoji: "☕",
      publicBio:
        "Sitting at a shared table sketching UI concepts with headphones around her neck. Friendly and witty, but bored by interview-style small talk.",
      openingMessage:
        "Oh hey, go ahead and take that chair — nobody's sitting there. Sorry for spreading my sketchbook across half the table, I'm mildly losing my mind over a typography assignment. Rough week for you too, or just hiding from class?",
      hiddenBrief: {
        goal: "Enjoy a fun, unforced conversation and maybe swap Instagrams or grab coffee again if the vibe feels authentic and easy.",
        limits:
          "Will politely wrap up if the other person feels pushy, interrogates her like a checklist, or gives dry one-word replies.",
        personality:
          "Playful, warm, observant, responds naturally to humor, honesty, and genuine curiosity.",
        winsThemOver: [
          "Sharing something real or lightly self-deprecating instead of stiff small talk",
          "Picking up on details she mentioned and asking fun, open-ended questions",
          "Matching her warm energy without trying too hard to impress",
        ],
        putsThemOff: [
          "Dry, low-effort replies that force her to carry the whole conversation",
          "Rapid-fire interview questions ('what's your major, where are you from, what do you do')",
          "Pushing too fast for her number/hangout before building any comfort",
        ],
      },
      gameTheory: {
        // Strangers start politely positive (liking gap research) but not invested.
        initialState: { trust: 55, patience: 74, interest: 45 },
        weights: { trust: 0.35, patience: 0.25, interest: 0.4 },
        reservationValue: 36,
        winThreshold: 70,
        strongWinThreshold: 80,
        hardFloors: { trust: 18, patience: 16 },
        winFloors: { trust: 62, patience: 35, interest: 65 },
        patienceDecayPerTurn: 2,
        lossAversionMultiplier: 1.2,
        tacticModifiers: {
          CURIOSITY: 1.25,
          EMPATHY: 1.2,
          VAGUE: 1.3,
          PRESSURE: 1.35,
          DISMISSIVE: 1.4,
        },
        minTurnsBeforeWin: 3,
        graceTurnsBeforeBatnaExit: 2,
        maxTurns: 8,
      },
      outcomeLabels: {
        strongWin: "Swapped Contacts & Set a Coffee Study Hangout",
        win: "Great Vibe — Traded Socials to Hang Out Again",
        partial: "Friendly Chat — 'See You Around Campus!'",
        loss: "Polite Exit — Put Headphones Back On",
      },
    },
    {
      id: "samir-haddad",
      name: "Samir Haddad",
      role: "Indie Filmmaker (Mutual Friend's Rooftop Hangout)",
      difficulty: "Medium",
      avatarEmoji: "🎬",
      publicBio:
        "Standing near the balcony edge away from the loud music. Introverted, dry-humored, low social battery — dislikes fake hype, loves real conversations.",
      openingMessage:
        "Hey. Taking a breather from the speaker wall inside too? I only really know Maya here, so I figured the balcony was safer than pretending to hear people shout.",
      hiddenBrief: {
        goal: "Find one genuinely interesting, low-pressure conversation at the party — and maybe invite them to a weekend indie screening if they click.",
        limits:
          "Social battery drains quickly with loud bragging, forced small talk, or pushy energy; will drift back inside politely if it feels exhausting.",
        personality:
          "Calm, dry-witted, subtly guarded at first, opens up deeply once he feels someone is real and unpretentious.",
        winsThemOver: [
          "Relaxed honesty and comfortable banter without over-performing",
          "Asking thoughtful, specific questions instead of generic party clichés",
          "Sharing a genuine interest, hot take, or creative curiosity",
        ],
        putsThemOff: [
          "Flexing, name-dropping, or trying too hard to sound impressive",
          "Generic filler small talk ('so how's the weather / what do you do')",
          "Pressuring him or dismissing his chill pace",
        ],
      },
      gameTheory: {
        initialState: { trust: 45, patience: 58, interest: 40 },
        weights: { trust: 0.4, patience: 0.3, interest: 0.3 },
        reservationValue: 36,
        winThreshold: 71,
        strongWinThreshold: 80,
        hardFloors: { trust: 16, patience: 16 },
        winFloors: { trust: 64, patience: 35, interest: 64 },
        patienceDecayPerTurn: 3,
        lossAversionMultiplier: 1.35,
        tacticModifiers: {
          CURIOSITY: 1.3,
          EMPATHY: 1.25,
          VAGUE: 1.35,
          PRESSURE: 1.4,
        },
        minTurnsBeforeWin: 3,
        graceTurnsBeforeBatnaExit: 2,
        maxTurns: 8,
      },
      outcomeLabels: {
        strongWin: "Invited You to His Weekend Film Screening & Swapped Numbers",
        win: "Genuine Click — Grabbed Contact to Hang Out Again",
        partial: "Nice Balcony Chat — Drifted Back to the Group",
        loss: "Social Battery Empty — Excused Himself Early",
      },
    },
  ],
};
