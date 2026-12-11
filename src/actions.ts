import "./platform-node.ts";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { auditChannel } from "./channel.ts";
import { compareScripts, type Doc, type Pair } from "./checks/scripts.ts";
import { resolveConfig, type Config } from "./config.ts";
import { derive, parseLang, tr, translator, type Lang, type Msg, type MsgKey, type Params } from "./i18n.ts";
import { loadConfig } from "./config-file.ts";
import { runGate } from "./gate/index.ts";
import { parseHistory, withHistory } from "./gate/history.ts";
import { cacheGet, cachePut } from "./platform.ts";
import { sampledVideos, sampleVideos } from "./sample.ts";
import { checkDraft, inferTitle, loadDraftFiles, validateDeclarations, type DraftFileOptions, type DraftInput } from "./gate/draft.ts";
import type { Competitor } from "./gate/content.ts";
import { searchApi, searchPage, type SearchHit } from "./ingest/search.ts";
import { Refused } from "./ingest/pages.ts";
import { isTemplatePair } from "./checks/titles.ts";
import { hashDistance } from "./phash.ts";
import { attachTranscripts, loadSnapshot, readTextDir, readTextFile, type Cue } from "./ingest/files.ts";
import { captionsOf, fetchWatchPage, type WatchPage } from "./ingest/watch.ts";
import { hashJpeg, type ImageFetcher } from "./ingest/thumbnails.ts";
import { defaultImageFetcher, thumbnailUrl } from "./ingest/thumbnails.ts";
import { attachFetchedTranscripts, cuesToText, readCaptionCues, type TranscriptOptions } from "./ingest/transcripts.ts";
import { defaultPages, fetchChannel, type Fetcher } from "./ingest/youtube.ts";
import { newWaitState, waitNote } from "./ingest/pages.ts";
import type { ChannelReport, ChannelSnapshot, Declarations, DraftReport, GateCheck, GateReport, JudgmentVerdict, Stage, Video } from "./types.ts";

/** The operations behind both the CLI and the MCP server. */

function loadVerdicts(path?: string): JudgmentVerdict[] {
  if (!path) return [];
  const data: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!Array.isArray(data)) throw new Error(`${path} must be a JSON array of { id, verdict, note }.`);
  return data as JudgmentVerdict[];
}

const withFiles = (s: ChannelSnapshot, dir?: string) => (dir ? attachTranscripts(s, dir) : s);

/** The report's language: --lang, else lang in the config file, else English. An unknown code is an error. */
function inReportLang(config: Config, lang?: string): Config {
  return lang === undefined ? config : { ...config, lang: parseLang(lang) };
}

export interface ChannelCheckInput {
  /** Channel ID, URL or @handle. Fetched from the public feed, or the Data API when a key is set. */
  channel?: string;
  /** The report's language (en or vi). Overrides lang in the config file. */
  lang?: string;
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
  /** Least time between two requests to public YouTube pages, in seconds (--pace). Overrides fetch.paceSeconds. */
  paceSeconds?: number;
  /** For tests: stand-ins for the network and the browser. */
  fetcher?: Fetcher;
  openBrowser?: TranscriptOptions["openBrowser"];
  onProgress?: (message: string) => void;
}

