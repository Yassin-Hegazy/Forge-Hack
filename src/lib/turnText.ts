/** What the user "said" on a turn, for display: silence turns get a description. */
export function saidText(t: { kind?: string; userMessage?: string; timing?: { silentMs?: number } }): string {
  if (t.kind === "silence") return `(You said nothing for ${Math.round((t.timing?.silentMs ?? 0) / 1000)}s)`;
  return t.userMessage ?? "";
}

export const isSilenceText = (s: string) => s.startsWith("(You said nothing");
