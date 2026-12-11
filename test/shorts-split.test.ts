// Every channel here is invented (#46: Shorts and long videos are checked apart).
import assert from "node:assert/strict";
import { test } from "node:test";
import { auditChannel, auditChannelInternal } from "../src/channel.ts";
import { DEFAULT_CONFIG, resolveConfig } from "../src/config.ts";
import { formatOf, samplePlan, sampledVideos, splitFormats } from "../src/sample.ts";
import { pickTranscriptSample } from "../src/ingest/transcripts.ts";
import type { ChannelSnapshot, Video } from "../src/types.ts";

const HOUR = 3600_000;
const at = (hoursAgo: number) => new Date(Date.UTC(2026, 11, 1) - hoursAgo * HOUR).toISOString();
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
const hash = () => Array.from({ length: 16 }, () => Math.floor(rnd() * 16).toString(16)).join("");
const SYL = ["ka", "lo", "mi", "ne", "pu", "ra", "si", "to", "va", "ze"];
/** One fixed script of distinct made-up words, the same in every templated Short. */
const TEMPLATE = Array.from({ length: 150 }, (_, i) => `${SYL[i % 10]}${SYL[Math.floor(i / 10) % 10]}${SYL[Math.floor(i / 100) % 10]}`).join(" ");
const words = (n: number, tag: string) => Array.from({ length: n }, (_, i) => `${tag}${i % 97}w${Math.floor(rnd() * 5000)}`).join(" ");

/** 30 Shorts posted daily and 10 long videos posted weekly, each with its own title, description and frames. */
function mixedChannel(opts: { shortsFromLong?: boolean; templatedShorts?: boolean } = {}): ChannelSnapshot {
  const long: Video[] = Array.from({ length: 10 }, (_, i) => ({
    id: `long${String(i).padStart(7, "0")}`,
    title: `Field notes from the salt marsh, part of a walk along ${["the dunes", "the estuary", "the reed beds", "the mudflats", "the creek", "the old pier", "the heath", "the shingle", "the lagoon", "the sea wall"][i]}`,
    publishedAt: at(i * 168 + 3),
    views: 400 + i * 37,
    durationSeconds: 900 + i * 31,
    description: `A long walk through ${i} places, with notes on birds, tides and plants seen on the way, written for this video ${i}.`,
    frames: { intervalSeconds: 10, hashes: Array.from({ length: 40 }, hash) },
  }));
  const shorts: Video[] = Array.from({ length: 30 }, (_, i) => {
    const from = long[i % 10]!.frames!.hashes;
    return {
      id: `shrt${String(i).padStart(7, "0")}`,
      title: opts.templatedShorts ? `You won't believe this marsh fact #shorts` : `Marsh minute ${i}: ${["a heron", "a crab", "the tide", "samphire", "a curlew", "sea lavender"][i % 6]} up close on day ${i}`,
      publishedAt: at(i * 24),
      views: 9000 + i * 11,
      durationSeconds: 30 + (i % 5) * 9,
      description: `A short look at something seen on the marsh on day ${i}, filmed on the walk that day.`,
      frames: { intervalSeconds: 2, hashes: opts.shortsFromLong ? from.slice(Math.floor(i / 10) * 12, Math.floor(i / 10) * 12 + 12) : Array.from({ length: 12 }, hash) },
      ...(opts.templatedShorts ? { transcript: TEMPLATE, transcriptSource: "captions" as const } : {}),
    };
  });
  return { channel: { id: "UCfictionalMarsh000000000", title: "Salt Marsh Notes" }, source: "file", videos: [...shorts, ...long] };
}
const noSplit = resolveConfig({ shorts: { minPerFormat: 10_000 } });

test("a Short is at most 180 seconds; unknown length counts as long (#46)", () => {
  assert.equal(formatOf({ id: "a", title: "", durationSeconds: 180 }), "shorts");
  assert.equal(formatOf({ id: "a", title: "", durationSeconds: 181 }), "long");
  assert.equal(formatOf({ id: "a", title: "" }), "long");
});

test("a mixed channel is sampled per format, so its long videos are not crowded out by daily Shorts (#46 test 1)", () => {
  const snap = mixedChannel();
  const plan = samplePlan(snap.videos, DEFAULT_CONFIG);
  assert.ok(plan.parts);
  const longInWhole = [...plan.whole.newest, ...plan.whole.mostViewed].filter((v) => formatOf(v) === "long").length;
  assert.ok(longInWhole < 10, `today's sample holds only ${longInWhole} long videos`);
  assert.equal(plan.parts.long.newest.length + plan.parts.long.mostViewed.length, 10);
  assert.equal(plan.parts.shorts.newest.length, 15);
  assert.equal(plan.parts.shorts.mostViewed.length, 5);
  // Ingestion reads every video some part looks at, once.
  const ids = sampledVideos(snap.videos, DEFAULT_CONFIG).map((v) => v.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const v of plan.parts.long.newest) assert.ok(ids.includes(v.id));
  const r = auditChannel(snap);
  assert.deepEqual(r.formats, { shorts: { uploads: 30, sampled: 20 }, long: { uploads: 10, sampled: 10 } });
  assert.ok(r.limits.some((l) => /checked apart/.test(l)));
});

