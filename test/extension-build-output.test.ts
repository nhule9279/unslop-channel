/**
 * Build output test: the unpacked extension must ship the panel, the
 * background worker and the WebP wasm the panel compiles.
 */
import { test } from "node:test";
import assert from "node:assert";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { requireArtifact } from "./chromium-ci.ts";

const dist = join(process.cwd(), "dist-extension", "chromium");

function file(name: string): string {
  return join(dist, name);
}

test("build output: panel.js, background.js and wasm are shipped", (t) => {
  if (!requireArtifact(t, existsSync(file("manifest.json")), "dist-extension/chromium")) return;
  for (const name of ["panel.js", "panel.html", "background.js", "page-relay.js", "icon-48.png", "icon-128.png"]) {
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
  assert.strictEqual(manifest.side_panel.default_path, "panel.html");
  assert.ok(existsSync(file("options.html")));
  assert.ok(existsSync(file("options.js")));
  assert.deepStrictEqual(pngSize(readFileSync(file("icon-48.png"))), { width: 48, height: 48 });
  assert.deepStrictEqual(pngSize(readFileSync(file("icon-128.png"))), { width: 128, height: 128 });
});

test("build output: every icon the manifest names is the drawn icon at its size, not a solid fill", (t) => {
  if (!requireArtifact(t, existsSync(file("manifest.json")), "dist-extension/chromium")) return;
  const manifest = JSON.parse(readFileSync(file("manifest.json"), "utf-8"));
  const named = { ...manifest.icons, ...manifest.action?.default_icon };
  for (const size of ["16", "32", "48", "128"]) {
    assert.ok(named[size], `manifest names a ${size}px icon`);
  }
  for (const [size, name] of Object.entries(named)) {
    const built = readFileSync(file(String(name)));
    assert.deepStrictEqual(pngSize(built), { width: Number(size), height: Number(size) });
    assert.ok(built.equals(readFileSync(join(process.cwd(), "extension", "icons", String(name)))), `${name} is copied from extension/icons/`);
  }
});

function pngSize(buf) {
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

test("firefox build: sidebar manifest, same panel, and both release zips", (t) => {
  const firefoxDir = join(process.cwd(), "dist-extension", "firefox");
  if (!requireArtifact(t, existsSync(join(firefoxDir, "manifest.json")), "dist-extension/firefox")) return;
  for (const name of ["panel.js", "panel.html", "background.js", "options.html", "options.js", "icon-48.png", "icon-128.png", "webp_dec.wasm"]) {
    assert.ok(existsSync(join(firefoxDir, name)), `${name} must exist in the Firefox build`);
  }
  assert.strictEqual(readFileSync(join(firefoxDir, "panel.js"), "utf-8"), readFileSync(file("panel.js"), "utf-8"), "Firefox and Chromium ship the same panel bundle");
  const manifest = JSON.parse(readFileSync(join(firefoxDir, "manifest.json"), "utf-8"));
  assert.strictEqual(manifest.sidebar_action.default_panel, "panel.html");
  assert.equal(manifest.side_panel, undefined);
  assert.deepStrictEqual(manifest.background, { scripts: ["background.js"], type: "module" });
  assert.deepStrictEqual(manifest.browser_specific_settings.gecko.data_collection_permissions.required, ["none"]);
  assert.ok(!manifest.permissions.includes("sidePanel"));
  assert.deepStrictEqual(manifest.permissions, ["storage"]);
  for (const zipName of ["unslop-channel-chromium.zip", "unslop-channel-firefox.zip"]) {
    const zipPath = join(process.cwd(), "dist-extension", zipName);
    assert.ok(existsSync(zipPath), `${zipName} must be written for the GitHub release`);
    const listing = execFileSync("python3", ["-c", "import zipfile,sys; print('\\n'.join(zipfile.ZipFile(sys.argv[1]).namelist()))", zipPath], { encoding: "utf-8" });
    for (const entry of ["manifest.json", "panel.html", "panel.js", "background.js", "options.html", "options.js", "webp_dec.wasm"]) {
      assert.ok(listing.split("\n").includes(entry), `${zipName} must contain ${entry} at the zip root`);
    }
    assert.ok(!listing.includes("chromium/"), `${zipName} must not nest the extension in a folder`);
    assert.ok(!listing.includes("firefox/"), `${zipName} must not nest the extension in a folder`);
    const kind = execFileSync("python3", ["-c", "import json,zipfile,sys; m=json.loads(zipfile.ZipFile(sys.argv[1]).read('manifest.json')); print('sidebar' if 'sidebar_action' in m else 'side'); print('sidePanel' if 'sidePanel' in m.get('permissions', []) else 'storage-only')", zipPath], { encoding: "utf-8" }).trim().split("\n");
    if (zipName.includes("firefox")) {
      assert.deepStrictEqual(kind, ["sidebar", "storage-only"]);
    } else {
      assert.deepStrictEqual(kind, ["side", "sidePanel"]);
    }
  }
});

test("build output (#127): the panel never loads the CLI's browser library; the content script answers transcripts", (t) => {
  if (!requireArtifact(t, existsSync(file("manifest.json")), "dist-extension/chromium")) return;
  const panel = readFileSync(file("panel.js"), "utf-8");
  assert.ok(!/import\(\s*["']playwright-core["']\s*\)/.test(panel), "playwright-core must be replaced by the stub, not left as an import");
  assert.ok(!panel.includes("node_modules/playwright-core"), "playwright-core must not be bundled");
  assert.ok(readFileSync(file("page-relay.js"), "utf-8").includes("unslop-transcript"));
});
