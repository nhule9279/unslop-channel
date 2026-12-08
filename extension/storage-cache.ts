/**
 * Cache backend over the extension's local storage.
 * The core's CacheStore is synchronous. The panel loads storage into this map
 * before a check, and each put is written back. Keys and expiry stay in the core:
 * this store only keeps the text the core already stores on disk in the CLI.
 */
import type { CacheStore } from "../src/platform.ts";
import type { ExtensionApi } from "./browser.ts";

export const CACHE_PREFIX = "cache:";

export function cacheStorageKey(kind: string, id: string): string {
  return `${CACHE_PREFIX}${kind}:${id}`;
}

export function memoryCache(store: Map<string, string>, persist: (kind: string, id: string, text: string) => void): CacheStore {
  return {
    get(kind, id) {
      return store.get(cacheStorageKey(kind, id));
    },
    put(kind, id, text) {
      store.set(cacheStorageKey(kind, id), text);
      persist(kind, id, text);
    },
  };
}

/** Copy cache entries out of a storage dump. The API key and the saved report are not cache entries. */
export function fillCacheMap(store: Map<string, string>, all: Record<string, unknown>): void {
  store.clear();
  for (const [key, value] of Object.entries(all)) {
    if (key.startsWith(CACHE_PREFIX) && typeof value === "string") store.set(key, value);
  }
}

/** Empty the extension's local storage and the in-memory copy of the cache. */
export async function clearExtensionData(api: ExtensionApi, store: Map<string, string>): Promise<void> {
  await api.storage.local.clear();
  store.clear();
}
