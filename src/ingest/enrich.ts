import { sampleVideos } from "../sample.ts";
import { cacheGet, cachePut } from "./cache.ts";
import type { ChannelSnapshot, Video } from "../types.ts";
import { Refused, type PageFetcher } from "./pages.ts";
import { framesInSheet, hashSheet, parseStoryboardSpec, pickLevel, sheetsToRead } from "./storyboard.ts";
import type { ImageFetcher } from "./thumbnails.ts";
import { fetchComments, fetchWatchPage } from "./watch.ts";

export interface EnrichOptions {
  frames: boolean;
  comments: boolean;
  /** Storyboard sheets read per video, at most. */
  maxSheets: number;
  /** Keep frame hashes in this machine's cache and reuse them on the next run. */
  cache?: boolean;
  recentVideos: number;
  mostViewedVideos: number;
  /** Called after each video, for a progress line. */
  onProgress?: (done: number, total: number) => void;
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
  const { newest, mostViewed } = sampleVideos(snapshot.videos, opts);
  const sample = [...newest, ...mostViewed];
  const byId = new Map(snapshot.videos.map((v) => [v.id, { ...v }]));
  const notes = [...(snapshot.notes ?? [])];
  let done = 0;
  let fromCache = 0;
  for (const picked of sample) {
    const v = byId.get(picked.id)!;
    try {
      const page = await fetchWatchPage(pages, v.id);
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
      v.captions = !page.captionTracks.length ? "none" : page.captionTracks.every((t) => t.needsToken) ? "locked" : "open";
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
        if (page.commentsOff) v.commentsOff = true;
        else v.comments = await fetchComments(pages, page);
      }
    } catch (err) {
      if (!(err instanceof Refused)) throw err;
      notes.push(`YouTube stopped answering after ${done} of ${sample.length} sampled videos (${err.message}) Nothing was retried. The checks ran on what had been read; run again later for the rest.`);
      break;
    }
    opts.onProgress?.(++done, sample.length);
  }
  if (fromCache) notes.push(`Preview frames of ${fromCache} ${fromCache === 1 ? "video" : "videos"} came from this machine's cache; run with --no-cache to read them again.`);
  return { ...snapshot, notes, videos: snapshot.videos.map((v) => byId.get(v.id)!) };
}
