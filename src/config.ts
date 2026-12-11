import { DEFAULT_SHORTS } from "./sample.ts";
import { parseLang, type Lang } from "./i18n.ts";
import type { Declarations } from "./types.ts";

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
    /** The channel's @handle, channel ID or URL, so a draft check can compare drafts with what the channel published. */
    handle?: string;
  };
  /** Language of the words in the report (#98). Results are the same in every language. Default en. */
  lang?: Lang;
  /** How many of the newest videos the repetition checks look at. */
  recentVideos: number;
  /** How many of the most viewed videos are added to that sample, when view counts are known. */
  mostViewedVideos: number;
  /** Shorts and long videos are checked apart when the channel has enough of both (#46). */
  shorts: import("./sample.ts").ShortsConfig;
  /** Below this many videos a channel gets no verdict: there is too little to judge. */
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
    /** May a draft check search YouTube's public search page for competing videos when none are given (--no-search turns it off). */
    search: boolean;
    /** Least time between two requests to public YouTube pages, in seconds (--pace). From 0.5 to 10; 2 suits a batch of many channels. */
    paceSeconds: number;
  };
  thresholds: {
    titleTemplate: { pairSimilarity: number; minSharedContentTokens: number; reviewShare: number; failShare: number };
    /** maxDistance: how many of the 64 hash bits two thumbnails may differ by and still count as one layout. */
    thumbnailSimilarity: { maxDistance: number; reviewShare: number };
    /** maxDistance: hash bits two frames may differ by and still be the same shot. edgeSeconds: start and end of a video left out, where an intro or outro sits. */
    visualReuse: { maxDistance: number; edgeSeconds: number; reviewShare: number };
    /**
     * Held pictures (#71). minHoldSeconds: a picture shown this long counts as held. videoShare: a video is slideshow-like when held
     * pictures fill this share of it and it has at least max(3, minDistinctPer10Min per 10 minutes) different ones. reviewShare: share of
     * sampled videos that are slideshow-like for a flag (Low risk at most, weak basis). scored: false keeps the signal at Info
     * ("being calibrated"); the 0.3.0 matched-pairs run did not show held pictures separating channels well enough to score them.
     */
    stillFrames: { minHoldSeconds: number; videoShare: number; minDistinctPer10Min: number; reviewShare: number; scored: boolean };
    /** minPerVideo: complaint comments a video needs before it counts. */
    viewerComplaints: { minPerVideo: number; reviewShare: number };
    /** factualNoteShare: below this share of sampled videos citing sources, a factual channel gets a note. Never a result. */
    sourceCiting: { factualNoteShare: number };
    scriptRepetition: { shingleSize: number; introOutroWords: number; review: number; fail: number };
    massProduction: { burstMinutes: number; reviewShare: number; failShare: number; maxPerDayReview: number; perDayBurst: number; perDayShareReview: number };
    boilerplateDescriptions: { minUniqueChars: number; reviewShare: number };
    sensitivePersona: { failShare: number };
    reuse: { warnShare: number; blockShare: number };
    /**
     * Same outline as the channel's recent videos (#90). Each sentence's first skeletonTokens tokens after masking names, numbers
     * and subject words; review: share of the draft's sentences in the same order as one recent video; minVideos: how many recent
     * videos must reach it. scored: false keeps it at Low risk until calibration backs it; failShare is the share of recent videos for High risk then.
     */
    outline: { skeletonTokens: number; review: number; minVideos: number; recentVideos: number; failShare: number; scored: boolean; maxWordsPerSentence: number };
    verbatim: { runWords: number; warnShare: number; blockShare: number };
    /** The draft against competing videos (#90 item 2). High risk on word-for-word copying only once calibrated. */
    competitorCopy: { scored: boolean; max: number; maxAgeYears: number; minSeconds: number; maxQuotedShare: number };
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
  /** Facts about every draft of this channel, so their notes are hidden. Optional; never asked for. */
  draft: Declarations;
  useDefaultBannedPhrases: boolean;
  /** Channel-specific phrases to flag in scripts, on top of the defaults. */
  bannedPhrases: string[];
}

