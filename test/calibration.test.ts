// Detection gaps found when the tool was run on nine real AI channels.
// The fixtures are invented channels that reproduce each pattern in the shape of a public feed
// (titles, dates and descriptions only, no transcripts). No real channel is named or copied.
import assert from "node:assert/strict";
import { test } from "node:test";
import { auditChannel } from "../src/channel.ts";
import { citesSources, sourceContext } from "../src/checks/human.ts";
import { duplicateTitles, repeatedPhrase } from "../src/checks/titles.ts";
import { loadSnapshot } from "../src/ingest/files.ts";
import type { ChannelReport, SignalResult } from "../src/types.ts";

const run = (name: string): ChannelReport => auditChannel(loadSnapshot(new URL(`./fixtures/calibration/${name}.json`, import.meta.url).pathname));
const signal = (r: ChannelReport, id: string): SignalResult => r.signals.find((s) => s.id === id)!;

test("titles: a repeated suffix after an emoji is caught (12 of 15)", () => {
  const s = signal(run("suffix-after-emoji"), "title-templating");
  assert.equal(s.level, "review");
  assert.equal(s.metrics!.topClusterSize, 12);
  assert.match(s.summary, /12 of 15 recent titles repeat the phrase "true crime documentary"/);
});

test("titles: a repeated segment is caught wherever it sits, in any language (12 of 15)", () => {
  const s = signal(run("repeated-segment"), "title-templating");
  assert.equal(s.level, "review");
  assert.equal(s.metrics!.topClusterSize, 12);
  assert.match(s.summary, /ejercicio de gratitud/);
});

test("titles: the same hashtags on most titles are caught (10 of 15)", () => {
  const s = signal(run("hashtag-suffix"), "title-templating");
  assert.equal(s.level, "review");
  assert.equal(s.metrics!.topClusterSize, 10);
  assert.match(s.summary, /viral fyp viralvideo/);
});

test("titles: exact duplicate titles are flagged even when they are few", () => {
  const r = run("exact-duplicate-titles");
  const s = signal(r, "title-templating");
  assert.equal(s.level, "review");
  assert.equal(s.metrics!.duplicateTitles, 5);
  assert.match(s.summary, /5 videos have exactly the same title as another one/);
  assert.equal(r.overall.verdict, "Fix first");
  assert.deepEqual(duplicateTitles(["A b", "a  B", "c"]), [0, 1]);
});

test("production: three or four uploads a day, hours apart, is flagged", () => {
  const s = signal(run("several-uploads-a-day"), "mass-production");
  assert.equal(s.metrics!.burstShare, 0);
  assert.equal(s.metrics!.dayBurstShare, 1);
  assert.equal(s.level, "review");
  assert.match(s.summary, /15 of 15 videos went up 3 or more within 24 hours/);
});

for (const name of ["sales-links", "own-books-and-watch-next", "same-link-every-video"]) {
  test(`sources: ${name} is not counted as citing sources`, () => {
    const s = signal(run(name), "human-signals");
    assert.equal(s.metrics!.sourceCitingShare, 0);
    assert.match(s.summary, /0 of 15 descriptions cite sources/);
    assert.ok(s.fix, "the suggestion to list sources must still be shown");
  });
}

test("false positive guard: real per-video sources still count, and the control channel has no flags", () => {
  const r = run("control-real-sources");
  assert.equal(signal(r, "human-signals").metrics!.sourceCitingShare, 1);
  assert.equal(r.overall.verdict, "No flags");
  const none = sourceContext({ channel: { id: "x", title: "x" }, source: "file", videos: [] });
  assert.equal(citesSources("Sources: County Gazette, 14 March 1962", none), true);
  assert.equal(citesSources("Read the study: https://journal.example/paper/12", none), true);
  assert.equal(citesSources("Buy it here: https://www.amazon.com/dp/B000", none), false);
  assert.equal(citesSources("Sources:\nhttps://bit.ly/abc", none), false);
});

test("false positive guard: a channel name, a topic word or a question frame is not a repeated phrase", () => {
  const branded = ["Eels cross an ocean | Tidepool Atlas Show", "Salt in the sea | Tidepool Atlas Show", "Three hearts | Tidepool Atlas Show", "Red fish | Tidepool Atlas Show"];
  assert.equal(repeatedPhrase(branded, "Tidepool Atlas Show"), null);
  assert.equal(repeatedPhrase(["Why do we dream at night?", "Why do we yawn so much?", "Why do we forget names?"]), null);
  assert.equal(repeatedPhrase(["Sourdough at altitude", "My sourdough failed", "Sourdough for beginners"]), null);
});
