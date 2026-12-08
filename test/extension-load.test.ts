/**
 * Loads the unpacked extension in headless Chromium and runs a check
 * inside the extension page. That page is under the extension CSP, so
 * WebAssembly.compile only succeeds when the manifest allows
 * wasm-unsafe-eval and webp_dec.wasm shipped in the build.
 *
 * In CI this test fails if Chromium cannot launch or the build is missing.
 */
import { test } from "node:test";
import assert from "node:assert";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { auditChannel, render, configurePlatform } from "../dist/core.js";
import type { ChannelSnapshot } from "../dist/types.js";
import { requireArtifact, requireBrowser } from "./chromium-ci.ts";

test("unpacked extension: wasm compiles under CSP and a check matches Node", async (t) => {
  const extDir = join(process.cwd(), "dist-extension", "chromium");
  const wasm = join(extDir, "webp_dec.wasm");
  if (!requireArtifact(t, existsSync(join(extDir, "panel.js")) && existsSync(wasm), "dist-extension/chromium")) return;

  const userDataDir = mkdtempSync(join(tmpdir(), "unslop-ext-"));
  let context;
  try {
    context = await chromium.launchPersistentContext(userDataDir, {
      channel: "chromium",
      headless: true,
      args: [
        `--disable-extensions-except=${extDir}`,
        `--load-extension=${extDir}`,
      ],
    });
  } catch (err) {
    rmSync(userDataDir, { recursive: true, force: true });
    requireBrowser(t, err);
    return;
  }

  try {
    let [serviceWorker] = context.serviceWorkers();
    if (!serviceWorker) serviceWorker = await context.waitForEvent("serviceworker", { timeout: 15000 });
    const extensionId = serviceWorker.url().split("/")[2];
    assert.ok(extensionId, "extension id must come from the background service worker");

    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    await page.goto(`chrome-extension://${extensionId}/panel.html`);
    await page.waitForFunction(() => "unslopPanel" in globalThis, { timeout: 15000 });
    assert.deepStrictEqual(pageErrors, [], `panel.js must load under the extension CSP: ${pageErrors.join("\n")}`);

    const snapshotPath = join("examples", "channels", "original-channel.json");
    const snapshot: ChannelSnapshot = JSON.parse(readFileSync(snapshotPath, "utf-8"));
    configurePlatform({});
    const nodeReport = auditChannel(snapshot);
    const nodeMarkdown = render(nodeReport, "md");
    const nodeJson = render(nodeReport, "json");

    const fromExtension = await page.evaluate(async (snapshotJson: string) => {
      const api = (globalThis as unknown as {
        unslopPanel: {
          loadWebpWasm: () => Promise<WebAssembly.Module>;
          auditChannel: (s: unknown) => Promise<unknown> | unknown;
          render: (report: unknown, format: "md" | "json") => string;
        };
      }).unslopPanel;
      const wasm = await api.loadWebpWasm();
      const report = await api.auditChannel(JSON.parse(snapshotJson));
      return {
        wasm: wasm instanceof WebAssembly.Module,
        markdown: api.render(report, "md"),
        json: api.render(report, "json"),
      };
    }, JSON.stringify(snapshot));

    assert.strictEqual(fromExtension.wasm, true, "WebAssembly.compile of the shipped webp_dec.wasm must succeed under the extension CSP");
    assert.strictEqual(fromExtension.markdown, nodeMarkdown, "extension panel check must match Node Markdown");
    assert.strictEqual(fromExtension.json, nodeJson, "extension panel check must match Node JSON");
    console.log("unpacked extension: Chromium loaded the build, wasm compiled, check matched Node");
  } finally {
    await context.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
});
