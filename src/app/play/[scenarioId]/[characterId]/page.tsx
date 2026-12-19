import { notFound } from "next/navigation";
import {
  getCharacterProfile,
  toPublicCharacter,
  toPublicScenario,
} from "@/data/scenarios";
import { getConfiguredProviderName } from "@/lib/llm/client";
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

  // Strip hiddenBrief strictly on the server before passing props to client
  const publicScenario = toPublicScenario(lookup.scenario);
  const publicCharacter = toPublicCharacter(lookup.character);
  const providerBadge = getConfiguredProviderName();

  return (
    <PlaySessionClient
      scenario={publicScenario}
      character={publicCharacter}
      providerBadge={providerBadge}
    />
  );
}
