import { sampledVideos, type ShortsConfig } from "../sample.ts";
import { cacheGet, cachePut } from "../platform.ts";
import type { ChannelSnapshot, Video } from "../types.ts";
import { Refused, type PageFetcher } from "./pages.ts";
import { framesInSheet, hashSheet, parseStoryboardSpec, pickLevel, sheetsToRead } from "./storyboard.ts";
import type { ImageFetcher } from "./thumbnails.ts";
import { captionsOf, fetchComments, fetchShortsPage, fetchWatchPage } from "./watch.ts";

export interface EnrichOptions {
  frames: boolean;
  comments: boolean;
  /** Storyboard sheets read per video, at most. */
  maxSheets: number;
  /** Keep frame hashes in this machine's cache and reuse them on the next run. */
  cache?: boolean;
  recentVideos: number;
  mostViewedVideos: number;
  /** Shorts and long videos are sampled apart when the channel has enough of both (#46). */
  shorts?: ShortsConfig;
  /** Called after each video, for a progress line. */
  onProgress?: (done: number, total: number) => void;
  /** The run's clock, in ms. Tests set it. */
  now?: number;
}

/** Bump when the kept comments change shape, so that older entries are read again. */
const COMMENTS_CACHE_VERSION = 1;
const DAY_MS = 86_400_000;
/** Comments are reused only for videos older than this, and only for this long (#61). */
const COMMENTS_MIN_VIDEO_AGE_DAYS = 14;
const COMMENTS_CACHE_DAYS = 3;

interface CachedComments {
  version: number;
  readAt: string;
  comments: string[];
}

function cachedComments(id: string, publishedAt: string | undefined, now: number): string[] | undefined {
  const published = publishedAt ? Date.parse(publishedAt) : NaN;
  if (!(now - published > COMMENTS_MIN_VIDEO_AGE_DAYS * DAY_MS)) return undefined;
  try {
    const raw = cacheGet("comments", id);
    if (!raw) return undefined;
    const c = JSON.parse(raw) as CachedComments;
    const age = now - Date.parse(c.readAt);
    if (c.version !== COMMENTS_CACHE_VERSION || !(age >= 0 && age < COMMENTS_CACHE_DAYS * DAY_MS)) return undefined;
    if (!Array.isArray(c.comments) || !c.comments.every((t) => typeof t === "string")) return undefined;
    return c.comments;
  } catch {
    return undefined;
  }
}

/** Bump when the frame hashes change, so that frames cached by an older version are read again. */
const FRAME_CACHE_VERSION = 1;

interface CachedFrames {
  version: number;
  maxSheets: number;
  intervalSeconds: number;
  hashes: string[];
}

/** Frames this machine read earlier with the same hash format and the same sheet limit. A broken or older entry gives undefined. */
function cachedFrames(id: string, maxSheets: number): Video["frames"] | undefined {
  const text = cacheGet("frames", id);
  if (!text) return undefined;
  try {
    const c = JSON.parse(text) as Partial<CachedFrames>;
    if (c.version !== FRAME_CACHE_VERSION || c.maxSheets !== maxSheets || typeof c.intervalSeconds !== "number") return undefined;
    if (!Array.isArray(c.hashes) || !c.hashes.length || !c.hashes.every((h) => typeof h === "string")) return undefined;
    return { intervalSeconds: c.intervalSeconds, hashes: c.hashes };
  } catch {
    return undefined;
  }
}

/** The frames of one video, and whether every sheet asked for was read in full (only a complete read is cached). */
async function readFrames(spec: string, images: ImageFetcher, maxSheets: number): Promise<{ frames?: Video["frames"]; complete: boolean }> {
  const level = pickLevel(parseStoryboardSpec(spec), maxSheets);
  if (!level) return { complete: false };
  const sheets = sheetsToRead(level, maxSheets);
  let complete = true;
  const parts = await Promise.all(
    sheets.map(async (n) => {
      const expected = framesInSheet(level, n);
      try {
        const bytes = await images(level.urlFor(n));
        const hashes = bytes ? await hashSheet(bytes, level, expected) : [];
        if (hashes.length !== expected) complete = false;
        return hashes;
      } catch {
        complete = false;
        return [];
      }
    }),
  );
  const hashes = parts.flat();
  return { frames: hashes.length ? { intervalSeconds: level.intervalSeconds, hashes } : undefined, complete };
}

/**
 * For the sampled videos only, read each public video page once and take from it what the
 * feed and the uploads list do not give: the exact date, the description, preview frames and
 * the first page of comments. Stops at the first refusal and says so in the snapshot notes.
 */
