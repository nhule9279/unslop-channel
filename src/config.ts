import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";

/**
 * Every threshold lives here and can be overridden per channel in
 * unslop.config.yaml (or .json). The channel's own file always wins.
 */
export interface Config {
  channel: {
    name?: string;
    niche?: string;
    /** Set true when a real, credentialed person hosts the channel. Turns off the fake-expert rule. */
    hostIsCredentialedHuman: boolean;
    /** What kind of channel this is, when detection from the YouTube categories and the videos' words gets it wrong. */
    genre?: "factual" | "story" | "music";
  };
  /** How many of the newest videos the repetition checks look at. */
  recentVideos: number;
  /** How many of the most viewed videos are added to that sample, when view counts are known. */
  mostViewedVideos: number;
  /** Below this many videos a channel gets no verdict and no score: there is too little to judge. */
  minVideos: number;
  /** What a channel check reads from public YouTube pages beyond the feed. Each can be turned off. */
  fetch: {
    history: boolean;
    frames: boolean;
    comments: boolean;
    maxSheetsPerVideo: number;
    /** Look for transcripts of a sample of videos when the user gave no files. */
    transcripts: boolean;
    /** How many videos, spread over the whole history, get a transcript. */
    transcriptSample: number;
    /** May the Chrome installed on this machine be started, hidden and with a temporary profile, to read the transcript panel of public video pages. */
    browser: boolean;
    /** Keep fetched transcripts, preview-frame hashes, the upload list and older videos' comments in this machine's cache folder so that the next run only reads new videos. */
    cache: boolean;
  };
  thresholds: {
    titleTemplate: { pairSimilarity: number; minSharedContentTokens: number; reviewShare: number; failShare: number };
    /** maxDistance: how many of the 64 hash bits two thumbnails may differ by and still count as one layout. */
    thumbnailSimilarity: { maxDistance: number; reviewShare: number };
    /** maxDistance: hash bits two frames may differ by and still be the same shot. edgeSeconds: start and end of a video left out, where an intro or outro sits. */
    visualReuse: { maxDistance: number; edgeSeconds: number; reviewShare: number };
    /** minPerVideo: complaint comments a video needs before it counts. */
    viewerComplaints: { minPerVideo: number; reviewShare: number };
    /** factualNoteShare: below this share of sampled videos citing sources, a factual channel gets a note. Never a result. */
    sourceCiting: { factualNoteShare: number };
    scriptRepetition: { shingleSize: number; introOutroWords: number; review: number; fail: number };
    massProduction: { burstMinutes: number; reviewShare: number; failShare: number; maxPerDayReview: number; perDayBurst: number; perDayShareReview: number };
    boilerplateDescriptions: { minUniqueChars: number; reviewShare: number };
    sensitivePersona: { failShare: number };
    reuse: { warnShare: number; blockShare: number };
    verbatim: { runWords: number; warnShare: number; blockShare: number };
  };
  script: {
    /** Label (or labels) that introduce narration inside a section, as in "**Narration:**". Common labels in several languages are recognised without being listed. */
    narrationLabel: string | string[];
    wpm: number;
    /** [min, max] narration words, or null for no limit. */
    wordRange: [number, number] | null;
    maxSentenceWords: number | null;
    maxSectionSeconds: number | null;
    minSources: number;
  };
  useDefaultBannedPhrases: boolean;
  /** Channel-specific phrases to flag in scripts, on top of the defaults. */
  bannedPhrases: string[];
}

