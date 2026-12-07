/**
 * The browser-safe core (#26): scoring, reports and public-page reading, with no Node-only code.
 * A browser or another host calls configurePlatform() to give it a cache and the WebP decoder.
 * The package root (src/index.ts) re-exports all of this and sets up the Node defaults.
 */
export * from "./types.ts";
export { VERSION } from "./version.ts";
export { DEFAULT_CONFIG, DEFAULT_BANNED_PHRASES, CALIBRATION, CALIBRATION_LABEL, resolveConfig, type Config } from "./config.ts";
export { auditChannel, auditChannelInternal, rankFixes, type InternalChannelResult } from "./channel.ts";
export { checkTitles, isTemplatePair, titleClusters } from "./checks/titles.ts";
export { checkThumbnails, largestThumbnailGroup } from "./checks/thumbnails.ts";
export { perceptualHash, hashDistance } from "./phash.ts";
export { attachThumbnailHashes, hashJpeg, thumbnailUrl, type ImageFetcher } from "./ingest/thumbnails.ts";
export { checkScripts, compareScripts, type Doc, type Pair } from "./checks/scripts.ts";
export { checkProduction } from "./checks/production.ts";
export { checkPersona } from "./checks/persona.ts";
export { checkHumanSignals } from "./checks/human.ts";
export { detectGenre } from "./genre.ts";
export { fetchChannel, parseFeed, parseChannelRef, type FetchOptions } from "./ingest/youtube.ts";
export { render, channelReportMarkdown, gateReportMarkdown } from "./report.ts";
export { explanations } from "./explain.ts";
export { CHANNEL_JUDGMENTS, GATE_JUDGMENTS } from "./judgments.ts";
export { configurePlatform, type CacheStore, type Platform } from "./platform.ts";
