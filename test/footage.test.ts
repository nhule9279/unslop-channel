// Invented channels only. Frames are made-up hashes, not pictures of any real video.
import "../src/platform-node.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkFootage, reuseShares, shotsOf, stillShare, withoutEdges } from "../src/checks/footage.ts";
import { checkComments, complaintsIn } from "../src/checks/comments.ts";
import { DEFAULT_CONFIG } from "../src/config.ts";
import type { Video } from "../src/types.ts";

// A deterministic 64-bit hash far from every other one made with a different seed.
function hash(seed: number): string {
  let x = (seed + 1) * 2654435761;
  let out = "";
  for (let i = 0; i < 16; i++) {
    x = (Math.imul(x ^ (x >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    out += (x & 15).toString(16);
  }
  return out;
}
const video = (i: number, hashes: string[]): Video => ({ id: `f${String(i).padStart(10, "0")}`, title: `Video ${i}`, frames: { intervalSeconds: 2, hashes } });
const own = (v: number, n: number, from = 0) => Array.from({ length: n }, (_, k) => hash(v * 1000 + from + k));

test("frames: shots, stills and edges are counted from the hashes", () => {
  assert.equal(shotsOf([hash(1), hash(1), hash(2), "", hash(1)], 6).length, 2);
  assert.equal(stillShare([hash(1), hash(1), hash(1), hash(2)], 6), 2 / 3);
  assert.equal(stillShare([hash(1), "", hash(1)], 6), 0);
  assert.equal(withoutEdges({ intervalSeconds: 2, hashes: own(1, 100) }, 20).length, 80);
  assert.equal(withoutEdges({ intervalSeconds: 2, hashes: own(1, 30) }, 20).length, 30);
});

test("frames: a channel that cuts every video from the same pool of clips is flagged, and only as Fix first", () => {
  const pool = own(99, 200);
  // Each video: 30 frames of its own, then 60 taken from the shared pool at a different offset.
  const videos = Array.from({ length: 6 }, (_, v) => video(v, [...own(v, 10), ...own(v, 30, 100), ...pool.slice(v * 20, v * 20 + 60), ...own(v, 10, 500)]));
  const r = checkFootage(videos, DEFAULT_CONFIG);
  assert.equal(r.level, "review");
  assert.ok(r.strength! >= 41);
  assert.ok(r.evidence.length > 0);
  assert.match(r.summary, /also appear in another video/);
  // Every frame shared with another video still cannot say Stop.
  const same = Array.from({ length: 6 }, (_, v) => video(v, [...own(v, 10), ...pool.slice(v * 10, v * 10 + 80), ...own(v, 10, 500)]));
  assert.equal(checkFootage(same, DEFAULT_CONFIG).level, "review");
});

test("false positive guard: own footage, a shared intro and outro, and a recurring studio shot all pass", () => {
  const intro = own(77, 8);
  const outro = own(78, 8);
  const studio = hash(4242);
  const videos = Array.from({ length: 8 }, (_, v) => video(v, [...intro, ...own(v, 40), studio, studio, studio, ...own(v, 40, 200), ...outro]));
  const r = checkFootage(videos, DEFAULT_CONFIG);
  assert.equal(r.level, "pass");
  assert.equal(r.metrics.meanReusedShare, 0);
  assert.deepEqual(reuseShares([own(1, 20), own(2, 20)], 6), [0, 0]);
});

test("false positive guard: a creator at a fixed camera is still most of the time, and that is not scored", () => {
  const videos = Array.from({ length: 6 }, (_, v) => video(v, Array.from({ length: 80 }, () => hash(v))));
  const r = checkFootage(videos, DEFAULT_CONFIG);
  assert.equal(r.level, "pass");
  assert.equal(r.metrics.meanStillShare, 1);
});

test("frames: fewer than five videos with frames is not measured", () => {
  assert.equal(checkFootage([video(1, own(1, 50))], DEFAULT_CONFIG).level, "skipped");
});

const withComments = (i: number, comments: string[]): Video => ({ id: `c${String(i).padStart(10, "0")}`, title: `Video ${i}`, comments });
const kind = ["Loved the part about the harbour", "Where was this filmed?", "Great pacing, thanks", "Subscribed after this one", "My grandfather worked there"];

test("comments: complaint wording is recognised, ordinary talk about AI is not", () => {
  assert.deepEqual(complaintsIn("this is just an AI voice reading wikipedia"), ["made by AI"]);
  assert.deepEqual(complaintsIn("Reuploaded from another channel, credit the original"), ["reuploaded or copied"]);
  assert.deepEqual(complaintsIn("every video is the same and the title is clickbait"), ["the same every time", "misleading title"]);
  assert.deepEqual(complaintsIn("I use AI at work too, said the main character"), []);
  assert.deepEqual(complaintsIn("Great video, I learned a lot"), []);
});

test("comments: complaints on most videos are a flag at most; one grumpy comment per video is not counted", () => {
  const bad = Array.from({ length: 6 }, (_, i) => withComments(i, [...kind, "ai voice again, unwatchable", "this is a reupload of someone else's video"]));
  const r = checkComments(bad, DEFAULT_CONFIG);
  assert.equal(r.level, "review");
  assert.ok(r.strength! >= 41);
  assert.match(r.evidence[0]!.detail!, /a viewer wrote/);
  assert.match(r.summary, /viewers' words, not proof/);
  const one = Array.from({ length: 6 }, (_, i) => withComments(i, [...kind, "sounds like an ai voice to me"]));
  assert.equal(checkComments(one, DEFAULT_CONFIG).level, "pass");
  assert.equal(checkComments(bad.slice(0, 3), DEFAULT_CONFIG).level, "skipped");
});

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import jpeg from "jpeg-js";
import { framesInSheet, hashSheet, parseStoryboardSpec, pickLevel, sheetsToRead } from "../src/ingest/storyboard.ts";
import { hashDistance, isHash } from "../src/phash.ts";

const SPEC = "https://i.ytimg.com/sb/abcdefghijk/storyboard3_L$L/$N.jpg?sqp=xyz|48#27#100#10#10#0#default#rs$AAA|80#45#310#10#10#2000#M$M#rs$BBB|160#90#310#5#5#2000#M$M#rs$CCC";

test("storyboard: the spec is read into levels, and a level is picked that fits the request limit", () => {
  const levels = parseStoryboardSpec(SPEC);
  assert.equal(levels.length, 3);
  assert.deepEqual([levels[2]!.width, levels[2]!.count, levels[2]!.sheets, levels[2]!.intervalSeconds], [160, 310, 13, 2]);
  assert.equal(levels[2]!.urlFor(4), "https://i.ytimg.com/sb/abcdefghijk/storyboard3_L2/M4.jpg?sqp=xyz&sigh=rs%24CCC");
  assert.equal(pickLevel(levels, 20)!.width, 160);
  assert.equal(pickLevel(levels, 8)!.width, 80);
  assert.equal(pickLevel(levels, 2)!.width, 80);
  assert.deepEqual(sheetsToRead(levels[1]!, 2), [0, 2]);
  assert.equal(framesInSheet(levels[2]!, 12), 10);
  assert.deepEqual(parseStoryboardSpec("https://evil.example/sb|1#1#1#1#1#0#x#y"), []);
  assert.deepEqual(parseStoryboardSpec("garbage"), []);
});

test("storyboard: a sheet is cut into frames; equal frames hash alike, flat frames are left blank", async () => {
  // 2 x 2 sheet of 64 x 36 frames: waves, the same waves, a flat black card, a checkerboard.
  const [w, h] = [64, 36];
  const data = new Uint8Array(w * 2 * h * 2 * 4);
  const paint = (cell: number, f: (x: number, y: number) => number) => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const p = (((cell >> 1) * h + y) * w * 2 + (cell & 1) * w + x) * 4;
        data[p] = data[p + 1] = data[p + 2] = f(x, y);
        data[p + 3] = 255;
      }
  };
  const waves = (x: number, y: number) => Math.round(128 + 100 * Math.sin(x / 9) * Math.cos(y / 7) + x - y);
  paint(0, waves);
  paint(1, waves);
  paint(2, () => 0);
  paint(3, (x, y) => Math.round(128 + 90 * Math.cos(x / 5 + y / 11) - x + y));
  const bytes = jpeg.encode({ data, width: w * 2, height: h * 2 }, 90).data;
  const hashes = await hashSheet(bytes, { cols: 2, rows: 2 }, 4);
  assert.equal(hashes.length, 4);
  assert.ok(isHash(hashes[0]) && isHash(hashes[3]));
  assert.ok(hashDistance(hashes[0]!, hashes[1]!) <= 4);
  assert.equal(hashes[2], "");
  assert.ok(hashDistance(hashes[0]!, hashes[3]!) > 10);
  assert.deepEqual(await hashSheet(new Uint8Array([1, 2, 3]), { cols: 2, rows: 2 }, 4), []);
  assert.equal((await hashSheet(bytes, { cols: 2, rows: 2 }, 3)).length, 3);
  // YouTube serves these sheets as WebP whatever the file name says. The same picture as WebP gives the same frames.
  (globalThis as { ImageData?: unknown }).ImageData ??= class {
    data: Uint8ClampedArray;
    width: number;
    height: number;
    constructor(data: Uint8ClampedArray, width: number, height: number) {
      this.data = data;
      this.width = width;
      this.height = height;
    }
  };
  const enc = (await import("@jsquash/webp/encode.js")) as { default(img: { data: Uint8ClampedArray; width: number; height: number }, o?: object): Promise<ArrayBuffer>; init(m: WebAssembly.Module): Promise<void> };
  await enc.init(await WebAssembly.compile(readFileSync(createRequire(import.meta.url).resolve("@jsquash/webp/codec/enc/webp_enc.wasm"))));
  const webp = new Uint8Array(await enc.default({ data: new Uint8ClampedArray(data.buffer), width: w * 2, height: h * 2 }, { quality: 90 }));
  assert.equal(String.fromCharCode(...webp.subarray(8, 12)), "WEBP");
  const fromWebp = await hashSheet(webp, { cols: 2, rows: 2 }, 4);
  assert.equal(fromWebp[2], "");
  assert.ok(hashDistance(fromWebp[0]!, hashes[0]!) <= 4);
  assert.ok(hashDistance(fromWebp[3]!, hashes[3]!) <= 4);
});

test("comments turned off: the skipped line says so instead of only counting what was read", () => {
  const off: Video[] = Array.from({ length: 29 }, (_, i) => ({ id: `off${i}`, title: `Launch ${i}`, commentsOff: true }));
  const open: Video = { id: "open1", title: "Launch open", comments: Array.from({ length: 20 }, (_, k) => `Great launch number ${k}`) };
  const r = checkComments([...off, open], DEFAULT_CONFIG);
  assert.equal(r.level, "skipped");
  assert.match(r.summary, /Comments are turned off on 29 of 30 videos read/);
  assert.equal(r.metrics!.videosCommentsOff, 29);
  // With comments open everywhere, the line is the one it was.
  assert.doesNotMatch(checkComments([open], DEFAULT_CONFIG).summary, /turned off/);
});
