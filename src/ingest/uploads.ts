import { continuation, findAll, getPage, jsonAfter, pageConfig, tokensIn, type PageFetcher } from "./pages.ts";
import type { Video } from "../types.ts";

/**
 * A channel's whole upload history, read from its public "uploads" playlist: the list a viewer
 * sees under "Play all". It gives ids, titles, lengths and rounded view counts, newest first,
 * but no dates. Exact dates come from the feed (newest 15) and from each sampled video's page.
 */

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x && typeof x === "object" ? (x as Obj) : {});
const text = (x: unknown): string | undefined => (typeof x === "string" ? x : undefined);

/** "1.4 thousand views", "190 views", "2.3M" or "No views" as a number. Rounded by YouTube, so only good for ranking. */
export function parseViewCount(label: string): number | undefined {
  const m = label.replace(/,/g, "").match(/^\s*(no|[\d.]+)\s*(thousand|million|billion|[kmb])?\b/i);
  if (!m) return undefined;
  if (m[1]!.toLowerCase() === "no") return 0;
  const unit = (m[2] ?? "").toLowerCase()[0];
  return Math.round(Number(m[1]) * (unit === "k" || unit === "t" ? 1e3 : unit === "m" ? 1e6 : unit === "b" ? 1e9 : 1));
}

/** "13:18" or "1:02:03" as seconds. */
export function parseClock(clock: string): number | undefined {
  if (!/^\d+(:\d{2}){1,2}$/.test(clock.trim())) return undefined;
  return clock.trim().split(":").reduce((s, p) => s * 60 + Number(p), 0);
}

export function parseUploads(json: unknown): Video[] {
  const out: Video[] = [];
  for (const raw of findAll(json, "lockupViewModel")) {
    const item = obj(raw);
    const id = text(item.contentId);
    const title = text(obj(obj(obj(item.metadata).lockupMetadataViewModel).title).content);
    if (!id || !/^[\w-]{11}$/.test(id) || title === undefined || (item.contentType !== undefined && item.contentType !== "LOCKUP_CONTENT_TYPE_VIDEO")) continue;
    const video: Video = { id, title };
    const viewsLabel = findAll(item.metadata, "accessibilityLabel").map(text).find((l) => l !== undefined && /\bviews?$/i.test(l));
    const views = viewsLabel ? parseViewCount(viewsLabel) : undefined;
    if (views !== undefined) video.views = views;
    const clock = findAll(item.contentImage, "thumbnailBadgeViewModel").map((b) => text(obj(b).text)).map((t) => (t ? parseClock(t) : undefined)).find((s) => s !== undefined);
    if (clock !== undefined) video.durationSeconds = clock;
    out.push(video);
  }
  return out;
}

/** Read the uploads playlist, following "load more" until it ends or max videos are listed. */
export async function fetchUploads(fetcher: PageFetcher, channelId: string, max: number): Promise<Video[]> {
  const html = await getPage(fetcher, `https://www.youtube.com/playlist?list=UU${channelId.slice(2)}`);
  let data = jsonAfter(html, "var ytInitialData = ");
  const cfg = pageConfig(html);
  const seen = new Set<string>();
  const videos: Video[] = [];
  // A channel has at most a few thousand uploads; the page count is capped so a loop cannot run away.
  for (let page = 0; page < 60 && data; page++) {
    const fresh = parseUploads(data).filter((v) => !seen.has(v.id));
    for (const v of fresh) {
      seen.add(v.id);
      videos.push(v);
    }
    const token = tokensIn(data).pop();
    if (!token || !cfg || !fresh.length || videos.length >= max) break;
    data = await continuation(fetcher, cfg, "browse", token);
  }
  return videos.slice(0, max);
}
