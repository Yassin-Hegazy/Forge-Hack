/**
 * Agreement between human raters and the judge, per behaviour (Cohen's kappa).
 *
 *   npx tsx scripts/validation/agreement.ts <judge-key.csv> <rater1.csv> [rater2.csv ...]
 *
 * Each rater file is a filled-in copy of rating-sheet.csv (0/1 per behaviour;
 * blank counts as 0). Prints, per behaviour: how often it occurred, judge-vs-
 * each-rater kappa, and rater-vs-rater kappa (the ceiling the judge can be
 * held to). Kappa bands follow Landis & Koch (1977).
 */
import { readFileSync } from "node:fs";
import { RATED_BEHAVIOURS } from "../../src/lib/validation/export";

/** Minimal CSV reader for the quoted files written by make-rating-sheet.ts (and spreadsheet re-saves). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

type Labels = Map<string, Record<string, number>>;

export function readLabels(text: string): Labels {
  const [header, ...rows] = parseCsv(text);
  const idCol = header.indexOf("row_id");
  const out: Labels = new Map();
  for (const r of rows) {
    const rec: Record<string, number> = {};
    for (const b of RATED_BEHAVIOURS) {
      const col = header.indexOf(b);
      rec[b] = col >= 0 && ["1", "x", "yes", "y", "true"].includes((r[col] ?? "").trim().toLowerCase()) ? 1 : 0;
    }
    out.set(r[idCol], rec);
  }
  return out;
}

/** Cohen's kappa for two binary label lists. Returns null when undefined (no variation at all). */
export function cohensKappa(a: number[], b: number[]): number | null {
  const n = a.length;
  if (n === 0) return null;
  let agree = 0;
  let a1 = 0;
  let b1 = 0;
  for (let i = 0; i < n; i++) {
    if (a[i] === b[i]) agree++;
    a1 += a[i];
    b1 += b[i];
  }
  const po = agree / n;
  const pe = (a1 / n) * (b1 / n) + (1 - a1 / n) * (1 - b1 / n);
  if (pe === 1) return null;
  return (po - pe) / (1 - pe);
}

export function band(k: number | null): string {
  if (k === null) return "n/a";
  if (k < 0) return "poor";
  if (k <= 0.2) return "slight";
  if (k <= 0.4) return "fair";
  if (k <= 0.6) return "moderate";
  if (k <= 0.8) return "substantial";
  return "almost perfect";
}

function main() {
  const [keyFile, ...raterFiles] = process.argv.slice(2);
  if (!keyFile || raterFiles.length === 0) {
    console.error("Usage: npx tsx scripts/validation/agreement.ts <judge-key.csv> <rater1.csv> [rater2.csv ...]");
    process.exit(1);
  }
  const judge = readLabels(readFileSync(keyFile, "utf8"));
  const raters = raterFiles.map((f) => readLabels(readFileSync(f, "utf8")));
  const ids = [...judge.keys()].filter((id) => raters.every((r) => r.has(id)));
  console.log(`Rows rated by every rater: ${ids.length}\n`);
  const fmt = (k: number | null) => (k === null ? "  n/a" : k.toFixed(2).padStart(5));
  console.log(`${"behaviour".padEnd(28)} judge%  ${raters.map((_, i) => `J~R${i + 1}`).join("   ")}${raters.length > 1 ? "   R1~R2" : ""}`);
  for (const b of RATED_BEHAVIOURS) {
    const j = ids.map((id) => judge.get(id)![b]);
    const ks = raters.map((r) => cohensKappa(j, ids.map((id) => r.get(id)![b])));
    const rr = raters.length > 1 ? cohensKappa(ids.map((id) => raters[0].get(id)![b]), ids.map((id) => raters[1].get(id)![b])) : undefined;
    const rate = Math.round((j.reduce((s, v) => s + v, 0) / Math.max(1, j.length)) * 100);
    console.log(
      `${b.padEnd(28)} ${String(rate).padStart(4)}%  ${ks.map((k) => `${fmt(k)} ${band(k)}`.padEnd(20)).join("")}${rr !== undefined ? `${fmt(rr)} ${band(rr)}` : ""}`
    );
  }
  console.log("\nKappa bands: Landis & Koch (1977). Behaviours that almost never occur give unstable kappas: report counts too.");
}

if (process.argv[1]?.endsWith("agreement.ts")) main();
