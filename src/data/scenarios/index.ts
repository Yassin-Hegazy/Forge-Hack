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

/** Strips hiddenBrief before sending character data to client components. */
export function toPublicCharacter(
  character: CharacterProfile
): PublicCharacterProfile {
  const { hiddenBrief: _hidden, ...publicFields } = character;
  return publicFields;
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
