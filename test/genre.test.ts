// Every channel here is invented. Categories and words copy only the shape of public video pages.
import assert from "node:assert/strict";
import { test } from "node:test";
import { auditChannel, auditChannelInternal } from "../src/channel.ts";
import { DEFAULT_CONFIG, resolveConfig } from "../src/config.ts";
import { creditHint, detectGenre } from "../src/genre.ts";
import { parseWatchPage } from "../src/ingest/watch.ts";
import type { ChannelSnapshot, CheckResult, Video } from "../src/types.ts";

const day = (i: number) => new Date(Date.UTC(2026, 0, 1 + i * 6)).toISOString();
const mk = (n: number, f: (i: number) => Partial<Video>): Video[] =>
  Array.from({ length: n }, (_, i) => ({ id: `vid${String(i).padStart(8, "0")}`, title: `Video ${i}`, publishedAt: day(i), views: 1000 + i, description: `What video ${i} is about, in its own words and with some detail ${i}.`, ...f(i) }));
const snap = (videos: Video[]): ChannelSnapshot => ({ channel: { id: "UCfictional0000000000000", title: "Tidepool Atlas" }, source: "file", videos });

test("genre from the YouTube category the creator picked", () => {
  const g = detectGenre(mk(20, (i) => ({ category: i < 18 ? "Education" : "People & Blogs" })));
  assert.equal(g.genre, "factual");
  assert.equal(g.by, "category");
  assert.match(g.reason, /YouTube category Education on 18 of 20 sampled videos/);
  assert.equal(detectGenre(mk(12, () => ({ category: "Music" }))).genre, "music");
  assert.equal(detectGenre(mk(12, () => ({ category: "Film & Animation" }))).genre, "story");
});

test("genre from words when the categories are split, and unknown when nothing is clear", () => {
  const split = mk(20, (i) => ({ category: i % 2 ? "Entertainment" : "Education", title: `The story of the lighthouse keeper, chapter ${i}` }));
  const g = detectGenre(split);
  assert.equal(g.genre, "story");
  assert.equal(g.by, "text");
  const none = detectGenre(mk(20, (i) => ({ category: i % 2 ? "Entertainment" : "Education" })));
  assert.equal(none.genre, "unknown");
  assert.equal(detectGenre(mk(10, () => ({}))).genre, "unknown");
});

test("a genre set by the user wins and the reason says so", () => {
  const g = detectGenre(mk(20, () => ({ category: "Education" })), "story");
  assert.equal(g.genre, "story");
  assert.equal(g.by, "setting");
  assert.match(g.reason, /set with --genre/);
  assert.throws(() => resolveConfig({ channel: { genre: "news" } }), /genre/);
  assert.equal(resolveConfig({ channel: { genre: "music" } }).channel.genre, "music");
});

const human = (s: ChannelSnapshot, config = DEFAULT_CONFIG) => {
  const r = auditChannel(s, config);
  return { r, h: r.signals.find((x) => x.id === "human-signals")! };
};

test("a story channel without sources: not expected for this genre, no fix, no note", () => {
  const { r, h } = human(snap(mk(20, (i) => ({ category: "Film & Animation", title: `The fisherman's tale, part ${i}` }))));
  assert.equal(h.level, "info");
  assert.match(h.summary, /^Genre: story \(YouTube category Film & Animation on 20 of 20 sampled videos\)\./);
  assert.match(h.summary, /Sources are not expected for this genre/);
  assert.equal(h.fix, undefined);
  assert.equal(r.genre?.genre, "story");
  assert.ok(!r.topFixes.some((f) => f.signalId === "human-signals"));
});

test("an explainer channel without sources: a Fix first note with a concrete fix, verdict and result unchanged", () => {
  const videos = mk(20, (i) => ({ category: "Education", title: `Why tides happen, explained ${i}` }));
  const { r, h } = human(snap(videos));
  assert.equal(h.level, "info");
  assert.match(h.summary, /^Genre: factual/);
  assert.match(h.summary, /0 of 20 descriptions cite sources/);
  assert.match(h.summary, /On its own this is a note: it does not change the result\./);
  assert.match(h.fix!, /Add 2 to 3 source links under each video, or a Sources list in the description/);
  assert.equal(h.evidence[0]!.ref, "vid00000019");
  // The same channel told it is a story channel: no note, and no change to the result either way.
  const asStory = human(snap(videos), resolveConfig({ channel: { genre: "story" } }));
  assert.equal(asStory.h.fix, undefined);
  assert.match(asStory.h.summary, /set with --genre/);
  assert.equal(r.verdict, asStory.r.verdict);
  assert.equal(r.overall.level, asStory.r.overall.level);
  assert.equal(r.overall.worstSignal, asStory.r.overall.worstSignal);
  assert.deepEqual(auditChannelInternal(snap(videos)).strengths, auditChannelInternal(snap(videos), resolveConfig({ channel: { genre: "story" } })).strengths);
  // With sources under most videos, the factual channel gets no note.
  const cited = human(snap(mk(20, (i) => ({ category: "Education", description: `Tides, explained.\nSources:\nhttps://ocean.example.org/tides-${i}` }))));
  assert.doesNotMatch(cited.h.summary, /On its own this is a note/);
});

test("a channel with no clear genre keeps today's wording plus a hint, and is never flagged", () => {
  const { h } = human(snap(mk(20, () => ({}))));
  assert.equal(h.level, "info");
  assert.match(h.summary, /^Genre: not clear/);
  assert.match(h.summary, /pass --genre factual if this channel explains real events/i);
  assert.doesNotMatch(h.summary, /On its own this is a note/);
});

test("credit hint for shared footage on factual or unclear channels, unless credits are already there", () => {
  const reuse: CheckResult = { id: "visual-reuse", title: "Footage shared between videos", policyArea: "Reused content", kind: "measured", level: "review", strength: 50, summary: "", fix: "Build each video from its own footage.", evidence: [], metrics: {} };
  const bare = mk(10, () => ({}));
  assert.match(creditHint(reuse, bare, "factual")!.fix!, /Credit outside footage in the description \(source and license\)\./);
  assert.match(creditHint(reuse, bare, "unknown")!.fix!, /Credit outside footage/);
  assert.doesNotMatch(creditHint(reuse, bare, "story")!.fix!, /Credit outside footage/);
  const credited = mk(10, (i) => ({ description: `About video ${i}.\nFootage: Harbour Archive, licensed under CC BY 4.0` }));
  assert.doesNotMatch(creditHint(reuse, credited, "factual")!.fix!, /Credit outside footage/);
  assert.equal(creditHint({ ...reuse, level: "pass", fix: undefined }, bare, "factual")!.fix, undefined);
});

test("watch page: the category the creator picked is read", () => {
  const html = `<script>var ytInitialPlayerResponse = ${JSON.stringify({ videoDetails: { videoId: "vid00000001" }, microformat: { playerMicroformatRenderer: { category: "Science & Technology" } } })};</script>`;
  assert.equal(parseWatchPage("vid00000001", html)!.category, "Science & Technology");
});
