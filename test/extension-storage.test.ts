/**
 * Local storage holds the cache and the saved report.
 * Clear data empties the storage and the in-memory cache.
 */
import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { API_KEY_STORAGE_KEY } from "../extension/api-key.ts";
import { LAST_REPORT_KEY, lastReportFromStorage, reportFile } from "../extension/report-download.ts";
import { cacheStorageKey, clearExtensionData, fillCacheMap, memoryCache } from "../extension/storage-cache.ts";
import type { ExtensionApi } from "../extension/browser.ts";

test("cache get and put use the same kind and id the core uses", () => {
  const store = new Map<string, string>();
  const writes: string[] = [];
  const cache = memoryCache(store, (kind, id, text) => writes.push(`${kind}:${id}:${text}`));
  assert.equal(cache.get("frames", "vid"), undefined);
  cache.put("frames", "vid", "{\"version\":1}");
  assert.equal(cache.get("frames", "vid"), "{\"version\":1}");
  assert.equal(store.get(cacheStorageKey("frames", "vid")), "{\"version\":1}");
  assert.deepStrictEqual(writes, ["frames:vid:{\"version\":1}"]);
});

test("hydration keeps cache text and ignores the API key and the report", () => {
  const store = new Map<string, string>();
  fillCacheMap(store, {
    [API_KEY_STORAGE_KEY]: "secret",
    [LAST_REPORT_KEY]: { ref: "@example", markdown: "# report", json: "{}" },
    [cacheStorageKey("comments", "abc")]: "[\"hello\"]",
    "cache:frames:nope": 4,
  });
  assert.equal(store.size, 1);
  assert.equal(store.get(cacheStorageKey("comments", "abc")), "[\"hello\"]");
  assert.equal(store.has(API_KEY_STORAGE_KEY), false);
});

test("clear data empties storage and the memory cache", async () => {
  const store = new Map<string, string>([[cacheStorageKey("uploads", "UC"), "{}"]]);
  const saved: Record<string, unknown> = {
    [API_KEY_STORAGE_KEY]: "secret",
    [LAST_REPORT_KEY]: { ref: "UC", markdown: "md", json: "json" },
    [cacheStorageKey("uploads", "UC")]: "{}",
  };
  const api = {
    storage: {
      local: {
        get: async () => ({}),
        set: async () => {},
        clear: async () => {
          for (const key of Object.keys(saved)) delete saved[key];
        },
      },
    },
  } as ExtensionApi;
  await clearExtensionData(api, store);
  assert.equal(store.size, 0);
  assert.deepStrictEqual(saved, {});
});

test("a stored report is kept only when ref, markdown and json are all text", () => {
  assert.deepStrictEqual(lastReportFromStorage({ [LAST_REPORT_KEY]: { ref: "@example", markdown: "# Hi", json: "{}\n" } }), {
    ref: "@example",
    markdown: "# Hi",
    json: "{}\n",
  });
  assert.equal(lastReportFromStorage({}), undefined);
  assert.equal(lastReportFromStorage({ [LAST_REPORT_KEY]: { ref: "", markdown: "x", json: "y" } }), undefined);
  assert.equal(lastReportFromStorage({ [LAST_REPORT_KEY]: { ref: "UC", markdown: 1, json: "y" } }), undefined);
});

test("download names match the CLI formats and do not use the downloads permission", () => {
  const markdown = reportFile("@Some Channel", "md", "# Report\n");
  const json = reportFile("@Some Channel", "json", "{}\n");
  assert.equal(markdown.filename, "unslop-SomeChannel.md");
  assert.match(markdown.mime, /^text\/markdown/);
  assert.equal(markdown.body, "# Report\n");
  assert.equal(json.filename, "unslop-SomeChannel.json");
  assert.match(json.mime, /^application\/json/);
  const manifest = JSON.parse(readFileSync("extension/manifest.json", "utf-8"));
  assert.ok(!manifest.permissions.includes("downloads"));
  const html = readFileSync("extension/panel.html", "utf-8");
  assert.match(html, /id="download-md"/);
  assert.match(html, /id="download-json"/);
  assert.match(html, /id="clear-data"/);
  assert.match(html, /id="status-line"/);
  assert.match(html, /<script type="module" src="panel\.js"><\/script>/);
});
