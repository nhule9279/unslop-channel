import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { CacheStore } from "../platform.ts";

/**
 * The machine cache for Node: a folder, so that a second run only reads what is new.
 * It lives in UNSLOP_CACHE_DIR, or the user's cache folder. Nothing in it leaves the machine.
 * The folder is looked up on every call, so UNSLOP_CACHE_DIR can change between runs.
 */
export function cacheDir(): string {
  return process.env.UNSLOP_CACHE_DIR ?? join(process.env.XDG_CACHE_HOME ?? join(homedir(), ".cache"), "unslop-channel");
}

const file = (kind: string, id: string) => join(cacheDir(), kind, `${id.replace(/[^\w-]/g, "_")}.txt`);

export function folderCache(): CacheStore {
  return {
    get(kind, id) {
      const p = file(kind, id);
      return existsSync(p) ? readFileSync(p, "utf8") : undefined;
    },
    put(kind, id, text) {
      mkdirSync(join(cacheDir(), kind), { recursive: true });
      writeFileSync(file(kind, id), text);
    },
  };
}