/** Everything a channel check reads: the channel's public data, the user's transcript files, then transcripts for a sample of the rest. */
export async function readChannel(input: ChannelCheckInput, config: Config): Promise<ChannelSnapshot> {
  // One budget for waiting on 429s, shared by every read of this check (spec 2026-12-11-wait-on-429).
  const wait = newWaitState({ onWait: input.onProgress });
  const pace = { gapMs: (input.paceSeconds ?? config.fetch.paceSeconds) * 1000, wait };
  let snapshot = await fetchChannel(input.channel!, {
    pace,
    apiKey: input.apiKey ?? process.env.YOUTUBE_API_KEY,
    maxVideos: input.maxVideos,
    history: config.fetch.history && !input.noHistory,
    frames: config.fetch.frames && !input.noFrames,
    comments: config.fetch.comments && !input.noComments,
    maxSheetsPerVideo: config.fetch.maxSheetsPerVideo,
    cache: config.fetch.cache && !input.noCache,
    recentVideos: config.recentVideos,
    mostViewedVideos: config.mostViewedVideos,
    shorts: config.shorts,
    onProgress: input.onProgress,
    ...(input.fetcher ? { fetcher: input.fetcher } : {}),
  });
  if (input.transcriptsDir) snapshot = attachTranscripts(snapshot, input.transcriptsDir);
  if (config.fetch.transcripts && !input.noTranscripts)
    snapshot = await attachFetchedTranscripts(snapshot, input.fetcher ?? defaultPages(pace), {
      sample: config.fetch.transcriptSample,
      shorts: config.shorts,
      ...(input.deep ? { only: deepIds(snapshot, config) } : {}),
      cache: config.fetch.cache && !input.noCache,
      direct: true,
      browser: config.fetch.browser && !input.noBrowser,
      show: input.showBrowser,
      openBrowser: input.openBrowser,
      onProgress: input.onProgress,
    });
  const waited = waitNote(wait);
  return waited ? { ...snapshot, notes: [...(snapshot.notes ?? []), waited] } : snapshot;
}

/** The videos the channel check looks at closely: --deep reads a transcript for each of them. */
export function deepIds(snapshot: ChannelSnapshot, config: Config): string[] {
  return sampledVideos(snapshot.videos, config).map((v) => v.id);
}

export async function channelCheck(input: ChannelCheckInput): Promise<ChannelReport> {
  if (!input.channel && !input.snapshotPath) throw new Error("Give a channel (ID, URL or @handle) or a snapshot file.");
  const loaded = inReportLang(loadConfig(input.configPath, input.snapshotPath ? [process.cwd(), dirname(input.snapshotPath)] : [process.cwd()]).config, input.lang);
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
  /** The report's language (en or vi). Overrides lang in the config file. */
  lang?: string;
}

export function gate(input: GateInput): GateReport {
  const config = inReportLang(loadConfig(input.configPath, [input.dir, dirname(input.dir), process.cwd()]).config, input.lang);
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

const VIDEO_LINK = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})(?![\w-])/i;

export interface Detected {
  check: "draft" | "channel";
  reason: string;
  /** The reason as a message, to put into words in the report's language. */
  because: Msg;
  /** The watch page, when the target was a video link that was read. */
  page?: WatchPage;
}

/**
 * Which check a target gets (#84): an existing folder or file is a draft; a video link whose page says
 * it is unlisted is a draft; a public video link, a handle, a channel ID or a channel URL is a channel.
 * A video page that cannot be read stops the run: nothing else is tried.
 */
export async function detectTarget(target: string, force?: "draft" | "channel", pages: Fetcher = defaultPages(), lang: Lang = "en"): Promise<Detected> {
  const { t } = translator(lang);
  const said = (check: "draft" | "channel", because: Msg, page?: WatchPage): Detected => ({ check, reason: t(because.key, because.params), because, ...(page ? { page } : {}) });
  if (force === "channel") return said("channel", { key: "detect.channelFlag" });
  if (existsSync(target)) return said("draft", { key: statSync(target).isDirectory() ? "detect.folder" : "detect.file", params: { target } });
  const video = target.match(VIDEO_LINK)?.[1];
  if (!video) {
    if (force === "draft") throw new Error(`Not found: ${target}. A draft is a local folder, a script file or a link to an unlisted video.`);
    return said("channel", { key: "detect.channel", params: { target } });
  }
  let page: WatchPage | undefined;
  try {
    page = await fetchWatchPage(pages, video);
  } catch (e) {
    throw new Error(`The video ${target} is not readable: ${e instanceof Error ? e.message : String(e)} Nothing else was tried.`);
  }
  if (!page) throw new Error(`The video ${target} is not readable: it is private, removed or needs a sign-in. Nothing else was tried.`);
  if (force === "draft") return said("draft", { key: "detect.draftFlag" }, page);
  if (page.unlisted) return said("draft", { key: "detect.unlisted", params: { target } }, page);
  return said("channel", { key: "detect.public", params: { target } }, page);
}

