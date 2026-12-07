import "./platform-node.ts";
import { existsSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { auditChannel } from "./channel.ts";
import { compareScripts, type Pair } from "./checks/scripts.ts";
import { resolveConfig, type Config } from "./config.ts";
import { loadConfig } from "./config-file.ts";
import { runGate } from "./gate/index.ts";
import { sampleVideos } from "./sample.ts";
import { attachTranscripts, loadSnapshot, readTextFile } from "./ingest/files.ts";
import { defaultImageFetcher, thumbnailUrl } from "./ingest/thumbnails.ts";
import { attachFetchedTranscripts, type TranscriptOptions } from "./ingest/transcripts.ts";
import { defaultPages, fetchChannel, type Fetcher } from "./ingest/youtube.ts";
import type { ChannelReport, ChannelSnapshot, GateReport, JudgmentVerdict, Stage } from "./types.ts";

/** The operations behind both the CLI and the MCP server. */

function loadVerdicts(path?: string): JudgmentVerdict[] {
  if (!path) return [];
  const data: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!Array.isArray(data)) throw new Error(`${path} must be a JSON array of { id, verdict, note }.`);
  return data as JudgmentVerdict[];
}

const withFiles = (s: ChannelSnapshot, dir?: string) => (dir ? attachTranscripts(s, dir) : s);

export interface ChannelCheckInput {
  /** Channel ID, URL or @handle. Fetched from the public feed, or the Data API when a key is set. */
  channel?: string;
  /** Path to a channel snapshot JSON file, instead of fetching. */
  snapshotPath?: string;
  /** Override the detected genre: factual, story or music. */
  genre?: string;
  transcriptsDir?: string;
  configPath?: string;
  /** Read the transcript of every closely checked video, not a spread sample. */
  deep?: boolean;
  maxVideos?: number;
  apiKey?: string;
  /** Turn off one kind of public-page reading for this run. The config file can turn them off for good. */
  noHistory?: boolean;
  noFrames?: boolean;
  noComments?: boolean;
  /** Do not look for transcripts beyond the files given. */
  noTranscripts?: boolean;
  /** Never start Chrome to read a transcript panel. */
  noBrowser?: boolean;
  /** Start Chrome with a visible window, to watch it or to answer a check by hand. */
  showBrowser?: boolean;
  /** Neither read nor write this machine's cache (transcripts and preview frames). */
  noCache?: boolean;
  /** For tests: stand-ins for the network and the browser. */
  fetcher?: Fetcher;
  openBrowser?: TranscriptOptions["openBrowser"];
  onProgress?: (message: string) => void;
}

/** Everything a channel check reads: the channel's public data, the user's transcript files, then transcripts for a sample of the rest. */
export async function readChannel(input: ChannelCheckInput, config: Config): Promise<ChannelSnapshot> {
  let snapshot = await fetchChannel(input.channel!, {
    apiKey: input.apiKey ?? process.env.YOUTUBE_API_KEY,
    maxVideos: input.maxVideos,
    history: config.fetch.history && !input.noHistory,
    frames: config.fetch.frames && !input.noFrames,
    comments: config.fetch.comments && !input.noComments,
    maxSheetsPerVideo: config.fetch.maxSheetsPerVideo,
    cache: config.fetch.cache && !input.noCache,
    recentVideos: config.recentVideos,
    mostViewedVideos: config.mostViewedVideos,
    onProgress: input.onProgress,
    ...(input.fetcher ? { fetcher: input.fetcher } : {}),
  });
  if (input.transcriptsDir) snapshot = attachTranscripts(snapshot, input.transcriptsDir);
  if (config.fetch.transcripts && !input.noTranscripts)
    snapshot = await attachFetchedTranscripts(snapshot, input.fetcher ?? defaultPages(), {
      sample: config.fetch.transcriptSample,
      ...(input.deep ? { only: deepIds(snapshot, config) } : {}),
      cache: config.fetch.cache && !input.noCache,
      direct: true,
      browser: config.fetch.browser && !input.noBrowser,
      show: input.showBrowser,
      openBrowser: input.openBrowser,
      onProgress: input.onProgress,
    });
  return snapshot;
}

/** The videos the channel check looks at closely: --deep reads a transcript for each of them. */
export function deepIds(snapshot: ChannelSnapshot, config: Config): string[] {
  const { newest, mostViewed } = sampleVideos(snapshot.videos, config);
  return [...newest, ...mostViewed].map((v) => v.id);
}

export async function channelCheck(input: ChannelCheckInput): Promise<ChannelReport> {
  if (!input.channel && !input.snapshotPath) throw new Error("Give a channel (ID, URL or @handle) or a snapshot file.");
  const loaded = loadConfig(input.configPath, input.snapshotPath ? [process.cwd(), dirname(input.snapshotPath)] : [process.cwd()]).config;
  const config = input.genre ? resolveConfig({ ...loaded, channel: { ...loaded.channel, genre: input.genre } }) : loaded;
  const snapshot = input.snapshotPath ? withFiles(loadSnapshot(input.snapshotPath), input.transcriptsDir) : await readChannel(input, config);
  return auditChannel(snapshot, config);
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

/**
 * Thumbnails of the videos a report names, as JPEG data URIs, so the HTML report opens with no
 * network request. Read once, when the report is written. A thumbnail that fails is left out.
 */
export async function reportThumbnails(report: ChannelReport, fetcher: (url: string) => Promise<Uint8Array | null> = defaultImageFetcher): Promise<Record<string, string>> {
  const ids = [...new Set(report.topFixes.flatMap((f) => f.evidence.flatMap((e) => e.ref.split(" + "))).filter((ref) => /^[\w-]{11}$/.test(ref)))].slice(0, 12);
  const out: Record<string, string> = {};
  await Promise.all(
    ids.map(async (id) => {
      try {
        const bytes = await fetcher(thumbnailUrl(id));
        if (bytes && bytes.length < 200_000 && bytes[0] === 0xff && bytes[1] === 0xd8) out[id] = `data:image/jpeg;base64,${Buffer.from(bytes).toString("base64")}`;
      } catch {
        // Offline or blocked: the report shows a plain box instead.
      }
    }),
  );
  return out;
}