export async function enrichSample(snapshot: ChannelSnapshot, pages: PageFetcher, images: ImageFetcher | null, opts: EnrichOptions): Promise<ChannelSnapshot> {
  const sample = sampledVideos(snapshot.videos, opts);
  const byId = new Map(snapshot.videos.map((v) => [v.id, { ...v }]));
  const notes = [...(snapshot.notes ?? [])];
  const incomplete = [...(snapshot.incomplete ?? [])];
  let done = 0;
  let fromCache = 0;
  let commentsFromCache = 0;
  let unread = 0;
  const now = opts.now ?? Date.now();
  for (const picked of sample) {
    const v = byId.get(picked.id)!;
    try {
      let page;
      try {
        page = await fetchWatchPage(pages, v.id);
      } catch (err) {
        // fetch rejects with a TypeError when the request fails before YouTube answers, for
        // example a Short's watch page whose redirect to /shorts/ a browser blocks (#121).
        // The /shorts/ page is then asked for once. If that fails too, only that video is unread;
        // the result is marked partial below.
        if (!(err instanceof TypeError)) throw err;
        try {
          page = await fetchShortsPage(pages, v.id);
        } catch (again) {
          // A refusal here (a rate limit, a consent page) stops the reads like any other refusal.
          if (!(again instanceof TypeError)) throw again;
          unread++;
          opts.onProgress?.(++done, sample.length);
          continue;
        }
      }
      if (!page) {
        done++;
        continue;
      }
      v.publishedAt ??= page.publishedAt;
      v.description ??= page.description;
      v.durationSeconds ??= page.durationSeconds;
      v.category ??= page.category;
      // The page is read now; a listed title or view count may come from a cached upload history.
      if (page.title) v.title = page.title;
      if (page.views !== undefined) v.views = page.views;
      v.captions = captionsOf(page);
      if (opts.frames && images && page.storyboardSpec && !v.frames) {
        const cached = opts.cache ? cachedFrames(v.id, opts.maxSheets) : undefined;
        if (cached) {
          v.frames = cached;
          fromCache++;
        } else {
          const read = await readFrames(page.storyboardSpec, images, opts.maxSheets);
          v.frames = read.frames;
          if (opts.cache && read.complete && read.frames)
            cachePut("frames", v.id, JSON.stringify({ version: FRAME_CACHE_VERSION, maxSheets: opts.maxSheets, ...read.frames } satisfies CachedFrames));
        }
      }
      if (opts.comments && !v.comments) {
        // Turned-off comments come from the watch page, read every run, so they are never cached.
        const kept = page.commentsOff || !opts.cache ? undefined : cachedComments(v.id, v.publishedAt, now);
        if (page.commentsOff) v.commentsOff = true;
        else if (kept) {
          v.comments = kept;
          commentsFromCache++;
        } else {
          v.comments = await fetchComments(pages, page);
          if (opts.cache && v.comments) cachePut("comments", v.id, JSON.stringify({ version: COMMENTS_CACHE_VERSION, readAt: new Date(now).toISOString(), comments: v.comments } satisfies CachedComments));
        }
      }
    } catch (err) {
      if (!(err instanceof Refused)) throw err;
      notes.push(`YouTube stopped answering after ${done} of ${sample.length} sampled videos (${err.message})${/HTTP 429/.test(err.message) ? "" : " Nothing was retried."} The checks ran on what had been read; run again later for the rest.`);
      incomplete.push(`sampled videos: YouTube stopped answering after ${done} of ${sample.length} (${err.message}) Dates, frames and comments of the rest were not read.`);
      break;
    }
    opts.onProgress?.(++done, sample.length);
  }
  if (unread) {
    const what = `${unread} of ${sample.length} video pages could not be loaded (the request failed before YouTube answered).`;
    notes.push(`Sampled videos: ${what} Their dates, frames and comments were not read. Nothing was retried.`);
    incomplete.push(`sampled videos: ${what} Their dates, frames and comments were not read.`);
  }
  if (fromCache) notes.push(`Preview frames of ${fromCache} ${fromCache === 1 ? "video" : "videos"} came from this machine's cache; run with --no-cache to read them again.`);
  if (commentsFromCache) notes.push(`Comments of ${commentsFromCache} ${commentsFromCache === 1 ? "video" : "videos"} came from this machine's cache (read within the last ${COMMENTS_CACHE_DAYS} days); run with --no-cache to read them again.`);
  return { ...snapshot, notes, ...(incomplete.length ? { incomplete } : {}), videos: snapshot.videos.map((v) => byId.get(v.id)!) };
}
