/**
 * For calibration only: each rule's internal strength (0-100, higher means further from a flag),
 * which reports no longer show. Reads saved channel snapshots and prints one CSV row per channel.
 *
 *   node scripts/calibration-strengths.ts <snapshot.json | folder of snapshots>... > strengths.csv
 *
 * Use it in place of reading `score` from report JSON (removed in 0.4.0, #74). Same engine,
 * same defaults as `unslop-channel check --from <snapshot>`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { auditChannelInternal } from "../src/index.ts";
import type { ChannelSnapshot } from "../src/types.ts";

export const RULES = ["title-templating", "thumbnail-similarity", "visual-reuse", "script-repetition", "mass-production", "sensitive-persona", "viewer-complaints"];

export function strengthRow(file: string, snapshot: ChannelSnapshot): string[] {
  const { report, strengths } = auditChannelInternal(snapshot);
  const measured = RULES.map((id) => strengths[id]).filter((x): x is number => typeof x === "number");
  const level = (id: string) => report.signals.find((s) => s.id === id)?.level ?? "";
  // "overall" is the lowest strength among rules that set the result, the number reports used to show.
  const overall = report.overall.worstSignal ? strengths[report.overall.worstSignal] : null;
  const still = report.signals.find((s) => s.id === "still-frames")?.metrics.meanStillShare;
  return [basename(file), snapshot.channel.id, report.overall.level, String(overall ?? ""), String(measured.length ? Math.min(...measured) : ""), ...RULES.flatMap((id) => [String(strengths[id] ?? ""), level(id)]), String(still ?? "")];
}

export function header(): string[] {
  return ["file", "channel", "result", "overall", "minStrength", ...RULES.flatMap((id) => [id, `${id}.level`]), "meanStillShare"];
}

const csv = (cells: string[]) => cells.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",");

function files(paths: string[]): string[] {
  return paths.flatMap((p) => (statSync(p).isDirectory() ? readdirSync(p).filter((f) => f.endsWith(".json")).sort().map((f) => join(p, f)) : [p]));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const list = files(process.argv.slice(2));
  if (!list.length) {
    process.stderr.write("Usage: node scripts/calibration-strengths.ts <snapshot.json | folder>...\n");
    process.exit(3);
  }
  process.stdout.write(csv(header()) + "\n");
  for (const f of list) {
    const raw = JSON.parse(readFileSync(f, "utf8"));
    const snap: ChannelSnapshot = raw.snapshot ?? raw;
    if (!Array.isArray(snap.videos)) {
      process.stderr.write(`Skipped ${f}: not a channel snapshot\n`);
      continue;
    }
    process.stdout.write(csv(strengthRow(f, snap)) + "\n");
  }
}
