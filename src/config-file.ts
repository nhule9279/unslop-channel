import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";
import { DEFAULT_CONFIG, resolveConfig, type Config } from "./config.ts";

/** Reading a config file needs Node, so it lives outside the browser-safe core (#26). */
export const CONFIG_FILES = ["unslop.config.yaml", "unslop.config.yml", "unslop.config.json"];

/** Load a config file. With no explicit path, look in the given directories in order. */
export function loadConfig(explicitPath?: string, searchDirs: string[] = [process.cwd()]): { config: Config; path: string | null } {
  let path: string | null = explicitPath ?? null;
  if (path && !existsSync(path)) throw new Error(`Config file not found: ${path}`);
  if (!path) {
    outer: for (const dir of searchDirs) {
      for (const name of CONFIG_FILES) {
        const p = join(dir, name);
        if (existsSync(p)) {
          path = p;
          break outer;
        }
      }
    }
  }
  if (!path) return { config: DEFAULT_CONFIG, path: null };
  const raw = readFileSync(path, "utf8");
  const data: unknown = path.endsWith(".json") ? JSON.parse(raw) : parseYaml(raw);
  return { config: resolveConfig(data), path };
}

