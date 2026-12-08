/** Optional YouTube Data API key. It lives in the extension's local storage and nowhere else. */

export const API_KEY_STORAGE_KEY = "youtubeApiKey";

export function normalizeApiKey(raw: string): string | undefined {
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function readApiKey(all: Record<string, unknown>): string | undefined {
  const value = all[API_KEY_STORAGE_KEY];
  return typeof value === "string" ? normalizeApiKey(value) : undefined;
}
