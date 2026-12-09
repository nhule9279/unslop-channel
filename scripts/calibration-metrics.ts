/**
 * For calibration only: one JSON line per saved channel snapshot with the result and, for every rule,
 * its level, severity, internal strength and raw metrics. Threshold sweeps and matched-pair tests are
 * run on this output, outside the repository, so that channel data never enters it.
 *
 *   node scripts/calibration-metrics.ts <snapshot.json | folder of snapshots>... [--config overrides.json] > metrics.jsonl
 *
 * A file name that starts with a group label and an underscore (N_UC....json) carries the group into
 * the line's `group` field. --config takes the same keys as unslop.config.json, to measure a proposed
 * threshold before changing src/config.ts. Same engine as `unslop-channel check --from <snapshot>`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { auditChannelInternal } from "../src/channel.ts";
import { resolveConfig } from "../src/config.ts";
import type { ChannelSnapshot } from "../src/types.ts";

function files(paths: string[]): string[] {
  return paths.flatMap((p) => (statSync(p).isDirectory() ? readdirSync(p).filter((f) => f.endsWith(".json")).sort().map((f) => join(p, f)) : [p]));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const at = args.indexOf("--config");
  const config = resolveConfig(at >= 0 ? JSON.parse(readFileSync(args[at + 1]!, "utf8")) : undefined);
  const list = files(at >= 0 ? [...args.slice(0, at), ...args.slice(at + 2)] : args);
  if (!list.length) {
    process.stderr.write("Usage: node scripts/calibration-metrics.ts <snapshot.json | folder>... [--config overrides.json]\n");
    process.exit(1);
  }
  for (const file of list) {
    const snapshot = JSON.parse(readFileSync(file, "utf8")) as ChannelSnapshot;
    const { report, strengths } = auditChannelInternal(snapshot, config);
    const name = basename(file);
    const videos = snapshot.videos;
    process.stdout.write(
      JSON.stringify({
        file: name,
        group: /^[A-Za-z]+_/.test(name) ? name.split("_")[0] : "",
        id: snapshot.channel.id,
        videos: videos.length,
        shortsShare: videos.length ? videos.filter((v) => (v.durationSeconds ?? Infinity) <= 180).length / videos.length : 0,
        transcripts: videos.filter((v) => (v.transcript ?? "").length > 200).length,
        incomplete: (snapshot.incomplete ?? []).length > 0,
        result: report.overall.level,
        signals: Object.fromEntries(report.signals.map((s) => [s.id, { level: s.level, severity: s.severity, strength: strengths[s.id] ?? null, metrics: s.metrics }])),
      }) + "\n",
    );
  }
}
