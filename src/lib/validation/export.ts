/**
 * Session export for the human validation study (docs/validation-protocol.md).
 * Contains only what raters and the agreement script need: no hidden limits.
 */
import type { TurnRecord } from "@/lib/types";

/** The behaviours raters label (binary: present or not). Kept short so raters stay accurate. */
export const RATED_BEHAVIOURS = [
  "answers_what_was_asked",
  "gives_specific_evidence",
  "acknowledges_their_view",
  "follows_up_on_last_message",
  "vague_or_evasive",
  "dismissive_or_contempt",
  "pressure_or_ultimatum",
  "defensive_or_blaming",
  "situational_inquiry",
  "internal_attribution",
  "summarizes_their_point",
] as const;

export interface ExportedTurn {
  turn: number;
  kind: "message" | "silence";
  characterBefore: string;
  userMessage: string;
  characterReply: string;
  /** What the judge credited (the key raters don't see). */
  judge: Record<string, 0 | 1>;
  move?: string;
}

export interface ExportedSession {
  format: "actakt-session-v1";
  exportedAt: string;
  scenarioId: string;
  characterId: string;
  outcome: string;
  turns: ExportedTurn[];
}

export function exportSession(params: {
  scenarioId: string;
  characterId: string;
  openingMessage: string;
  outcome: string;
  turns: TurnRecord[];
}): ExportedSession {
  let before = params.openingMessage;
  const turns = params.turns
    .filter((t) => t.turnNumber > 0)
    .map((t) => {
      const judge = Object.fromEntries(
        RATED_BEHAVIOURS.map((id) => [id, (t.behaviours ?? []).some((b) => b.id === id && b.credited) ? 1 : 0])
      ) as Record<string, 0 | 1>;
      const row: ExportedTurn = {
        turn: t.turnNumber,
        kind: t.kind === "silence" ? "silence" : "message",
        characterBefore: before,
        userMessage: t.userMessage ?? "",
        characterReply: t.characterReply,
        judge,
        move: t.move,
      };
      before = t.characterReply;
      return row;
    });
  return {
    format: "actakt-session-v1",
    exportedAt: new Date().toISOString(),
    scenarioId: params.scenarioId,
    characterId: params.characterId,
    outcome: params.outcome,
    turns,
  };
}
