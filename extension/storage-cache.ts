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

/**
 * Writes cache entries to local storage and remembers the ones still in flight,
 * so Clear data can wait for them: a write that lands after the clear would
 * bring a cache entry back.
 */
export function cacheWriter(api: () => ExtensionApi): {
  persist: (kind: string, id: string, text: string) => void;
  settled: () => Promise<void>;
} {
  const pending = new Set<Promise<void>>();
  return {
    persist(kind, id, text) {
      const write: Promise<void> = api()
        .storage.local.set({ [cacheStorageKey(kind, id)]: text })
        .catch(() => {
          // A cache that cannot be written only makes the next run slower.
        })
        .finally(() => pending.delete(write));
      pending.add(write);
    },
    async settled() {
      // A write can start while we wait (a check still running), so wait until none is left.
      while (pending.size > 0) await Promise.all([...pending]);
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

/**
 * Empty the extension's local storage and the in-memory copy of the cache.
 * Cache writes still in flight finish first, so none can land after the clear.
 */
export async function clearExtensionData(
  api: ExtensionApi,
  store: Map<string, string>,
  writesSettled: () => Promise<void> = async () => {},
): Promise<void> {
  await writesSettled();
  await api.storage.local.clear();
  store.clear();
}
