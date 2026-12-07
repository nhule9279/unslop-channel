import { sampleVideos } from "../sample.ts";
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
  recentVideos: number;
  mostViewedVideos: number;
  /** Called after each video, for a progress line. */
  onProgress?: (done: number, total: number) => void;
}

async function readFrames(spec: string, images: ImageFetcher, maxSheets: number): Promise<Video["frames"] | undefined> {
  const level = pickLevel(parseStoryboardSpec(spec), maxSheets);
  if (!level) return undefined;
  const sheets = sheetsToRead(level, maxSheets);
  const parts = await Promise.all(
    sheets.map(async (n) => {
      try {
        const bytes = await images(level.urlFor(n));
        return bytes ? await hashSheet(bytes, level, framesInSheet(level, n)) : [];
      } catch {
        return [];
      }
    }),
  );
  const hashes = parts.flat();
  return hashes.length ? { intervalSeconds: level.intervalSeconds, hashes } : undefined;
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
  let withCaptions = 0;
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
      if (page.views !== undefined) v.views = page.views;
      if (page.captionTracks.length) withCaptions++;
      if (opts.frames && images && page.storyboardSpec && !v.frames) v.frames = await readFrames(page.storyboardSpec, images, opts.maxSheets);
      if (opts.comments && !v.comments) v.comments = await fetchComments(pages, page);
    } catch (err) {
      if (!(err instanceof Refused)) throw err;
      notes.push(`YouTube stopped answering after ${done} of ${sample.length} sampled videos (${err.message}) Nothing was retried. The checks ran on what had been read; run again later for the rest.`);
      break;
    }
    opts.onProgress?.(++done, sample.length);
  }
  if (withCaptions) notes.push(`${withCaptions} of ${done} sampled videos have captions on YouTube, but YouTube only serves caption text to a verified browser, so Unslop did not read them. Pass transcripts with --transcripts to measure script repetition.`);
  return { ...snapshot, notes, videos: snapshot.videos.map((v) => byId.get(v.id)!) };
}
