/**
 * Builds a BLIND rating sheet from exported sessions (replay → "Download session").
 *
 *   npx tsx scripts/validation/make-rating-sheet.ts <folder-of-session-json> <out-folder>
 *
 * Writes:
 *   rating-sheet.csv  one row per user message, one empty 0/1 column per behaviour.
 *                     Give a copy to each rater; they never see the judge's labels.
 *   judge-key.csv     the judge's labels for the same rows (keep it away from raters).
 * Rows are shuffled (fixed seed) so raters don't read sessions in order.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RATED_BEHAVIOURS, type ExportedSession } from "../../src/lib/validation/export";

const [inDir, outDir] = process.argv.slice(2);
if (!inDir || !outDir) {
  console.error("Usage: npx tsx scripts/validation/make-rating-sheet.ts <sessions-folder> <out-folder>");
  process.exit(1);
}

const csv = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

type Row = { id: string; character: string; before: string; message: string; judge: Record<string, 0 | 1> };
const rows: Row[] = [];
for (const file of readdirSync(inDir).filter((f) => f.endsWith(".json"))) {
  const s = JSON.parse(readFileSync(join(inDir, file), "utf8")) as ExportedSession;
  if (s.format !== "actakt-session-v1") continue;
  for (const t of s.turns) {
    if (t.kind === "silence" || !t.userMessage.trim()) continue;
    rows.push({ id: `${file.replace(/\.json$/, "")}#${t.turn}`, character: s.characterId, before: t.characterBefore, message: t.userMessage, judge: t.judge });
  }
}

// Deterministic shuffle (mulberry32) so the sheet and the key always line up.
let seed = 20261227;
const rand = () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
for (let i = rows.length - 1; i > 0; i--) {
  const j = Math.floor(rand() * (i + 1));
  [rows[i], rows[j]] = [rows[j], rows[i]];
}

mkdirSync(outDir, { recursive: true });
const header = ["row_id", "character", "they_said", "user_replied", ...RATED_BEHAVIOURS];
writeFileSync(
  join(outDir, "rating-sheet.csv"),
  [header.map(csv).join(","), ...rows.map((r) => [r.id, r.character, r.before, r.message, ...RATED_BEHAVIOURS.map(() => "")].map(csv).join(","))].join("\n")
);
writeFileSync(
  join(outDir, "judge-key.csv"),
  [["row_id", ...RATED_BEHAVIOURS].map(csv).join(","), ...rows.map((r) => [r.id, ...RATED_BEHAVIOURS.map((b) => r.judge[b] ?? 0)].map(csv).join(","))].join("\n")
);
console.log(`Wrote ${rows.length} rows to ${outDir}/rating-sheet.csv and the judge key to ${outDir}/judge-key.csv`);
