/**
 * How a check is fetched from the panel. With a key, fetchChannel uses the
 * official YouTube Data API, the same option the CLI passes for YOUTUBE_API_KEY.
 * Without a key, that option is absent and public pages are read.
 */
import type { FetchOptions, ImageFetcher } from "../src/core.ts";
import type { Fetcher } from "../src/ingest/youtube.ts";
import { DEFAULT_SHORTS } from "../src/sample.ts";
import { normalizeApiKey } from "./api-key.ts";
import { pacedFetch } from "./paced-fetch.ts";

/**
 * Thumbnails and preview frames from YouTube's image host. fetchChannel reads no image at all when it is
 * given a page fetcher without an image fetcher, so the panel passes this one. It sends no header of its
 * own (Firefox would send a custom user-agent, Chrome drops it) and no cookies, and reads only YouTube's image hosts (i.ytimg.com and its numbered twins used for storyboards).
 */
export const panelImageFetcher: ImageFetcher = async (url) => {
  if (!/^https:\/\/i\d*\.ytimg\.com\//.test(url)) return null;
  const res = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) return null;
  return new Uint8Array(await res.arrayBuffer());
};

export function channelFetchOptions(apiKey: string | undefined, fetcher: Fetcher): FetchOptions {
  const key = apiKey ? normalizeApiKey(apiKey) : undefined;
  return {
    fetcher,
    imageFetcher: panelImageFetcher,
    history: true,
    frames: true,
    comments: true,
    about: true,
    recentVideos: 20,
    mostViewedVideos: 10,
    shorts: DEFAULT_SHORTS,
    cache: true,
    ...(key ? { apiKey: key } : {}),
  };
}

export function panelFetchOptions(apiKey: string | undefined): FetchOptions {
  return channelFetchOptions(apiKey, pacedFetch);
}
