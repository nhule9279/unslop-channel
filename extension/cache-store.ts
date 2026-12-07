/**
 * Cache store backed by chrome.storage.local.
 * Same keys and expiry rules as the Node cache (src/ingest/cache.ts).
 */
import type { CacheStore } from "../dist/core.js";

export class ChromeStorageCache implements CacheStore {
  private async readAll(): Promise<Record<string, string>> {
    try {
      const result = await chrome.storage.local.get(null);
      return result as Record<string, string>;
    } catch {
      return {};
    }
  }

  get(kind: string, id: string): string | undefined {
    // Chrome storage is async, but CacheStore is sync.
    // The extension pre-loads cache keys it needs, or accepts misses.
    // This sync get returns undefined for now; the async preload pattern
    // is not needed for the initial version (the core handles cache misses).
    return undefined;
  }

  put(kind: string, id: string, text: string): void {
    const key = `${kind}:${id}`;
    // Fire and forget: cache writes are non-blocking
    chrome.storage.local.set({ [key]: text }).catch(() => {
      // Ignore write errors; a cache miss is only a slower next run
    });
  }
}
