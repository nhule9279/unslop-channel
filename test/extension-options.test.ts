/**
 * Options: an API key is optional, trimmed, and passed the way the CLI passes YOUTUBE_API_KEY.
 * A blank value does not set apiKey, so public pages are read.
 */
import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { API_KEY_STORAGE_KEY, normalizeApiKey, readApiKey } from "../extension/api-key.ts";
import { panelFetchOptions } from "../extension/check-options.ts";
import { pacedFetch } from "../extension/paced-fetch.ts";
import { saveApiKey } from "../extension/options.ts";

test("a blank key is absent, so the check does not call the Data API", () => {
  assert.equal(normalizeApiKey("   "), undefined);
  assert.equal(readApiKey({}), undefined);
  assert.equal(readApiKey({ [API_KEY_STORAGE_KEY]: "" }), undefined);
  assert.equal(readApiKey({ [API_KEY_STORAGE_KEY]: 12 }), undefined);
  const options = panelFetchOptions("  ");
  assert.equal(options.apiKey, undefined);
  assert.equal(options.cache, true);
  assert.equal(options.fetcher, pacedFetch);
});

test("a saved key is the fetch apiKey and requests stay on the paced fetcher", () => {
  assert.equal(normalizeApiKey("  abc-key  "), "abc-key");
  assert.equal(readApiKey({ [API_KEY_STORAGE_KEY]: "  abc-key  " }), "abc-key");
  const options = panelFetchOptions("  abc-key  ");
  assert.equal(options.apiKey, "abc-key");
  assert.equal(options.fetcher, pacedFetch);
  assert.equal(options.history, true);
  assert.equal(options.frames, true);
  assert.equal(options.comments, true);
});

test("saving a key writes only the local storage field, and a blank save removes it", async () => {
  const saved: Record<string, unknown> = {};
  const api = { storage: { local: { set: async (items: Record<string, unknown>) => Object.assign(saved, items) } } };
  assert.equal(await saveApiKey(api, "  secret  "), "saved");
  assert.deepStrictEqual(saved, { [API_KEY_STORAGE_KEY]: "secret" });
  assert.equal(await saveApiKey(api, "  "), "removed");
  assert.equal(saved[API_KEY_STORAGE_KEY], "");
  assert.equal(readApiKey(saved), undefined);
});

test("options page is local and loads no remote script", () => {
  const html = readFileSync("extension/options.html", "utf-8");
  const srcs = [...html.matchAll(/\ssrc="([^"]+)"/g)].map((match) => match[1]);
  assert.deepStrictEqual(srcs, ["options.js"]);
  assert.match(html, /id="api-key"/);
  assert.match(html, /type="password"/);
  assert.match(html, /local storage/);
});

test("the panel reads thumbnails and preview frames: a stand-in page fetcher must not switch the image reads off", async () => {
  const options = panelFetchOptions(undefined);
  assert.equal(typeof options.imageFetcher, "function", "with only a page fetcher, fetchChannel reads no thumbnail and no frame");
  // The image fetcher sends no header of its own, so Firefox (which would send a custom user-agent) asks exactly as Chrome does.
  const seen: { url: string; init?: RequestInit }[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    seen.push({ url: String(url), init });
    return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), { status: 200 });
  }) as typeof fetch;
  try {
    const bytes = await options.imageFetcher!("https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg");
    assert.deepEqual(Array.from(bytes ?? []), [0xff, 0xd8, 0xff, 0xe0]);
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(seen.length, 1);
  assert.equal(seen[0]!.init?.headers, undefined);
  assert.equal(seen[0]!.init?.credentials, "omit");
});
