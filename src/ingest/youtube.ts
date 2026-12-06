import type { ChannelSnapshot, Video } from "../types.ts";

/**
 * Two ways to read a public channel:
 *  - no key: the channel's public Atom feed (newest ~15 videos)
 *  - YOUTUBE_API_KEY set: the official YouTube Data API v3 (whole channel)
 * Nothing is sent anywhere else. The key is read from the environment only.
 */

export type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

const CHANNEL_ID = /UC[\w-]{22}/;

export interface ChannelRef {
  id?: string;
  handle?: string;
}

export function parseChannelRef(input: string): ChannelRef {
  const s = input.trim();
  const inPath = s.match(/\/channel\/(UC[\w-]{22})/);
  if (inPath) return { id: inPath[1] };
  if (/^UC[\w-]{22}$/.test(s)) return { id: s };
  const handle = s.match(/(?:youtube\.com\/|^)@([\w.-]+)/i);
  if (handle) return { handle: handle[1] };
  throw new Error(`Cannot read "${input}" as a channel. Use a channel ID (UC...), a channel URL, or an @handle.`);
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
export function decodeXml(s: string): string {
  return s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) => {
    if (e[0] === "#") return String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENTITIES[e] ?? m;
  });
}

function tag(xml: string, name: string): string | undefined {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return m ? decodeXml(m[1]!.trim()) : undefined;
}

export function parseFeed(xml: string): ChannelSnapshot {
  const head = xml.split("<entry>")[0] ?? "";
  const id = tag(head, "yt:channelId") ?? head.match(CHANNEL_ID)?.[0];
  if (!id) throw new Error("This does not look like a YouTube channel feed.");
  const channelId = id.startsWith("UC") ? id : `UC${id}`;
  const videos: Video[] = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => {
    const e = m[1]!;
    const views = e.match(/<media:statistics[^>]*views="(\d+)"/);
    return {
      id: tag(e, "yt:videoId") ?? "",
      title: tag(e, "title") ?? "",
      publishedAt: tag(e, "published"),
      description: tag(e, "media:description") ?? "",
      views: views ? Number(views[1]) : undefined,
    };
  });
  return {
    channel: { id: channelId, title: tag(head, "title") ?? channelId, url: `https://www.youtube.com/channel/${channelId}` },
    source: "rss",
    videos,
  };
}

async function get(fetcher: Fetcher, url: string, what: string): Promise<string> {
  const res = await fetcher(url);
  if (!res.ok) throw new Error(`${what} failed with HTTP ${res.status}.`);
  return res.text();
}

/** Resolve an @handle without a key by reading the channel page's canonical link. */
export async function resolveHandleFromPage(handle: string, fetcher: Fetcher): Promise<string> {
  const html = await get(fetcher, `https://www.youtube.com/@${encodeURIComponent(handle)}`, `Looking up @${handle}`);
  const m = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/) ?? html.match(/"(?:channelId|externalId)":"(UC[\w-]{22})"/);
  if (!m) throw new Error(`Could not find the channel ID for @${handle}. Pass the channel ID (UC...) instead, or set YOUTUBE_API_KEY.`);
  return m[1]!;
}

export async function fetchFromFeed(ref: ChannelRef, fetcher: Fetcher): Promise<ChannelSnapshot> {
  const id = ref.id ?? (await resolveHandleFromPage(ref.handle!, fetcher));
  const xml = await get(fetcher, `https://www.youtube.com/feeds/videos.xml?channel_id=${id}`, "Reading the public channel feed");
  return parseFeed(xml);
}

export function parseIsoDuration(d: string): number | undefined {
  const m = d.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return undefined;
  return Number(m[1] ?? 0) * 86400 + Number(m[2] ?? 0) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0);
}

interface ApiList<T> {
  items?: T[];
  nextPageToken?: string;
  error?: { message?: string };
}

export async function fetchFromApi(ref: ChannelRef, key: string, maxVideos: number, fetcher: Fetcher): Promise<ChannelSnapshot> {
  const api = async <T>(path: string, params: Record<string, string>): Promise<ApiList<T>> => {
    const q = new URLSearchParams({ ...params, key });
    const res = await fetcher(`https://www.googleapis.com/youtube/v3/${path}?${q}`);
    const body = JSON.parse(await res.text()) as ApiList<T>;
    if (!res.ok) throw new Error(`YouTube Data API ${path} failed (HTTP ${res.status}): ${body.error?.message ?? "unknown error"}`);
    return body;
  };
  type Ch = { id: string; snippet: { title: string; description?: string }; contentDetails: { relatedPlaylists: { uploads: string } } };
  const ch = (await api<Ch>("channels", { part: "snippet,contentDetails", ...(ref.id ? { id: ref.id } : { forHandle: `@${ref.handle}` }) })).items?.[0];
  if (!ch) throw new Error("Channel not found.");

  const ids: string[] = [];
  let pageToken: string | undefined;
  do {
    const page = await api<{ contentDetails: { videoId: string } }>("playlistItems", {
      part: "contentDetails",
      playlistId: ch.contentDetails.relatedPlaylists.uploads,
      maxResults: "50",
      ...(pageToken ? { pageToken } : {}),
    });
    for (const it of page.items ?? []) ids.push(it.contentDetails.videoId);
    pageToken = page.nextPageToken;
  } while (pageToken && ids.length < maxVideos);

  type V = { id: string; snippet: { title: string; description?: string; publishedAt?: string }; contentDetails?: { duration?: string }; statistics?: { viewCount?: string } };
  const videos: Video[] = [];
  const wanted = ids.slice(0, maxVideos);
  for (let i = 0; i < wanted.length; i += 50) {
    const page = await api<V>("videos", { part: "snippet,contentDetails,statistics", id: wanted.slice(i, i + 50).join(","), maxResults: "50" });
    for (const v of page.items ?? [])
      videos.push({
        id: v.id,
        title: v.snippet.title,
        description: v.snippet.description ?? "",
        publishedAt: v.snippet.publishedAt,
        durationSeconds: v.contentDetails?.duration ? parseIsoDuration(v.contentDetails.duration) : undefined,
        views: v.statistics?.viewCount ? Number(v.statistics.viewCount) : undefined,
      });
  }
  return {
    channel: { id: ch.id, title: ch.snippet.title, url: `https://www.youtube.com/channel/${ch.id}`, about: ch.snippet.description ?? "" },
    source: "youtube-data-api",
    videos,
  };
}

export async function fetchChannel(input: string, opts: { apiKey?: string; maxVideos?: number; fetcher?: Fetcher } = {}): Promise<ChannelSnapshot> {
  const ref = parseChannelRef(input);
  const fetcher: Fetcher = opts.fetcher ?? ((url) => fetch(url, { headers: { "user-agent": "unslop-channel" } }));
  const snapshot = opts.apiKey ? await fetchFromApi(ref, opts.apiKey, opts.maxVideos ?? 50, fetcher) : await fetchFromFeed(ref, fetcher);
  return { ...snapshot, fetchedAt: new Date().toISOString() };
}
