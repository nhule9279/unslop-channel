import { splitFormats, type ShortsConfig } from "../sample.ts";
import type { ChannelSnapshot, Video } from "../types.ts";
import { cacheGet, cachePut } from "../platform.ts";
import type { Cue } from "./files.ts";
import { findAll, Refused, type PageFetcher } from "./pages.ts";
import { captionsOf, fetchWatchPage, type WatchPage } from "./watch.ts";
import { NO_BUTTON, pressShowTranscript, readPanel, type PanelRow } from "./transcript-panel.ts";

/**
 * Where a video's transcript comes from, tried in this order:
 *  1. a file the user provided (attached before this module runs, always wins)
 *  2. this machine's cache from an earlier run
 *  3. the public caption track, when YouTube serves it to a plain request (now rare)
 *  4. the "Show transcript" panel of the public video page, read in the Chrome installed on
 *     this machine, started hidden with a temporary profile that is deleted afterwards.
 *     The user's own Chrome profile, tabs and accounts are never opened.
 * Nothing here signs in, forges a verification token, uses a proxy or downloads video or audio.
 * When every route fails the video is marked, and the report says the script check was not measured.
 */

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x && typeof x === "object" ? (x as Obj) : {});
/** One line of text, without sound tags such as [music] that captions add and a script does not have. */
const clean = (s: string) => s.replace(/\[[^\]\[]{1,24}\]/g, " ").replace(/\s+/g, " ").trim();

/** Timed caption lines from YouTube's json3 caption format. */
export function parseJson3Cues(body: string): Cue[] {
  try {
    const events = obj(JSON.parse(body)).events;
    return (Array.isArray(events) ? events : [])
      .map((e) => ({ t: Number(obj(e).tStartMs ?? 0) / 1000, text: clean((Array.isArray(obj(e).segs) ? (obj(e).segs as unknown[]) : []).map((s) => String(obj(s).utf8 ?? "")).join("")) }))
      .filter((c) => c.text);
  } catch {
    return [];
  }
}

/** Caption text from YouTube's json3 caption format. */
export function parseJson3(body: string): string {
  return clean(parseJson3Cues(body).map((c) => c.text).join(" "));
}

const STAMP = /^(\d+:\d\d(:\d\d)?|\d+ (second|minute|hour)s?(,? \d+ (second|minute|hour)s?)*)$/i;

/** Every string under a node, in order. */
function strings(node: unknown, out: string[] = []): string[] {
  if (typeof node === "string") out.push(node);
  else if (Array.isArray(node)) for (const x of node) strings(x, out);
  else if (node && typeof node === "object") for (const [k, v] of Object.entries(node)) if (!/tracking|params|endpoint|command|accessib|a11y|label/i.test(k)) strings(v, out);
  return out;
}

/**
 * Transcript text from the answer the page gets when a viewer opens "Show transcript".
 * Two shapes are known: the older transcriptSegmentRenderer, and the newer panel whose
 * segments are transcriptSegmentViewModel. The newer one is read loosely (the spoken line
 * is the longest text in a segment that is not a time stamp), so a renamed field does not break it.
 */
export function parseTranscriptPanel(json: unknown): string {
  return clean(parseTranscriptPanelCues(json).map((c) => c.text).join(" "));
}

/** "1:07" or "1:02:03" in seconds. */
export function stampSeconds(stamp: string): number | undefined {
  const m = stamp.trim().match(/^(?:(\d+):)?(\d+):(\d\d)$/);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : undefined;
}

