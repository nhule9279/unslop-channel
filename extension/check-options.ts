/**
 * How a check is fetched from the panel. With a key, fetchChannel uses the
 * official YouTube Data API, the same option the CLI passes for YOUTUBE_API_KEY.
 * Without a key, that option is absent and public pages are read.
 */
import type { FetchOptions } from "../src/core.ts";
import type { Fetcher } from "../src/ingest/youtube.ts";
import { normalizeApiKey } from "./api-key.ts";
import { pacedFetch } from "./paced-fetch.ts";

export function channelFetchOptions(apiKey: string | undefined, fetcher: Fetcher): FetchOptions {
  const key = apiKey ? normalizeApiKey(apiKey) : undefined;
  return {
    fetcher,
    history: true,
    frames: true,
    comments: true,
    recentVideos: 20,
    mostViewedVideos: 10,
    cache: true,
    ...(key ? { apiKey: key } : {}),
  };
}

export function panelFetchOptions(apiKey: string | undefined): FetchOptions {
  return channelFetchOptions(apiKey, pacedFetch);
}
