import type {
  CharacterProfile,
  PublicCharacterProfile,
  PublicScenario,
  Scenario,
} from "@/lib/types";
import { hardConversationScenario } from "./hard-conversation";
import { jobInterviewScenario } from "./job-interview";
import { meetingSomeoneScenario } from "./meeting-someone";
import { negotiationScenario } from "./negotiation";
import { networkingScenario } from "./networking";

/**
 * Central scenario registry.
 * Adding a new scenario or character requires only adding a data file
 * and listing it here — zero engine, API, or UI code changes.
 */
export const SCENARIOS: readonly Scenario[] = [
  negotiationScenario,
  jobInterviewScenario,
  meetingSomeoneScenario,
  hardConversationScenario,
  networkingScenario,
];

export function getAllScenarios(): readonly Scenario[] {
  return SCENARIOS;
}

export function getScenarioById(scenarioId: string): Scenario | undefined {
  return SCENARIOS.find((s) => s.id === scenarioId);
}

export function getCharacterProfile(
  scenarioId: string,
  characterId: string
): { scenario: Scenario; character: CharacterProfile } | undefined {
  const scenario = getScenarioById(scenarioId);
  if (!scenario) return undefined;
  const character = scenario.characters.find((c) => c.id === characterId);
  if (!character) return undefined;
  return { scenario, character };
}

/**
 * Picks only the safe fields for client components. An allow-list, so a new
 * secret field added to CharacterProfile later can't leak by accident.
 */
export function toPublicCharacter(
  character: CharacterProfile
): PublicCharacterProfile {
  return {
    id: character.id,
    name: character.name,
    role: character.role,
    difficulty: character.difficulty,
    avatarEmoji: character.avatarEmoji,
    publicBio: character.publicBio,
    openingMessage: character.openingMessage,
    maxTurns: character.gameTheory.maxTurns,
    replayThresholds: {
      winThreshold: character.gameTheory.winThreshold,
      reservationValue: character.gameTheory.reservationValue,
    },
    ...(character.negotiation
      ? {
          negotiationMain: {
            label: character.negotiation.issues[0].label,
            unit: character.negotiation.issues[0].unit,
            open: character.negotiation.issues[0].open,
          },
        }
      : {}),
  };
}

export function toPublicScenario(scenario: Scenario): PublicScenario {
  return {
    ...scenario,
    characters: scenario.characters.map(toPublicCharacter),
  };
}

export function getAllPublicScenarios(): PublicScenario[] {
  return SCENARIOS.map(toPublicScenario);
}
