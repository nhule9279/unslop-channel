/**
 * Firefox manifest: same extension, sidebar_action instead of side_panel.
 * Firefox has no sidePanel API and must not be asked for that permission.
 */
import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { firefoxManifest } from "../scripts/firefox-manifest.js";

const source = () => JSON.parse(readFileSync("extension/manifest.json", "utf-8"));

test("firefox manifest uses sidebar_action and the same panel", () => {
  const chromium = source();
  const firefox = firefoxManifest(chromium);

  assert.equal(firefox.sidebar_action.default_panel, "panel.html");
  assert.equal(firefox.sidebar_action.default_title, chromium.action.default_title);
  assert.equal(firefox.side_panel, undefined);
  assert.deepStrictEqual(firefox.background, { scripts: ["background.js"], type: "module" });
  assert.equal(firefox.background.service_worker, undefined);
  assert.deepStrictEqual(firefox.browser_specific_settings, {
    gecko: { data_collection_permissions: { required: ["none"] } },
  });
  assert.equal(firefox.browser_specific_settings.gecko.id, undefined);
  assert.equal(chromium.browser_specific_settings, undefined);
  assert.equal(firefox.options_ui.page, "options.html");
  assert.equal(firefox.manifest_version, 3);
  assert.deepStrictEqual(firefox.host_permissions, chromium.host_permissions);
  assert.deepStrictEqual(firefox.permissions, ["storage"]);
  assert.ok(!firefox.permissions.includes("sidePanel"));
  assert.ok(!firefox.permissions.includes("tabs"));
  assert.ok(!firefox.permissions.includes("downloads"));
  assert.equal(firefox.content_security_policy.extension_pages, chromium.content_security_policy.extension_pages);
});

test("firefox manifest transform leaves the chromium manifest intact", () => {
  const chromium = source();
  const before = JSON.stringify(chromium);
  firefoxManifest(chromium);
  assert.equal(JSON.stringify(chromium), before);
  assert.equal(chromium.side_panel.default_path, "panel.html");
  assert.ok(chromium.permissions.includes("sidePanel"));
});