export interface DraftCheckInput extends Omit<DraftFileOptions, "lang"> {
  target: string;
  configPath?: string;
  /** The report's language (en or vi). Overrides lang in the config file. */
  lang?: string;
  judgmentsPath?: string;
  /** The channel a local draft belongs to (--channel @handle), to compare it with what the channel published. */
  channelRef?: string;
  /** Never search YouTube for competing videos (--no-search); --vs links are still read. */
  noSearch?: boolean;
  /** Set by detectTarget for a video link. */
  page?: WatchPage;
  /** For tests: stand-ins for the network. */
  fetcher?: Fetcher;
  images?: ImageFetcher;
  /** Reads of the channel a linked video belongs to, as in a channel check. */
  channel?: Omit<ChannelCheckInput, "channel" | "snapshotPath" | "configPath">;
  /** Keep this run in the draft's local history for a before and after: on by default with the cache; "fresh" starts a new history; "peek" compares without storing. */
  history?: "on" | "off" | "fresh" | "peek";
  /** For tests: the time of this run. */
  now?: Date;
  /** Answers to the reviewer questions given directly, as by an agent through MCP. Shown; never change the result. */
  answers?: JudgmentVerdict[];
}

/** Where a draft's history is kept: the video id for a link, else a hash of the absolute path. Never the script. */
export function draftHistoryKey(target: string, page?: WatchPage): string {
  return page ? `video-${page.id}` : `path-${createHash("sha256").update(resolve(target).replace(/[\\/]+$/, "")).digest("hex").slice(0, 32)}`;
}

/** A draft check of a local folder or file, or of an unlisted video compared with its channel. */
export async function draftCheck(input: DraftCheckInput): Promise<DraftReport> {
  const local = !input.page;
  const dirs = local ? [existsSync(input.target) && statSync(input.target).isDirectory() ? input.target : dirname(input.target), process.cwd()] : [process.cwd()];
  const config = inReportLang(loadConfig(input.configPath, dirs).config, input.lang);
  const verdicts = [...loadVerdicts(input.judgmentsPath), ...(input.answers ?? [])];
  const declared = { ...validateDeclarations(config.draft as Record<string, unknown>, "draft in the config"), ...(input.declared ?? {}) };
  const report = await draftReport(input, local, config, verdicts, declared);
  const mode = input.history ?? "on";
  if (mode === "off" || !config.fetch.cache || input.channel?.noCache) return report;
  const key = draftHistoryKey(input.target, input.page);
  const runs = mode === "fresh" ? [] : parseHistory(cacheGet("draft-history", key));
  // "peek" shows the same check again (an agent passing its answers): compared like the last run, and not stored as a new one.
  if (mode === "peek") {
    const at = input.now ?? new Date(runs[runs.length - 1]?.at ?? Date.now());
    return derive(report, withHistory(report, runs.slice(0, -1), at).report, (r) => withHistory(r, runs.slice(0, -1), at).report);
  }
  const now = input.now ?? new Date();
  const { report: ran, file } = withHistory(report, runs, now);
  const withRuns = derive(report, ran, (r) => withHistory(r, runs, now).report);
  cachePut("draft-history", key, JSON.stringify(file));
  return withRuns;
}

async function draftReport(input: DraftCheckInput, local: boolean, config: Config, verdicts: JudgmentVerdict[], declared: Declarations): Promise<DraftReport> {
  if (local) {
    const files = loadDraftFiles(input.target, { ...input, declared, lang: config.lang });
    // The draft's channel: --channel <handle>, else channel.handle in the config. Never asked (#90).
    const channel = input.channelRef ?? config.channel.handle;
    let ownChannel: string | undefined;
    if (channel && files.script) {
      const ctx = await channelContext(channel, input, config);
      files.previous = [...ctx.previous, ...(files.previous ?? [])];
      files.channelName = ctx.name;
      files.channelSeconds = ctx.seconds;
      ownChannel = ctx.id;
    }
    const found = await competitorsFor(input, config, files, ownChannel);
    return checkDraft({ ...files, ...found }, config, verdicts);
  }
  const fromLink = await draftFromLink(input, input.page!, config, declared);
  const found = await competitorsFor(input, config, fromLink, input.page!.channelId, input.page!.id);
  return checkDraft({ ...fromLink, ...found }, config, verdicts);
}

