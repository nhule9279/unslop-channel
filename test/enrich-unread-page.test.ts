import assert from "node:assert/strict";
import { test } from "node:test";
import { enrichSample } from "../src/ingest/enrich.ts";
import { Refused, type PageFetcher } from "../src/ingest/pages.ts";
import type { ChannelSnapshot } from "../src/types.ts";

// Fictional channel. A Short's watch page redirects to /shorts/, which a browser extension
// cannot follow without cookies: fetch rejects with a TypeError before YouTube answers (#121).
const snapshot: ChannelSnapshot = {
  channel: { id: "UCfictional0000000000000", title: "Tidepool Atlas" },
  source: "public-pages",
  videos: ["vid00000001", "vid00000002", "short000003"].map((id, k) => ({ id, title: `Video ${k + 1}`, publishedAt: `2026-0${k + 1}-01T00:00:00Z`, views: 100 * (k + 1) })),
};

const watchHtml = (id: string) =>
  `<script>var ytInitialPlayerResponse = ${JSON.stringify({ videoDetails: { videoId: id, title: `Read ${id}`, shortDescription: "From the page" }, microformat: { playerMicroformatRenderer: { publishDate: "2026-01-01" } } })};</script>`;

const opts = { frames: false, comments: false, maxSheets: 0, recentVideos: 3, mostViewedVideos: 0, now: Date.parse("2026-12-08T00:00:00Z") };

test("a watch page that fails before YouTube answers marks that video unread and the result partial", async () => {
  const pages: PageFetcher = async (url) => {
    if (url.includes("short000003")) throw new TypeError("Failed to fetch");
    const id = new URL(url).searchParams.get("v")!;
    return { ok: true, status: 200, text: async () => watchHtml(id) };
  };
  const out = await enrichSample(snapshot, pages, null, opts);
  const byId = new Map(out.videos.map((v) => [v.id, v]));
  assert.equal(byId.get("vid00000001")?.description, "From the page");
  assert.equal(byId.get("vid00000002")?.description, "From the page");
  assert.equal(byId.get("short000003")?.description, undefined);
  assert.equal(out.incomplete?.length, 1);
  assert.match(out.incomplete![0], /1 of 3 video pages could not be loaded/);
});

test("a Short whose watch page fails before YouTube answers is read from its /shorts/ page", async () => {
  const asked: string[] = [];
  const pages: PageFetcher = async (url) => {
    asked.push(url);
    if (url.includes("watch?v=short000003")) throw new TypeError("NetworkError when attempting to fetch resource.");
    const id = url.includes("/shorts/") ? url.split("/shorts/")[1]! : new URL(url).searchParams.get("v")!;
    return { ok: true, status: 200, text: async () => watchHtml(id) };
  };
  const out = await enrichSample(snapshot, pages, null, opts);
  const byId = new Map(out.videos.map((v) => [v.id, v]));
  assert.equal(byId.get("short000003")?.description, "From the page");
  assert.ok(asked.includes("https://www.youtube.com/shorts/short000003"));
  assert.equal(asked.filter((u) => u.includes("/shorts/")).length, 1, "only the failed page is asked again");
  assert.equal(out.incomplete, undefined);
});

test("a refusal still stops the sampled reads", async () => {
  let calls = 0;
  const pages: PageFetcher = async () => {
    calls++;
    throw new Refused("YouTube answered HTTP 429.");
  };
  const out = await enrichSample(snapshot, pages, null, opts);
  assert.equal(calls, 1);
  assert.match(out.incomplete![0], /stopped answering after 0 of 3/);
});

test("a programming error inside the reader is not hidden", async () => {
  const pages: PageFetcher = async (url) => {
    const id = new URL(url).searchParams.get("v")!;
    return { ok: true, status: 200, text: async () => watchHtml(id) };
  };
  const broken = { ...opts, onProgress: () => { throw new RangeError("bug"); } };
  await assert.rejects(enrichSample(snapshot, pages, null, broken), RangeError);
});

test("a sampled page that does not play leaves the video's captions unknown, never none", async () => {
  const pages: PageFetcher = async (url) => {
    const id = new URL(url).searchParams.get("v")!;
    const player = { playabilityStatus: { status: id === "vid00000001" ? "LOGIN_REQUIRED" : "OK" }, videoDetails: { videoId: id, title: `Read ${id}` } };
    return { ok: true, status: 200, text: async () => `<script>var ytInitialPlayerResponse = ${JSON.stringify(player)};</script>` };
  };
  const out = await enrichSample(snapshot, pages, null, opts);
  const byId = new Map(out.videos.map((v) => [v.id, v]));
  assert.equal(byId.get("vid00000001")?.captions, undefined);
  assert.equal(byId.get("vid00000002")?.captions, "none");
});

test("a /shorts/ page that is refused after a failed watch page leaves only that video unread", async () => {
  const pages: PageFetcher = async (url) => {
    if (url.includes("watch?v=short000003")) throw new TypeError("Failed to fetch");
    if (url.includes("/shorts/")) throw new Refused("YouTube answered HTTP 404.");
    const id = new URL(url).searchParams.get("v")!;
    return { ok: true, status: 200, text: async () => watchHtml(id) };
  };
  const out = await enrichSample(snapshot, pages, null, opts);
  const byId = new Map(out.videos.map((v) => [v.id, v]));
  assert.equal(byId.get("vid00000002")?.description, "From the page");
  assert.equal(byId.get("short000003")?.description, undefined);
  assert.match(out.incomplete![0], /1 of 3 video pages could not be loaded/);
});
