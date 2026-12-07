// The browser-safe core (#26): nothing reachable from src/core.ts may need Node or a Node-only package.
import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { auditChannel as auditFromCore, render as renderFromCore } from "../src/core.ts";
import { auditChannel, loadSnapshot, render } from "../src/index.ts";

const NODE_ONLY = [/^node:/, /^playwright-core/, /^yaml$/, /^@modelcontextprotocol\//];

function reachable(entry: string): { files: string[]; bad: string[] } {
  const seen = new Set<string>();
  const bad: string[] = [];
  const walk = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const src = readFileSync(file, "utf8");
    // Static imports and re-exports, and dynamic import("...") calls.
    for (const m of src.matchAll(/(?:^|\n)\s*(?:import|export)[^"'`;]*?from\s*["']([^"']+)["']|(?:^|\n)\s*import\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g)) {
      const spec = m[1] ?? m[2] ?? m[3]!;
      if (spec.startsWith(".")) {
        const next = resolve(dirname(file), spec);
        assert.ok(existsSync(next), `${file} imports missing ${spec}`);
        walk(next);
      } else if (NODE_ONLY.some((r) => r.test(spec))) bad.push(`${file.replace(process.cwd() + "/", "")} -> ${spec}`);
    }
  };
  walk(resolve(entry));
  return { files: [...seen], bad };
}

test("core: nothing reachable from src/core.ts imports Node or a Node-only package", () => {
  const { files, bad } = reachable(join("src", "core.ts"));
  assert.ok(files.length > 20, `walked only ${files.length} files`);
  assert.deepEqual(bad, []);
});

test("core: the core and the package root give the same report for the same snapshot", () => {
  for (const name of ["original-channel.json", "templated-channel.json"]) {
    const path = join("examples", "channels", name);
    if (!existsSync(path)) continue;
    const snap = loadSnapshot(path);
    const a = auditFromCore(snap);
    const b = auditChannel(snap);
    assert.deepEqual(a, b);
    assert.equal(renderFromCore(a, "md"), render(b, "md"));
  }
});