/** The transcript panel as timed lines. A segment whose time cannot be read takes the previous one's. */
export function parseTranscriptPanelCues(json: unknown): Cue[] {
  const older = findAll(json, "transcriptSegmentRenderer").map((seg) => {
    const snippet = obj(obj(seg).snippet);
    const text = Array.isArray(snippet.runs) ? snippet.runs.map((r) => String(obj(r).text ?? "")).join("") : String(snippet.simpleText ?? "");
    const ms = Number(obj(seg).startMs);
    return { t: Number.isFinite(ms) ? ms / 1000 : undefined, text: clean(text) };
  });
  const raw = older.length
    ? older
    : findAll(json, "transcriptSegmentViewModel").map((seg) => {
        const all = strings(seg).map(clean).filter(Boolean);
        const t = all.map(stampSeconds).find((x) => x !== undefined);
        const direct = obj(seg).simpleText;
        if (typeof direct === "string") return { t, text: clean(direct) };
        // Field renamed: the spoken line is the longest text that is neither a time stamp nor a setting name.
        const texts = all.filter((x) => !STAMP.test(x) && !/^[A-Z0-9_]+$/.test(x));
        return { t, text: texts.sort((a, b) => b.length - a.length)[0] ?? "" };
      });
  let last = 0;
  return raw.filter((c) => c.text).map((c) => ({ t: (last = c.t ?? last), text: c.text }));
}

/** Rows read from the transcript panel on screen as timed lines. A row whose time cannot be read takes the previous one's. */
export function panelRowsToCues(rows: PanelRow[]): Cue[] {
  let last = 0;
  return rows.map((c) => ({ t: (last = stampSeconds(c.t) ?? last), text: clean(c.text) })).filter((c) => c.text);
}

/** Too short to be a script: a music video's "[Music]", or a failed read. */
const usable = (text: string | undefined): text is string => !!text && text.split(/\s+/).length >= 20;

export async function readCaptionTrack(fetcher: PageFetcher, page: WatchPage): Promise<string | undefined> {
  return cuesToText(await readCaptionCues(fetcher, page));
}

/** Caption cues as one text, the way the transcript is kept. */
export function cuesToText(cues: Cue[] | undefined): string | undefined {
  const text = cues ? clean(cues.map((c) => c.text).join(" ")) : "";
  return text || undefined;
}

/** The public caption track as timed lines, when YouTube serves it to a plain request. */
export async function readCaptionCues(fetcher: PageFetcher, page: WatchPage): Promise<Cue[] | undefined> {
  const open = page.captionTracks.filter((t) => !t.needsToken && t.url);
  const track = open.find((t) => !t.auto) ?? open[0];
  if (!track?.url) return undefined;
  const res = await fetcher(`${track.url}&fmt=json3`);
  if (!res.ok) return undefined;
  const cues = parseJson3Cues(await res.text());
  return cues.length ? cues : undefined;
}

export { NO_BUTTON };
/** A reason that means YouTube refused the browser: never asked again. */
const REFUSAL = /consent|verification|sign in|HTTP 4\d\d/i;
/** Above this share of the wanted transcripts lost to failed reads, the snapshot is incomplete. */
export const PARTIAL_FAILED_SHARE = 0.5;

export interface BrowserReader {
  /** The transcript text and its timed lines, or undefined with a reason. */
  read(videoId: string): Promise<{ text?: string; cues?: Cue[]; reason?: string }>;
  close(): Promise<void>;
}

export interface BrowserOptions {
  /** Show the window instead of hiding it, to watch or to answer a check by hand. */
  show?: boolean;
  /** For tests: where the page of a video lives. */
  watchUrl?: (videoId: string) => string;
  /** For tests: how long to wait for the page's button and for its answer. */
  timeoutMs?: number;
}

/**
 * Start the Chrome installed on this machine with a fresh temporary profile.
 * Returns a reason instead when Chrome or the automation library is not there.
 */
