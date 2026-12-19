import { notFound } from "next/navigation";
import {
  getCharacterProfile,
  toPublicCharacter,
  toPublicScenario,
} from "@/data/scenarios";
import { createInitialEngineState } from "@/lib/engine/gameTheory";
import { initNego } from "@/lib/engine/negotiation";
import { getConfiguredProviderName } from "@/lib/llm/client";
import { signState } from "@/lib/stateToken";
import { PlaySessionClient } from "@/components/PlaySessionClient";

interface PlayPageProps {
  params: Promise<{
    scenarioId: string;
    characterId: string;
  }>;
}

export default async function PlayPage({ params }: PlayPageProps) {
  const { scenarioId, characterId } = await params;
  const lookup = getCharacterProfile(scenarioId, characterId);

  if (!lookup) {
    notFound();
  }

  // Only safe fields go to the client. The turn-0 state is computed here so the
  // browser never needs the full gameTheory config.
  const publicScenario = toPublicScenario(lookup.scenario);
  const publicCharacter = toPublicCharacter(lookup.character);
  const initialSnapshot = createInitialEngineState(lookup.character.gameTheory);
  // Negotiation: opening offer state (contains no secret limits).
  if (lookup.character.negotiation) {
    initialSnapshot.meta.nego = initNego(lookup.character.negotiation);
  }
  const providerBadge = getConfiguredProviderName();
  const initialStateToken = signState({
    scenarioId,
    characterId,
    state: initialSnapshot.state,
    meta: initialSnapshot.meta,
    history: [{ role: "assistant", content: lookup.character.openingMessage }],
  });

  return (
    <PlaySessionClient
      scenario={publicScenario}
      character={publicCharacter}
      initialSnapshot={initialSnapshot}
      initialStateToken={initialStateToken}
      providerBadge={providerBadge}
    />
  );
}