export const DEFAULT_CONFIG: Config = {
  channel: { hostIsCredentialedHuman: false },
  recentVideos: 20,
  mostViewedVideos: 10,
  shorts: { ...DEFAULT_SHORTS },
  minVideos: 5,
  fetch: { history: true, frames: true, comments: true, maxSheetsPerVideo: 12, transcripts: true, transcriptSample: 12, browser: true, cache: true, search: true, paceSeconds: 0.5 },
  thresholds: {
    titleTemplate: { pairSimilarity: 0.6, minSharedContentTokens: 2, reviewShare: 0.4, failShare: 0.7 },
    thumbnailSimilarity: { maxDistance: 10, reviewShare: 0.4 },
    visualReuse: { maxDistance: 6, edgeSeconds: 20, reviewShare: 0.3 },
    stillFrames: { minHoldSeconds: 4, videoShare: 0.5, minDistinctPer10Min: 8, reviewShare: 0.5, scored: false },
    viewerComplaints: { minPerVideo: 2, reviewShare: 0.3 },
    sourceCiting: { factualNoteShare: 0.2 },
    scriptRepetition: { shingleSize: 5, introOutroWords: 60, review: 0.15, fail: 0.35 },
    massProduction: { burstMinutes: 10, reviewShare: 0.1, failShare: 0.3, maxPerDayReview: 5, perDayBurst: 3, perDayShareReview: 0.5 },
    boilerplateDescriptions: { minUniqueChars: 40, reviewShare: 0.8 },
    sensitivePersona: { failShare: 0.3 },
    reuse: { warnShare: 0.5, blockShare: 0.8 },
    outline: { skeletonTokens: 4, review: 0.5, minVideos: 3, recentVideos: 12, failShare: 0.5, scored: false, maxWordsPerSentence: 60 },
    verbatim: { runWords: 12, warnShare: 0.05, blockShare: 0.2 },
    competitorCopy: { scored: false, max: 5, maxAgeYears: 3, minSeconds: 240, maxQuotedShare: 0.4 },
  },
  script: {
    narrationLabel: "Narration",
    wpm: 150,
    wordRange: null,
    maxSentenceWords: 35,
    maxSectionSeconds: null,
    minSources: 3,
  },
  draft: {},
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
const OPTIONAL_KEYS = new Set(["lang", "channel.name", "channel.niche", "channel.genre", "channel.handle", "draft.voice", "draft.presenter", "draft.footage", "draft.aiLabel"]);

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

/** A pace in seconds from --pace or fetch.paceSeconds, checked to lie between 0.5 and 10 (spec 2026-12-11-wait-on-429). */
export function parsePace(value: unknown): number {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
  if (!Number.isFinite(n) || n < 0.5 || n > 10) throw new Error(`--pace must be a number of seconds from 0.5 to 10; got "${String(value)}".`);
  return n;
}

export function resolveConfig(overrides?: unknown): Config {
  const config = overrides === undefined || overrides === null ? DEFAULT_CONFIG : merge(DEFAULT_CONFIG, overrides, "");
  if (config.fetch.paceSeconds !== DEFAULT_CONFIG.fetch.paceSeconds) parsePace(config.fetch.paceSeconds);
  if (config.lang !== undefined) config.lang = parseLang(config.lang);
  const genre = config.channel.genre;
  if (genre !== undefined && !["factual", "story", "music"].includes(genre)) throw new Error(`channel.genre must be factual, story or music; got "${String(genre)}".`);
  return config;
}

export function bannedPhrases(config: Config): string[] {
  return [...(config.useDefaultBannedPhrases ? DEFAULT_BANNED_PHRASES : []), ...config.bannedPhrases];
}

/**
 * How far calibration backs each rule. Not a threshold and not configurable: it records the result of
 * the last calibration run and changes only in a calibration pull request that states the numbers.
 * Run of 2026-12-07 (0.3.0): 59 popularity-matched pairs of demonetized and monetized channels.
 * mass-production 19 / 4 (sign test p 0.003); thumbnail-similarity 8 / 2 (p 0.11, long-form only 6 / 0);
 * title-templating, visual-reuse, script-repetition and viewer-complaints did not separate; still frames
 * pointed the right way and are not scored yet (#71). sensitive-persona is a hard rule from the policy text.
 * Run of 2026-12-09 (0.6.1, live on a home connection, transcripts read through Chrome, median 11 per channel):
 * the same 60 pairs, all scorable. mass-production 19 / 4 again (p 0.003; High risk on 2 N, 0 M);
 * thumbnail-similarity 8 / 2 (p 0.11); title-templating 29 / 21, visual-reuse 29 / 22, script-repetition on
 * fetched captions 10 / 12, viewer-complaints 7 / 7: still no separation. still-frames slideshowShare N higher in
 * 22 pairs, lower in 9 (p 0.03), but scored at reviewShare 0.3 it would flag 11 N and 3 M, mostly alone (a note),
 * and move no N result while adding one M flag, so it stays Info. No label or threshold changed.
 * Run of 2026-12-10 (0.6.1, the other 480 channels, 240 N and 240 M unpaired, read through the YouTube Data API:
 * every video's exact time and full description, thumbnails, transcripts from NexLev and Exa (median 11 N, 9 M),
 * preview frames read on a home connection for 478 channels).
 * mass-production flags 38 N and 33 M: bursts within 10 minutes 9 N / 3 M and 5+ uploads in a day 14 N / 5 M
 * still point the right way, but boilerplate descriptions (>= 0.8) are 16 N / 19 M and alone make 17 of the
 * 33 M flags; daily bursts 16 N / 14 M. script-repetition on fetched captions flags 2 N / 3 M (meanNearest
 * >= 0.02: 16 N / 8 M); thumbnail-similarity 1 N / 0 M (largestGroupShare >= 0.10: 25 N / 26 M);
 * sensitive-persona 7 N / 4 M; title-templating 2 N / 0 M; visual-reuse 1 N / 0 M (meanReusedShare >= 0.30:
 * 15 N / 15 M); viewer-complaints none. still-frames slideshowShare is higher on N again (>= 0.3: 31 N / 17 M,
 * AUC 0.59) and stays Info. No label or threshold changed.
 * #156 (2026-12-11): daily batches and boilerplate descriptions became notes only. mass-production then flags
 * 5 N / 1 M on the 60 pairs (strength pairs 13 / 3, p 0.02; was 19 / 4) and 20 N / 6 M on the 480 (was 38 / 33);
 * High risk unchanged (2 N / 0 M and 2 N / 1 M).
 */
export const CALIBRATION: Record<string, { label: import("./types.ts").CalibrationLabel; note: string }> = {
  "mass-production": { label: "backed", note: "Flagged demonetized channels clearly more often than matched monetized ones (13 pairs to 3), and on 480 more channels 20 demonetized to 6 monetized." },
  "thumbnail-similarity": { label: "early", note: "Points the right way, but too few channels were flagged to be sure (8 pairs to 2)." },
  "sensitive-persona": { label: "policy-rule", note: "A hard rule taken from the policy text, not a statistical signal." },
  "title-templating": { label: "not-yet", note: "Did not tell demonetized and monetized channels apart in the last calibration run." },
  "visual-reuse": { label: "not-yet", note: "Did not tell demonetized and monetized channels apart in the last calibration run." },
  "script-repetition": { label: "not-yet", note: "Did not tell demonetized and monetized channels apart in the last calibration run." },
  "viewer-complaints": { label: "not-yet", note: "Did not tell demonetized and monetized channels apart in the last calibration run." },
  "still-frames": { label: "being-calibrated", note: "Reported only. Pointed the right way in the last run; not part of any result yet." },
};

export const CALIBRATION_LABEL: Record<import("./types.ts").CalibrationLabel, string> = {
  backed: "Backed by calibration",
  early: "Early signal",
  "policy-rule": "Policy rule",
  "not-yet": "Not calibrated yet",
  "being-calibrated": "Being calibrated",
};
