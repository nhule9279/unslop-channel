/**
 * What the core needs from the place it runs in, given to it instead of reached for (#26):
 * a cache store, and the compiled WebP decoder. Node sets both up in src/platform-node.ts;
 * a browser extension passes its own. Without them the core still runs: nothing is cached,
 * and WebP pictures are not read (JPEG still is).
 */
export interface CacheStore {
  get(kind: string, id: string): string | undefined;
  put(kind: string, id: string, text: string): void;
}

export interface Platform {
  cache?: CacheStore;
  loadWebpWasm?: () => Promise<WebAssembly.Module>;
}

const current: Platform = {};

export function configurePlatform(p: Platform): void {
  Object.assign(current, p);
}

export function platform(): Readonly<Platform> {
  return current;
}

export function cacheGet(kind: string, id: string): string | undefined {
  try {
    return current.cache?.get(kind, id);
  } catch {
    return undefined;
  }
}

export function cachePut(kind: string, id: string, text: string): void {
  try {
    current.cache?.put(kind, id, text);
  } catch {
    // A cache that cannot be written is only a slower next run.
  }
}