export const DEFAULT_CONFIG: Config = {
  channel: { hostIsCredentialedHuman: false },
  recentVideos: 20,
  mostViewedVideos: 10,
  minVideos: 5,
  fetch: { history: true, frames: true, comments: true, maxSheetsPerVideo: 12, transcripts: true, transcriptSample: 12, browser: true, cache: true },
  thresholds: {
    titleTemplate: { pairSimilarity: 0.6, minSharedContentTokens: 2, reviewShare: 0.4, failShare: 0.7 },
    thumbnailSimilarity: { maxDistance: 10, reviewShare: 0.4 },
    visualReuse: { maxDistance: 6, edgeSeconds: 20, reviewShare: 0.3 },
    viewerComplaints: { minPerVideo: 2, reviewShare: 0.3 },
    sourceCiting: { factualNoteShare: 0.2 },
    scriptRepetition: { shingleSize: 5, introOutroWords: 60, review: 0.15, fail: 0.35 },
    massProduction: { burstMinutes: 10, reviewShare: 0.1, failShare: 0.3, maxPerDayReview: 5, perDayBurst: 3, perDayShareReview: 0.5 },
    boilerplateDescriptions: { minUniqueChars: 40, reviewShare: 0.8 },
    sensitivePersona: { failShare: 0.3 },
    reuse: { warnShare: 0.5, blockShare: 0.8 },
    verbatim: { runWords: 12, warnShare: 0.05, blockShare: 0.2 },
  },
  script: {
    narrationLabel: "Narration",
    wpm: 150,
    wordRange: null,
    maxSentenceWords: 35,
    maxSectionSeconds: null,
    minSources: 3,
  },
  useDefaultBannedPhrases: true,
  bannedPhrases: [],
};

/** Stock phrasing that makes one script interchangeable with another. Flagged as a warning only. */
export const DEFAULT_BANNED_PHRASES = [
  "delve",
  "tapestry",
  "testament to",
  "a symphony of",
  "in a world where",
  "let that sink in",
  "buckle up",
  "here's where it gets",
  "here's the part nobody",
  "the answer might surprise you",
  "the truth is more complicated",
  "it's not just",
  "it wasn't just",
  "scientists have proven",
  "what they don't want you to know",
  "in today's video",
  "without further ado",
  "game-changer",
  "unlock the secrets",
];

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

/** Keys that have no default, so they are absent from DEFAULT_CONFIG but still valid. */
const OPTIONAL_KEYS = new Set(["channel.name", "channel.niche", "channel.genre"]);

function merge<T>(base: T, over: unknown, path: string): T {
  if (!isObject(base) || !isObject(over)) return (over === undefined ? base : over) as T;
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(over)) {
    if (!(k in base) && OPTIONAL_KEYS.has(`${path}${k}`)) {
      out[k] = v;
      continue;
    }
    if (!(k in base)) throw new Error(`Unknown config key "${path}${k}". Run "unslop-channel explain" to see valid thresholds.`);
    out[k] = merge((base as Record<string, unknown>)[k], v, `${path}${k}.`);
  }
  return out as T;
}

export function resolveConfig(overrides?: unknown): Config {
  const config = overrides === undefined || overrides === null ? DEFAULT_CONFIG : merge(DEFAULT_CONFIG, overrides, "");
  const genre = config.channel.genre;
  if (genre !== undefined && !["factual", "story", "music"].includes(genre)) throw new Error(`channel.genre must be factual, story or music; got "${String(genre)}".`);
  return config;
}

export const CONFIG_FILES = ["unslop.config.yaml", "unslop.config.yml", "unslop.config.json"];

/** Load a config file. With no explicit path, look in the given directories in order. */
export function loadConfig(explicitPath?: string, searchDirs: string[] = [process.cwd()]): { config: Config; path: string | null } {
  let path: string | null = explicitPath ?? null;
  if (path && !existsSync(path)) throw new Error(`Config file not found: ${path}`);
  if (!path) {
    outer: for (const dir of searchDirs) {
      for (const name of CONFIG_FILES) {
        const p = join(dir, name);
        if (existsSync(p)) {
          path = p;
          break outer;
        }
      }
    }
  }
  if (!path) return { config: DEFAULT_CONFIG, path: null };
  const raw = readFileSync(path, "utf8");
  const data: unknown = path.endsWith(".json") ? JSON.parse(raw) : parseYaml(raw);
  return { config: resolveConfig(data), path };
}

export function bannedPhrases(config: Config): string[] {
  return [...(config.useDefaultBannedPhrases ? DEFAULT_BANNED_PHRASES : []), ...config.bannedPhrases];
}
