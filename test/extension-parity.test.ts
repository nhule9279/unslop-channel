/**
 * Parity test: runs the golden set and examples through the browser build
 * in headless Chromium and compares with Node byte-for-byte.
 *
 * In CI this test fails if Chromium cannot launch or the bundle is missing.
 * It does not skip there.
 */
import { test } from "node:test";
import assert from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "node:http";
import { chromium, type Browser } from "playwright-core";
import { auditChannel, render, configurePlatform } from "../dist/core.js";
import { requireArtifact, requireBrowser } from "./chromium-ci.ts";
import { paritySnapshots } from "./parity-snapshots.ts";

test("browser parity: golden set and examples match Node byte-for-byte", async (t) => {
  const bundlePath = join(process.cwd(), "dist-extension", "test-bundle.js");
  if (!requireArtifact(t, existsSync(bundlePath), "dist-extension/test-bundle.js")) return;

  let browser: Browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch (err) {
    requireBrowser(t, err);
    return;
  }

  const snapshots = paritySnapshots();
  assert.ok(snapshots.some((s) => s.label.startsWith("golden/")), "parity must include the golden channel set");
  assert.ok(snapshots.some((s) => s.label.startsWith("examples/")), "parity must include the examples");

  configurePlatform({});
  const bundleContent = readFileSync(bundlePath, "utf-8");

  const server = createServer((req, res) => {
    const url = req.url || "/";
    if (url === "/test.html") {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(`<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body>
<script type="module">
import { auditChannel, render, configurePlatform } from './test-bundle.js';
configurePlatform({});
window.browserAudit = function(snapshotJson) {
  const snapshot = JSON.parse(snapshotJson);
  const report = auditChannel(snapshot);
  return { markdown: render(report, 'md'), json: render(report, 'json') };
};
window.ready = true;
</script>
</body>
</html>`);
    } else if (url === "/test-bundle.js") {
      res.writeHead(200, { "Content-Type": "application/javascript" });
      res.end(bundleContent);
    } else {
      res.writeHead(404);
      res.end("Not found");
    }
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    console.log(`browser parity: Chromium launched, server at ${baseUrl}, ${snapshots.length} snapshots`);
    const page = await browser.newPage();
    page.on("pageerror", (err) => console.error(`Page error: ${err.message}`));

    await page.goto(`${baseUrl}/test.html`);
    await page.waitForFunction(() => (window as unknown as { ready?: boolean }).ready === true, { timeout: 10000 });

    let passCount = 0;
    for (const { label, snapshot } of snapshots) {
      const nodeReport = auditChannel(snapshot);
      const nodeMarkdown = render(nodeReport, "md");
      const nodeJson = render(nodeReport, "json");

      const browserResults = await page.evaluate((snapshotJson: string) => {
        return (window as unknown as { browserAudit: (s: string) => { markdown: string; json: string } }).browserAudit(snapshotJson);
      }, JSON.stringify(snapshot));

      assert.strictEqual(browserResults.markdown, nodeMarkdown, `Browser and Node Markdown must match for ${label}`);
      assert.strictEqual(browserResults.json, nodeJson, `Browser and Node JSON must match for ${label}`);
      passCount++;
    }

    console.log(`browser parity: ran ${passCount} snapshots in Chromium (not skipped)`);
    assert.ok(passCount > 0, "parity must compare at least one snapshot");
  } finally {
    await browser.close();
    server.close();
  }
});