export async function openBrowser(opts: BrowserOptions = {}): Promise<BrowserReader | { reason: string }> {
  let chromium: typeof import("playwright-core").chromium;
  try {
    ({ chromium } = await import("playwright-core"));
  } catch {
    return { reason: "the browser automation library could not be loaded" };
  }
  let browser: import("playwright-core").Browser;
  try {
    // launch() gives the browser a new temporary profile and removes it on close. channel "chrome" is the user's installed Chrome, never a download.
    browser = await chromium.launch({ channel: "chrome", headless: !opts.show });
  } catch {
    return { reason: "Google Chrome was not found on this machine" };
  }
  const context = await browser.newContext({ locale: "en-US", viewport: { width: 1280, height: 900 } });
  const watchUrl = opts.watchUrl ?? ((id: string) => `https://www.youtube.com/watch?v=${encodeURIComponent(id)}&hl=en`);
  return {
    async read(videoId) {
      const page = await context.newPage();
      try {
        // The page asks for the transcript itself once the button is pressed: get_panel on the current page, get_transcript on the older one.
        const wait = opts.timeoutMs ?? (opts.show ? 120_000 : 20_000);
        const answers: Promise<Cue[]>[] = [];
        page.on("response", (r) => {
          if (/\/youtubei\/v1\/(get_transcript|get_panel)/.test(r.url()) && r.ok()) answers.push(r.json().then(parseTranscriptPanelCues, () => []));
        });
        await page.goto(watchUrl(videoId), { waitUntil: "domcontentloaded", timeout: 30_000 });
        if (/consent\.|\/sorry\//.test(page.url()) && !opts.show) return { reason: "YouTube showed a consent or verification page; run again with --show-browser to answer it" };
        const pressed = await page.evaluate(pressShowTranscript, opts.timeoutMs ?? 12_000);
        if (!pressed) return { reason: NO_BUTTON };
        // The panel on screen is the proof that the transcript arrived; the answer behind it is the fuller copy when it can be read.
        await page.waitForSelector("ytd-transcript-segment-renderer, transcript-segment-view-model", { timeout: wait, state: "attached" }).catch(() => undefined);
        const joined = (cues: Cue[]) => clean(cues.map((c) => c.text).join(" "));
        const fromAnswers = (await Promise.all(answers)).sort((a, b) => joined(b).length - joined(a).length)[0] ?? [];
        const onScreen = panelRowsToCues(await page.evaluate(readPanel));
        const cues = joined(fromAnswers).length >= joined(onScreen).length ? fromAnswers : onScreen;
        const text = joined(cues);
        return text ? { text, cues } : { reason: "the transcript panel stayed empty" };
      } catch (err) {
        return { reason: err instanceof Error ? err.message.split("\n")[0]! : String(err) };
      } finally {
        await page.close().catch(() => undefined);
      }
    },
    close: () => browser.close().catch(() => undefined),
  };
}

/** The transcript and its times in this machine's cache. Times are kept beside the text so the text format never changes. */
function keep(id: string, text: string, cues?: Cue[]) {
  cachePut("transcripts", id, text);
  if (cues?.length) cachePut("transcript-times", id, JSON.stringify(cues.map((c) => [Math.round(c.t * 10) / 10, c.text])));
}

function cachedCues(id: string): Cue[] | undefined {
  try {
    const raw = cacheGet("transcript-times", id);
    const rows = raw ? (JSON.parse(raw) as [number, string][]) : undefined;
    return rows?.length ? rows.map(([t, text]) => ({ t, text })) : undefined;
  } catch {
    return undefined;
  }
}

/** n videos spread evenly over the list (newest first), so that old and new uploads are both compared. */
export function pickSpread<T>(items: T[], n: number): T[] {
  if (items.length <= n) return [...items];
  return Array.from({ length: n }, (_, i) => items[Math.round((i * (items.length - 1)) / (n - 1))]!);
}

/**
 * The videos to read a transcript for: spread over the channel's history, counting those that already have one.
 * When Shorts and long videos are checked apart, each needs its own transcripts, so half the sample goes to each format (#46).
 */
export function pickTranscriptSample(videos: Video[], sample: number, shorts?: ShortsConfig): Video[] {
  const has = (v: Video) => !!v.transcript?.trim();
  const spread = (pool: Video[], n: number) => pickSpread(pool.filter((v) => !has(v)), Math.max(0, n - pool.filter(has).length));
  const split = shorts ? splitFormats(videos, shorts) : null;
  if (!split) return spread(videos, sample);
  return [...spread(split.long, Math.ceil(sample / 2)), ...spread(split.shorts, Math.floor(sample / 2))];
}

export interface TranscriptOptions {
  sample: number;
  /** When set and the channel has enough Shorts and long videos, the sample is split evenly between them (#46). */
  shorts?: ShortsConfig;
  /** Read these videos, all of them, instead of a spread sample (--deep). */
  only?: string[];
  cache: boolean;
  /** A cached transcript without times is read again: a draft's own captions need their times (#92). */
  needCues?: boolean;
  /** Read the public caption track where YouTube still serves it. */
  direct: boolean;
  /** Fall back to the installed Chrome. */
  browser: boolean;
  /** Why the browser route is off, when the caller knows better than "turned off". */
  offReason?: string;
  show?: boolean;
  /** For tests, and for the browser extension's background-tab reader (#127). */
  openBrowser?: typeof openBrowser;
  onProgress?: (message: string) => void;
  /** Pages read at the same time. The extension reads one background tab at a time. */
  workers?: number;
  /** Ask once more for a read that came back empty. The extension never retries. */
  retryEmpty?: boolean;
  /** Stop all reads at the first consent or verification answer instead of after three misses in a row. */
  stopOnRefusal?: boolean;
  /** How the note names the browser route, and the progress line when it starts. */
  browserNote?: string;
  browserStart?: string;
  /** What to do about videos that could not be read, at the end of the note. */
  failedHint?: string;
  /** The progress line after each browser read. */
  progressLine?: (done: number, total: number) => string;
}

/**
 * Fill in transcripts for a sample of videos spread over the channel's history.
 * Videos that already carry a transcript (the user's files) are kept and count toward the sample.
 */
export async function attachFetchedTranscripts(snapshot: ChannelSnapshot, pages: PageFetcher, opts: TranscriptOptions): Promise<ChannelSnapshot> {
  const videos = snapshot.videos.map((v) => ({ ...v }));
  const have = videos.filter((v) => v.transcript?.trim());
  for (const v of have) v.transcriptSource ??= "file";
  const missing = videos.filter((v) => !v.transcript?.trim());
  const wanted = opts.only ? missing.filter((v) => opts.only!.includes(v.id)) : pickTranscriptSample(videos, opts.sample, opts.shorts);
  const counts = { file: have.length, cache: 0, captions: 0, browser: 0, none: 0, failed: 0 };
  const reasons = new Map<string, number>();
  const fail = (v: Video, reason: string) => {
    v.transcriptStatus = "could-not-fetch";
    counts.failed++;
    reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
  };
  const forBrowser: Video[] = [];
  let refused = false;
  // When the videos already read all keep their captions for browsers only, asking the rest one by one is wasted time.
  const known = videos.filter((v) => v.captions && v.captions !== "none");
  const direct = opts.direct && (known.length < 3 || known.some((v) => v.captions === "open"));
  for (const v of wanted) {
    const cached = opts.cache ? cacheGet("transcripts", v.id) : undefined;
    const cachedTimes = usable(cached) ? cachedCues(v.id) : undefined;
    if (usable(cached) && (cachedTimes || !opts.needCues)) {
      v.transcript = cached;
      const cues = cachedTimes;
      if (cues) v.transcriptCues = cues;
      v.transcriptSource = "cache";
      counts.cache++;
      continue;
    }
    if (direct && !refused && v.captions !== "locked" && v.captions !== "none") {
      try {
        const page = await fetchWatchPage(pages, v.id);
        // A page that could not be read says nothing about captions: leave it to the browser, never call it "no captions".
        if (page) v.captions = captionsOf(page);
        const cues = page && v.captions === "open" ? await readCaptionCues(pages, page) : undefined;
        const text = cues ? clean(cues.map((c) => c.text).join(" ")) : undefined;
        if (usable(text)) {
          v.transcript = text;
          v.transcriptCues = cues;
          v.transcriptSource = "captions";
          counts.captions++;
          if (opts.cache) keep(v.id, text, cues);
          continue;
        }
      } catch (err) {
        if (!(err instanceof Refused)) throw err;
        refused = true;
      }
    }
    if (v.captions === "none") {
      v.transcriptStatus = "no-captions";
      counts.none++;
    } else forBrowser.push(v);
  }
  if (forBrowser.length && !opts.browser) for (const v of forBrowser) fail(v, opts.offReason ?? "YouTube serves these captions only to a browser, and the browser route is turned off");
  else if (forBrowser.length) {
    opts.onProgress?.(opts.browserStart ?? "Opening Chrome (hidden, temporary profile) to read transcripts");
    const reader = await (opts.openBrowser ?? openBrowser)({ show: opts.show });
    if ("reason" in reader) for (const v of forBrowser) fail(v, reader.reason);
    else {
      try {
        let done = 0;
        let misses = 0;
        let next = 0;
        let refusedBy: string | undefined;
        const worker = async () => {
          while (next < forBrowser.length) {
            const v = forBrowser[next++]!;
            if (refusedBy) {
              fail(v, `reading stopped after YouTube refused (${refusedBy})`);
              continue;
            }
            // Three misses in a row with no success: stop asking, do not hammer.
            if (misses >= 3 && counts.browser === 0) {
              fail(v, "reading stopped after three failures in a row");
              continue;
            }
            let got = await reader.read(v.id);
            // One more try for a read that came back empty (a page still loading), never after a refusal.
            if (opts.retryEmpty !== false && !usable(got.text) && !REFUSAL.test(got.reason ?? "")) got = await reader.read(v.id);
            if (opts.stopOnRefusal && REFUSAL.test(got.reason ?? "")) refusedBy = got.reason;
            if (usable(got.text)) {
              v.transcript = got.text;
              if (got.cues?.length) v.transcriptCues = got.cues;
              v.transcriptSource = "browser";
              counts.browser++;
              misses = 0;
              if (opts.cache) keep(v.id, got.text, got.cues);
            } else if (got.reason === NO_BUTTON && v.captions !== "locked") {
              // A page that offers no transcript is a video without captions, not a failed read.
              v.transcriptStatus = "no-captions";
              counts.none++;
            } else {
              misses++;
              fail(v, got.reason ?? (got.text ? "the transcript is too short to be a script" : "no transcript came back"));
            }
            done++;
            opts.onProgress?.(opts.progressLine ? opts.progressLine(done, forBrowser.length) : `Read transcript ${done} of ${forBrowser.length}`);
          }
        };
        await Promise.all(Array.from({ length: Math.min(opts.show ? 1 : (opts.workers ?? 3), forBrowser.length) }, worker));
      } finally {
        await reader.close();
      }
    }
  }
  const parts = [
    counts.file && `${counts.file} from your files`,
    counts.cache && `${counts.cache} from this machine's cache`,
    counts.captions && `${counts.captions} from public caption tracks`,
    counts.browser && `${counts.browser} ${opts.browserNote ?? "read from the video page in a hidden Chrome window"}`,
    counts.none && `${counts.none} have no captions`,
    counts.failed && `${counts.failed} could not be read (${[...reasons].map(([r, n]) => `${n}: ${r}`).join("; ")})`,
  ].filter(Boolean);
  const notes = [...(snapshot.notes ?? [])];
  if (parts.length) notes.push(`Transcripts for ${have.length + wanted.length} videos spread over the channel's history: ${parts.join(", ")}.${counts.failed ? ` ${opts.failedHint ?? "Bring those as files with --transcripts, or run again with --show-browser."}` : ""}`);
  const lost = wanted.length && counts.failed / wanted.length > PARTIAL_FAILED_SHARE;
  const incomplete = lost ? [...(snapshot.incomplete ?? []), `transcripts: ${counts.failed} of ${wanted.length} could not be read (${[...reasons.keys()].join("; ")}).`] : snapshot.incomplete;
  return { ...snapshot, notes, ...(incomplete ? { incomplete } : {}), videos };
}