/**
 * An unlisted video as a draft: its title and captions, compared with what the channel has published.
 * Reads only public pages, paced, and stops at the first refusal.
 */
async function draftFromLink(input: DraftCheckInput, page: WatchPage, config: Config, declared: Declarations): Promise<DraftInput> {
  const pages = input.fetcher ?? defaultPages();
  const reads = input.channel ?? {};
  let captions: string | undefined;
  let cues: Cue[] | undefined;
  let refused: string | undefined;
  let browserFailed: string | undefined;
  try {
    cues = await readCaptionCues(pages, page);
    captions = cuesToText(cues);
    if (!captions) cues = undefined;
  } catch (e) {
    refused = e instanceof Error ? e.message : String(e);
  }
  // Captions YouTube serves only to a browser are read the way a channel check reads them.
  if (!captions && !refused && captionsOf(page) !== "none") {
    try {
      const one: ChannelSnapshot = { channel: { id: page.channelId ?? "", title: page.channelId ?? "", url: "" }, source: "public-pages", videos: [{ id: page.id, title: page.title ?? page.id }] };
      const read = await attachFetchedTranscripts(one, pages, {
        sample: 1,
        cache: config.fetch.cache && !reads.noCache,
        needCues: true,
        direct: false,
        browser: config.fetch.browser && !reads.noBrowser,
        show: reads.showBrowser,
        openBrowser: reads.openBrowser,
        onProgress: reads.onProgress,
      });
      captions = read.videos[0]?.transcript;
      cues = read.videos[0]?.transcriptCues;
    } catch (e) {
      browserFailed = e instanceof Error ? e.message : String(e);
    }
  }
  const noScript: Msg = refused
    ? { key: "link.captions.refused", params: { why: refused } }
    : captionsOf(page) === "none"
      ? { key: "link.captions.none" }
      : config.fetch.browser && !reads.noBrowser
        ? browserFailed
          ? { key: "link.captions.failedWhy", params: { why: browserFailed } }
          : { key: "link.captions.failed" }
        : { key: "link.captions.noBrowser" };
  let ctx: ChannelContext | undefined;
  let thumb: string | undefined;
  if (page.channelId && !refused) {
    ctx = await channelContext(page.channelId, input, config, page.id);
    thumb = await draftThumbnail(page.id, input.images);
  }
  // What this function puts into words, in any language, from what it read once.
  const words = (lang: Lang): Partial<DraftInput> => ({
    ...(captions ? { script: { name: translator(lang).t("link.captionsOf", { id: page.id }), text: captions, captions: true, ...(cues?.length ? { cues } : {}) } } : {}),
    extraChecks: ctx ? compareWithChannel(page, ctx.newest, { ...config, lang }, thumb) : [],
  });
  const vs = input.vs ?? [];
  return {
    name: page.title ?? page.id,
    reason: input.reason ?? { key: "detect.unlisted", params: { target: input.target } },
    link: `https://youtu.be/${page.id}`,
    ...words(config.lang ?? "en"),
    ...(captions ? {} : { noScriptReason: noScript }),
    title: input.title,
    ...(page.title ? { knownTitle: { value: page.title, from: "video page" as const } } : {}),
    idea: input.idea,
    vs,
    declared,
    description: page.description,
    ...(ctx ? { channelName: ctx.name, channelSeconds: ctx.seconds } : {}),
    previous: [...(ctx?.previous ?? []), ...(input.previousDir ? [...readTextDir(input.previousDir)].map(([n, text]) => ({ ref: n, label: n, text })) : [])],
    inLang: words,
  };
}

