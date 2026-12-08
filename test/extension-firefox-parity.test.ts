/**
 * Parity on the Firefox build: the panel bundle in dist-extension/firefox,
 * executed in Firefox, matches Node on the golden set and examples/channels.
 * Same reports as check --from (Markdown and JSON).
 *
 * In CI this test fails if Firefox cannot launch or the Firefox build is missing.
 * It does not skip there. The Chromium parity test is separate and still runs.
 */
import { test } from "node:test";
import assert from "node:assert";
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { firefox, type Browser } from "playwright-core";
import { auditChannel, configurePlatform, render } from "../dist/core.js";
import { requireArtifact, requireBrowser } from "./chromium-ci.ts";
import { paritySnapshots } from "./parity-snapshots.ts";

const firefoxDir = join(process.cwd(), "dist-extension", "firefox");

test("firefox build parity: golden set and examples match Node byte-for-byte", async (t) => {
  const panel = join(firefoxDir, "panel.js");
  if (!requireArtifact(t, existsSync(panel) && existsSync(join(firefoxDir, "manifest.json")), "dist-extension/firefox")) return;
  const manifest = JSON.parse(readFileSync(join(firefoxDir, "manifest.json"), "utf-8")) as {
    sidebar_action?: { default_panel?: string };
    side_panel?: unknown;
  };
  assert.equal(manifest.sidebar_action?.default_panel, "panel.html");
  assert.equal(manifest.side_panel, undefined);

  const snapshots = paritySnapshots();
  assert.ok(snapshots.some((item) => item.label.startsWith("golden/")), "firefox parity must include the golden channel set");
  assert.ok(snapshots.some((item) => item.label.startsWith("examples/")), "firefox parity must include the examples");

  let browser: Browser;
  try {
    browser = await firefox.launch({ headless: true });
  } catch (err) {
    requireBrowser(t, err, "Firefox");
    return;
  }

  const root = resolve(firefoxDir);
  const types: Record<string, string> = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json",
    ".wasm": "application/wasm",
    ".png": "image/png",
  };
  const server = createServer((req, res) => {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, "");
    const target = resolve(root, rel);
    if (target !== root && !target.startsWith(root + sep)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    if (!existsSync(target) || !statSync(target).isFile()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = target.slice(target.lastIndexOf("."));
    res.writeHead(200, { "Content-Type": types[ext] ?? "application/octet-stream" });
    res.end(readFileSync(target));
  });

  await new Promise<void>((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;

  configurePlatform({});
  try {
    console.log(`firefox parity: Firefox launched, ${snapshots.length} snapshots, build ${firefoxDir}`);
    const page = await browser.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    await page.addInitScript(() => {
      const mem: Record<string, unknown> = {};
      const chromeStub = {
        runtime: {
          getURL: (path: string) => new URL(path, location.href).toString(),
          openOptionsPage: async () => {},
        },
        tabs: {
          query: async () => [{ url: "https://www.youtube.com/" }],
        },
        storage: {
          local: {
            get: async (keys?: string | string[] | null) => {
              if (keys == null) return { ...mem };
              if (typeof keys === "string") return mem[keys] === undefined ? {} : { [keys]: mem[keys] };
              return {};
            },
            set: async (items: Record<string, unknown>) => {
              Object.assign(mem, items);
            },
            clear: async () => {
              for (const key of Object.keys(mem)) delete mem[key];
            },
          },
        },
      };
      Object.assign(globalThis, { chrome: chromeStub });
    });
    await page.goto(`http://127.0.0.1:${port}/panel.html`);
    try {
      await page.waitForFunction(() => "unslopPanel" in globalThis, { timeout: 20000 });
    } catch (err) {
      throw new Error(`Firefox panel.js did not start (${pageErrors.join("\n") || (err instanceof Error ? err.message : String(err))})`);
    }
    assert.deepStrictEqual(pageErrors, [], `panel.js must load in Firefox: ${pageErrors.join("\n")}`);

    let passCount = 0;
    for (const { label, snapshot } of snapshots) {
      const nodeReport = auditChannel(snapshot);
      const nodeMarkdown = render(nodeReport, "md");
      const nodeJson = render(nodeReport, "json");
      const browserResults = await page.evaluate(async (snapshotJson: string) => {
        const api = (globalThis as unknown as {
          unslopPanel: {
            auditChannel: (value: unknown) => unknown;
            render: (report: unknown, format: "md" | "json") => string;
          };
        }).unslopPanel;
        const report = await api.auditChannel(JSON.parse(snapshotJson));
        return { markdown: api.render(report, "md"), json: api.render(report, "json") };
      }, JSON.stringify(snapshot));
      assert.strictEqual(browserResults.markdown, nodeMarkdown, `Firefox build and Node Markdown must match for ${label}`);
      assert.strictEqual(browserResults.json, nodeJson, `Firefox build and Node JSON must match for ${label}`);
      passCount++;
    }
    console.log(`firefox parity: ran ${passCount} snapshots in Firefox on dist-extension/firefox (not skipped)`);
    assert.ok(passCount > 0, "firefox parity must compare at least one snapshot");
  } finally {
    await browser.close();
    server.close();
  }
});
