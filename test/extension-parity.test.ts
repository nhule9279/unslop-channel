/**
 * Parity test: runs the golden set and examples through the browser build
 * in headless Chromium and compares with Node `check --from` byte-for-byte.
 * 
 * This verifies that the extension's core code (audit + render) produces
 * identical reports in both browser and Node environments.
 */
import { test } from "node:test";
import assert from "node:assert";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "node:http";
import { chromium } from "playwright-core";
import { auditChannel, render, configurePlatform } from "../dist/core.js";
import type { ChannelSnapshot } from "../dist/types.js";

test("browser parity: golden set and examples match Node byte-for-byte", async (t) => {
  // Skip if Playwright browsers are not installed
  let browserPath: string | undefined;
  try {
    // Try to get the browser executable path
    const { existsSync } = await import("node:fs");
    const { join } = await import("node:path");
    const { homedir } = await import("node:os");
    
    // Check common Playwright chromium location
    const cachePath = join(homedir(), ".cache", "ms-playwright");
    if (!existsSync(cachePath)) {
      t.skip("Playwright chromium not installed (run: npx playwright install chromium)");
      return;
    }
  } catch {
    t.skip("Playwright chromium not installed (run: npx playwright install chromium)");
    return;
  }

  const snapshots = [
    ...readdirSync("golden").filter((f) => f.endsWith(".json")).map((f) => join("golden", f)),
    ...readdirSync("examples/channels").filter((f) => f.endsWith(".json")).map((f) => join("examples/channels", f)),
  ];

  // Configure Node with no platform dependencies
  configurePlatform({});

  // Use the bundled test file (all dependencies inline)
  const bundlePath = join(process.cwd(), "dist-extension", "test-bundle.js");
  const bundleContent = readFileSync(bundlePath, "utf-8");
  
  // Start HTTP server to serve the bundle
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
    console.log(`Starting browser, server at ${baseUrl}`);
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    
    page.on("console", (msg) => console.log(`Browser: ${msg.text()}`));
    page.on("pageerror", (err) => console.error(`Page error: ${err.message}`));
    
    console.log("Loading test page...");
    await page.goto(`${baseUrl}/test.html`);
    console.log("Waiting for ready...");
    await page.waitForFunction(() => (window as any).ready === true, { timeout: 5000 });
    console.log("Ready! Running tests...");

    let passCount = 0;
    for (const path of snapshots) {
      const snapshot: ChannelSnapshot = JSON.parse(readFileSync(path, "utf-8"));
      
      // Node results
      const nodeReport = auditChannel(snapshot);
      const nodeMarkdown = render(nodeReport, "md");
      const nodeJson = render(nodeReport, "json");

      // Browser results
      const browserResults = await page.evaluate((snapshotJson: string) => {
        return (window as any).browserAudit(snapshotJson);
      }, JSON.stringify(snapshot));

      // Compare byte-for-byte
      assert.strictEqual(
        browserResults.markdown,
        nodeMarkdown,
        `Browser and Node Markdown must match for ${path}`
      );
      
      assert.strictEqual(
        browserResults.json,
        nodeJson,
        `Browser and Node JSON must match for ${path}`
      );
      
      passCount++;
    }

    await browser.close();
    console.log(`✓ Browser parity: ${passCount} snapshots match Node output byte-for-byte`);
  } finally {
    server.close();
  }
});