test("Shorts cut from the channel's own long videos are not reused footage (#46 test 2)", () => {
  const snap = mixedChannel({ shortsFromLong: true });
  // Checked as one mix, the clips look like footage reused from other videos.
  const mixed = auditChannel(snap, noSplit).signals.find((s) => s.id === "visual-reuse")!;
  assert.ok(Number(mixed.metrics.meanReusedShare) >= 0.3, `mixed: ${JSON.stringify(mixed.metrics)}`);
  assert.notEqual(mixed.level, "pass");
  // Checked apart, a Short is compared only with other Shorts and a long video only with other long videos.
  const split = auditChannel(snap).signals.filter((s) => s.id === "visual-reuse");
  assert.deepEqual(split.map((s) => s.format).sort(), ["long", "shorts"]);
  for (const s of split) assert.equal(s.level, "pass", `${s.format}: ${JSON.stringify(s.metrics)}`);
});

test("templated Shorts flag on their own and set the channel result, while original long videos stay clean (#46 test 3)", () => {
  const r = auditChannel(mixedChannel({ templatedShorts: true }));
  const shortsScripts = r.signals.find((s) => s.id === "script-repetition" && s.format === "shorts")!;
  const longScripts = r.signals.find((s) => s.id === "script-repetition" && s.format === "long")!;
  assert.equal(shortsScripts.level, "review");
  assert.match(shortsScripts.title, /^Shorts · /);
  assert.equal(longScripts.level, "skipped");
  assert.equal(r.overall.level, "review");
  const worst = r.signals.find((s) => s.id === r.overall.worstSignal && s.level === r.overall.level)!;
  assert.equal(worst.format, "shorts");
  for (const s of r.signals.filter((x) => x.format === "long")) assert.ok(s.level !== "review" && s.level !== "fail", `${s.id}: ${s.level} ${s.summary}`);
  // Channel-wide rules appear once, without a format.
  for (const id of ["mass-production", "human-signals"]) assert.deepEqual(r.signals.filter((s) => s.id === id).map((s) => s.format), [undefined]);
  // Each part keeps its own internal strength for calibration.
  const strengths = auditChannelInternal(mixedChannel({ templatedShorts: true })).strengths;
  assert.ok("script-repetition:shorts" in strengths && "script-repetition" in strengths);
});

test("a channel with a few Shorts is checked as one, with today's sample (#46 test 4)", () => {
  const snap = mixedChannel();
  const fewShorts = { ...snap, videos: [...snap.videos.filter((v) => formatOf(v) === "long"), ...snap.videos.filter((v) => formatOf(v) === "shorts").slice(0, 3)] };
  assert.equal(splitFormats(fewShorts.videos), null);
  const r = auditChannel(fewShorts);
  assert.equal(r.formats, undefined);
  assert.ok(r.signals.every((s) => s.format === undefined));
  assert.deepEqual(r, auditChannel(fewShorts, noSplit));
  const mostlyShorts = { ...snap, videos: [...snap.videos.filter((v) => formatOf(v) === "shorts"), ...snap.videos.filter((v) => formatOf(v) === "long").slice(0, 2)] };
  assert.ok(auditChannel(mostlyShorts).limits.some((l) => /Most uploads are Shorts/.test(l)));
});

test("Shorts without transcripts do not make a measured, clean channel 'not measured' (#46 test 5)", () => {
  const snap = mixedChannel();
  for (const v of snap.videos) if (formatOf(v) === "long") Object.assign(v, { transcript: words(200, v.id), transcriptSource: "captions" });
  const r = auditChannel(snap);
  assert.equal(r.overall.notEnough, undefined);
  assert.equal(r.overall.level, "pass");
  assert.ok(r.limits.some((l) => /^Shorts: /.test(l)), r.limits.join("\n"));
  // With no transcripts at all, the result is still "not measured", as before.
  assert.equal(auditChannel(mixedChannel()).overall.notEnough, "no-scripts");
});

test("the transcript sample is split evenly between Shorts and long videos when both are checked (#46)", () => {
  const snap = mixedChannel();
  const picked = pickTranscriptSample(snap.videos, 12, DEFAULT_CONFIG.shorts);
  assert.equal(picked.filter((v) => formatOf(v) === "long").length, 6);
  assert.equal(picked.filter((v) => formatOf(v) === "shorts").length, 6);
  // Without the split, the sample is spread over the whole history, as before.
  assert.equal(pickTranscriptSample(snap.videos, 12).length, 12);
  // Videos that already have a transcript count toward their format's half.
  snap.videos.filter((v) => formatOf(v) === "long").slice(0, 4).forEach((v) => (v.transcript = "x"));
  assert.equal(pickTranscriptSample(snap.videos, 12, DEFAULT_CONFIG.shorts).filter((v) => formatOf(v) === "long").length, 2);
});
