/**
 * Manifest permissions test: verifies the extension asks for exactly
 * the permissions specified in the spec (no more, no less).
 */
import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";

test("manifest has exactly the required permissions", () => {
  const manifest = JSON.parse(readFileSync("extension/manifest.json", "utf-8"));

  const expectedPermissions = ["storage", "sidePanel"];
  const expectedHostPermissions = [
    "https://www.youtube.com/*",
    "https://youtu.be/*",
    "https://i.ytimg.com/*",
    "https://www.googleapis.com/*",
  ];

  assert.deepStrictEqual(
    manifest.permissions.sort(),
    expectedPermissions.sort(),
    "manifest.permissions must match the spec exactly"
  );

  assert.deepStrictEqual(
    manifest.host_permissions.sort(),
    expectedHostPermissions.sort(),
    "manifest.host_permissions must match the spec exactly"
  );

  // Verify no tabs, history, cookies, or other sensitive permissions
  const forbidden = ["tabs", "history", "cookies", "webRequest", "webNavigation", "privacy", "declarativeNetRequest", "declarativeNetRequestWithHostAccess", "scripting"];
  for (const perm of forbidden) {
    assert.ok(
      !manifest.permissions.includes(perm),
      `manifest must not request forbidden permission: ${perm}`
    );
  }
});

test("manifest is Manifest V3", () => {
  const manifest = JSON.parse(readFileSync("extension/manifest.json", "utf-8"));
  assert.strictEqual(manifest.manifest_version, 3, "must be Manifest V3");
});

test("manifest has side_panel configured", () => {
  const manifest = JSON.parse(readFileSync("extension/manifest.json", "utf-8"));
  assert.ok(manifest.side_panel, "must have side_panel key");
  assert.strictEqual(manifest.side_panel.default_path, "panel.html", "side_panel must point to panel.html");
});

test("manifest has background service worker", () => {
  const manifest = JSON.parse(readFileSync("extension/manifest.json", "utf-8"));
  assert.ok(manifest.background, "must have background key");
  assert.strictEqual(manifest.background.service_worker, "background.js", "background must point to background.js");
  assert.strictEqual(manifest.background.type, "module", "background must be type module");
});

test("manifest CSP allows WebAssembly on extension pages", () => {
  const manifest = JSON.parse(readFileSync("extension/manifest.json", "utf-8"));
  const csp = manifest.content_security_policy?.extension_pages ?? "";
  assert.ok(
    csp.includes("'wasm-unsafe-eval'"),
    "extension_pages CSP must include wasm-unsafe-eval so WebAssembly.compile is allowed"
  );
  assert.match(csp, /script-src 'self'/);
});

test("panel.html loads the bundle as a module", () => {
  const html = readFileSync("extension/panel.html", "utf-8");
  assert.match(html, /<script type="module" src="panel\.js"><\/script>/);
});

test("manifest has an options page", () => {
  const manifest = JSON.parse(readFileSync("extension/manifest.json", "utf-8"));
  assert.strictEqual(manifest.options_ui.page, "options.html");
  assert.strictEqual(manifest.options_ui.open_in_tab, true);
});

test("manifest version matches package.json", () => {
  const manifest = JSON.parse(readFileSync("extension/manifest.json", "utf-8"));
  const pkg = JSON.parse(readFileSync("package.json", "utf-8"));
  assert.strictEqual(manifest.version, pkg.version, "manifest version must match package.json version");
});

test("spec 5: the youtube.com relay is the only content script, on www.youtube.com only", () => {
  const manifest = JSON.parse(readFileSync("extension/manifest.json", "utf-8"));
  assert.deepStrictEqual(manifest.content_scripts, [{ matches: ["https://www.youtube.com/*"], js: ["page-relay.js"], run_at: "document_idle" }]);
});