interface ChannelContext {
  id: string;
  name: string;
  /** Transcripts of the channel's published videos, newest first. */
  previous: Doc[];
  newest: Video[];
  seconds: number[];
}

/** What a draft is compared with: the channel's published videos, read as a channel check reads them. */
async function channelContext(channel: string, input: DraftCheckInput, config: Config, excludeId?: string): Promise<ChannelContext> {
  const snapshot = await readChannel({ ...(input.channel ?? {}), channel, ...(input.fetcher ? { fetcher: input.fetcher } : {}) }, config);
  const published = snapshot.videos.filter((v) => v.id !== excludeId);
  const byDate = [...published].sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  const { newest } = sampleVideos(published, config);
  return {
    id: snapshot.channel.id,
    name: snapshot.channel.title,
    previous: byDate.filter((v) => v.transcript).map((v) => ({ ref: v.id, label: v.title, text: v.transcript!, ...(v.transcriptCues?.length ? { cues: v.transcriptCues } : {}) })),
    newest,
    seconds: newest.map((v) => v.durationSeconds ?? 0).filter((x) => x > 60).slice(0, 12),
  };
}

/**
 * Competing videos for a draft (#90 item 2): the --vs links, else a search for the draft's title on
 * YouTube's public search page (or search.list with a key), long videos from other channels in the
 * last few years. Each is read like a channel check reads a transcript. A refusal stops the search and
 * is named in the limits; nothing is retried.
 */
