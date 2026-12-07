/**
 * Manifest permissions test: verifies the extension asks for exactly
 * the permissions specified in the spec (no more, no less).
 */
import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";

test("manifest has exactly the required permissions", () => {
  const manifest = JSON.parse(readFileSync("dist-extension/chromium/manifest.json", "utf-8"));

  const expectedPermissions = ["storage", "sidePanel"];
  const expectedHostPermissions = [
    "https://www.youtube.com/*",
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
  const forbidden = ["tabs", "history", "cookies", "webRequest", "webNavigation", "privacy"];
  for (const perm of forbidden) {
    assert.ok(
      !manifest.permissions.includes(perm),
      `manifest must not request forbidden permission: ${perm}`
    );
  }
});

test("manifest is Manifest V3", () => {
  const manifest = JSON.parse(readFileSync("dist-extension/chromium/manifest.json", "utf-8"));
  assert.strictEqual(manifest.manifest_version, 3, "must be Manifest V3");
});

test("manifest has side_panel configured", () => {
  const manifest = JSON.parse(readFileSync("dist-extension/chromium/manifest.json", "utf-8"));
  assert.ok(manifest.side_panel, "must have side_panel key");
  assert.strictEqual(manifest.side_panel.default_path, "panel.html", "side_panel must point to panel.html");
});
