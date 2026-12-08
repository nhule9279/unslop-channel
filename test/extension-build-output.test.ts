/**
 * Build output test: the unpacked extension must ship the panel, the
 * background worker and the WebP wasm the panel compiles.
 */
import { test } from "node:test";
import assert from "node:assert";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { requireArtifact } from "./chromium-ci.ts";

const dist = join(process.cwd(), "dist-extension", "chromium");

function file(name: string): string {
  return join(dist, name);
}

test("build output: panel.js, background.js and wasm are shipped", (t) => {
  if (!requireArtifact(t, existsSync(file("manifest.json")), "dist-extension/chromium")) return;
  for (const name of ["panel.js", "panel.html", "background.js", "icon-48.png", "icon-128.png"]) {
    assert.ok(existsSync(file(name)), `${name} must exist in the extension build`);
  }
  const wasm = file("webp_dec.wasm");
  assert.ok(existsSync(wasm), "webp_dec.wasm must be copied into the extension build");
  assert.ok(statSync(wasm).size > 1000, "webp_dec.wasm must be the decoder binary, not an empty placeholder");
  const manifest = JSON.parse(readFileSync(file("manifest.json"), "utf-8"));
  assert.ok(
    String(manifest.content_security_policy?.extension_pages ?? "").includes("'wasm-unsafe-eval'"),
    "built manifest must allow wasm-unsafe-eval"
  );
});