async function competitorsFor(input: DraftCheckInput, config: Config, draft: DraftInput, ownChannelId?: string, ownVideoId?: string): Promise<{ competitors?: Competitor[]; competitorLimits: Msg[] }> {
  const limits: Msg[] = [];
  const { t } = tr(config);
  const note = (key: MsgKey, params?: Params) => limits.push({ key, params });
  if (!draft.script) return { competitorLimits: limits };
  const pages = input.fetcher ?? defaultPages();
  const reads = input.channel ?? {};
  const cc = config.thresholds.competitorCopy;
  const given = [...(draft.vs ?? []), ...(draft.pitch?.competitors ?? []).map((c) => c.url ?? "")].filter((l) => /^https?:\/\//.test(l));
  const linked = [...new Set(given.map((l) => l.match(VIDEO_LINK)?.[1]).filter((x): x is string => !!x))];
  let hits: Pick<SearchHit, "id" | "title">[] = linked.map((id) => ({ id, title: id }));
  // Competing videos the user named are the comparison: no search. Links that are not YouTube videos cannot be read.
  if (given.length > linked.length) note("vs.notYouTube", { n: given.length - linked.length });
  if (!hits.length && given.length) return { competitorLimits: limits };
  if (!hits.length) {
    if (!config.fetch.search || input.noSearch) {
      note("vs.searchOff");
      return { competitorLimits: limits };
    }
    const title = !draft.title?.trim() && draft.knownTitle ? draft.knownTitle.value : inferTitle(draft.script, draft.name, draft.title, draft.pitch?.workingTitle).value;
    const key = reads.apiKey ?? process.env.YOUTUBE_API_KEY;
    const opts = { max: cc.max, excludeChannelId: ownChannelId, minSeconds: cc.minSeconds, maxAgeYears: cc.maxAgeYears };
    try {
      reads.onProgress?.(t("vs.searching"));
      hits = (key ? await searchApi(pages, key, title, opts) : await searchPage(pages, title, opts)).filter((h) => h.id !== ownVideoId);
    } catch (e) {
      // A refusal or a network failure: say so and go on without competitors. Never retried.
      const why = e instanceof Error ? e.message.replace(/\.?$/, ".") : String(e);
      note(e instanceof Refused ? "vs.searchRefused" : "vs.searchFailed", { why });
      return { competitorLimits: limits };
    }
    if (!hits.length) {
      note("vs.noneFound", { title, years: cc.maxAgeYears });
      return { competitorLimits: limits };
    }
    note(key ? "vs.foundApi" : "vs.foundPage", { title, list: hits.map((h) => `"${h.title}"`).join(", ") });
  }
  const snapshot: ChannelSnapshot = { channel: { id: "competitors", title: "competing videos", url: "" }, source: "public-pages", videos: hits.map((h) => ({ id: h.id, title: h.title })) };
  let read = snapshot;
  try {
    read = await attachFetchedTranscripts(snapshot, pages, {
      sample: hits.length,
      only: hits.map((h) => h.id),
      cache: config.fetch.cache && !reads.noCache,
      direct: true,
      browser: config.fetch.browser && !reads.noBrowser,
      show: reads.showBrowser,
      openBrowser: reads.openBrowser,
      onProgress: reads.onProgress,
    });
  } catch (e) {
    const why = e instanceof Error ? e.message.replace(/\.?$/, ".") : String(e);
    note(e instanceof Refused ? "vs.transcriptsRefused" : "vs.transcriptsFailed", { why });
  }
  const competitors: Competitor[] = read.videos.map((v) => ({ ref: v.id, label: v.title, ...(v.transcript?.trim() ? { text: v.transcript } : { unreadable: t("vs.unreadable") }) }));
  const missing = competitors.filter((c) => !c.text);
  if (missing.length) note("vs.missing", { list: missing.map((c) => `"${c.label}"`).join(", ") });
  // A silent block looks like videos without captions. Say so when reads were lost, or when none came back at all.
  if (read.incomplete?.length) note("vs.partial", { why: read.incomplete.join(" ") });
  else if (competitors.length >= 2 && missing.length === competitors.length)
    note("vs.noneRead", { n: competitors.length });
  return { competitors, competitorLimits: limits };
}

async function draftThumbnail(id: string, images: ImageFetcher = defaultImageFetcher): Promise<string | undefined> {
  try {
    const bytes = await images(thumbnailUrl(id));
    return bytes ? hashJpeg(bytes) : undefined;
  } catch {
    return undefined;
  }
}

/** The linked draft against the channel's newest videos: shared title template, look-alike thumbnail. Low risk at most. */
export function compareWithChannel(page: Pick<WatchPage, "id" | "title">, published: Video[], config: Config, thumbHash?: string): GateCheck[] {
  const out: GateCheck[] = [];
  const { t } = tr(config);
  const tpl = config.thresholds.titleTemplate;
  if (page.title && published.length >= 4) {
    const same = published.filter((v) => isTemplatePair(page.title!, v.title, tpl));
    const flag = same.length >= 2;
    out.push({
      id: "pitch.title-template",
      title: t("link.titleTemplate.title"),
      kind: "measured",
      status: flag ? "warn" : "pass",
      message: flag ? t("link.titleTemplate.hit", { n: same.length, total: published.length }) : t("link.titleTemplate.ok", { total: published.length }),
      fix: flag ? t("link.titleTemplate.fix") : undefined,
      evidence: same.slice(0, 3).map((v) => ({ ref: v.id, label: v.title })),
      metrics: { sameTemplate: same.length, compared: published.length },
    });
  }
  const hashes = published.filter((v) => v.thumbnailHash);
  if (thumbHash && hashes.length >= 4) {
    const cfg = config.thresholds.thumbnailSimilarity;
    const alike = hashes.filter((v) => hashDistance(thumbHash, v.thumbnailHash!) <= cfg.maxDistance);
    const flag = alike.length / hashes.length >= cfg.reviewShare;
    out.push({
      id: "cut.thumbnail",
      title: t("link.thumbnail.title"),
      kind: "measured",
      status: flag ? "warn" : "pass",
      message: t("link.thumbnail.message", { n: alike.length, total: hashes.length }),
      fix: flag ? t("link.thumbnail.fix") : undefined,
      evidence: alike.slice(0, 3).map((v) => ({ ref: v.id, label: v.title })),
      metrics: { alike: alike.length, compared: hashes.length },
    });
  }
  return out;
}
