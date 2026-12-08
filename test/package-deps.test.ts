/**
 * Every package the shipped code imports must be installed with it. playwright-core was a dev
 * dependency in 0.6.1, so an npm install could never read transcripts through Chrome.
 */
import { test } from "node:test";
import assert from "node:assert";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { builtinModules } from "node:module";

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith(".ts") ? [p] : [];
  });
}

test("every package imported under src/ is a runtime dependency", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  const runtime = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.optionalDependencies ?? {})]);
  const missing = new Set<string>();
  for (const f of files("src")) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/^\s*(?:import|export)\b[^;]*?\bfrom\s+["']([^"'.][^"']*)["']|\bimport\(\s*["']([^"'.][^"']*)["']/gm)) {
      const spec = m[1] ?? m[2];
      if (spec.startsWith("node:") || builtinModules.includes(spec)) continue;
      const name = spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0];
      if (!runtime.has(name)) missing.add(`${name} (${f})`);
    }
  }
  assert.deepStrictEqual([...missing], []);
});
