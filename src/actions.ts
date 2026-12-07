import { existsSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { auditChannel } from "./channel.ts";
import { compareScripts, type Pair } from "./checks/scripts.ts";
import { loadConfig } from "./config.ts";
import { runGate } from "./gate/index.ts";
import { attachTranscripts, loadSnapshot, readTextFile } from "./ingest/files.ts";
import { fetchChannel } from "./ingest/youtube.ts";
import type { ChannelReport, GateReport, JudgmentVerdict, Stage } from "./types.ts";

/** The operations behind both the CLI and the MCP server. */

function loadVerdicts(path?: string): JudgmentVerdict[] {
  if (!path) return [];
  const data: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!Array.isArray(data)) throw new Error(`${path} must be a JSON array of { id, verdict, note }.`);
  return data as JudgmentVerdict[];
}

export interface ChannelCheckInput {
  /** Channel ID, URL or @handle. Fetched from the public feed, or the Data API when a key is set. */
  channel?: string;
  /** Path to a channel snapshot JSON file, instead of fetching. */
  snapshotPath?: string;
  transcriptsDir?: string;
  configPath?: string;
  judgmentsPath?: string;
  maxVideos?: number;
  apiKey?: string;
  /** Turn off one kind of public-page reading for this run. The config file can turn them off for good. */
  noHistory?: boolean;
  noFrames?: boolean;
  noComments?: boolean;
  onProgress?: (message: string) => void;
}

export async function channelCheck(input: ChannelCheckInput): Promise<ChannelReport> {
  if (!input.channel && !input.snapshotPath) throw new Error("Give a channel (ID, URL or @handle) or a snapshot file.");
  const { config } = loadConfig(input.configPath, input.snapshotPath ? [process.cwd(), dirname(input.snapshotPath)] : [process.cwd()]);
  let snapshot = input.snapshotPath
    ? loadSnapshot(input.snapshotPath)
    : await fetchChannel(input.channel!, {
        apiKey: input.apiKey ?? process.env.YOUTUBE_API_KEY,
        maxVideos: input.maxVideos,
        history: config.fetch.history && !input.noHistory,
        frames: config.fetch.frames && !input.noFrames,
        comments: config.fetch.comments && !input.noComments,
        maxSheetsPerVideo: config.fetch.maxSheetsPerVideo,
        recentVideos: config.recentVideos,
        mostViewedVideos: config.mostViewedVideos,
        onProgress: input.onProgress,
      });
  if (input.transcriptsDir) snapshot = attachTranscripts(snapshot, input.transcriptsDir);
  return auditChannel(snapshot, config, loadVerdicts(input.judgmentsPath));
}

export interface GateInput {
  stage: Stage;
  dir: string;
  configPath?: string;
  judgmentsPath?: string;
  previousDir?: string;
}

export function gate(input: GateInput): GateReport {
  const { config } = loadConfig(input.configPath, [input.dir, dirname(input.dir), process.cwd()]);
  return runGate(input.stage, input.dir, { config, verdicts: loadVerdicts(input.judgmentsPath), previousDir: input.previousDir });
}

export function compare(paths: string[], configPath?: string): { pairs: Pair[]; thresholds: { review: number; fail: number } } {
  if (paths.length < 2) throw new Error("Give at least two script or transcript files to compare.");
  for (const p of paths) if (!existsSync(p)) throw new Error(`File not found: ${p}`);
  const { config } = loadConfig(configPath);
  const cfg = config.thresholds.scriptRepetition;
  const { pairs } = compareScripts(paths.map((p) => ({ ref: p, label: p, text: readTextFile(p) })), cfg);
  return { pairs, thresholds: { review: cfg.review, fail: cfg.fail } };
}
