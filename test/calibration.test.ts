// Detection gaps found when the tool was run on nine real AI channels.
// The fixtures are invented channels that reproduce each pattern in the shape of a public feed
// A title pattern standing alone, with no transcripts to corroborate it, is reported as a note ("info"): it is caught and quoted, but does not set the result.
// (titles, dates and descriptions only, no transcripts). No real channel is named or copied.
import assert from "node:assert/strict";
import { test } from "node:test";
import { auditChannel, STRONG_PROMISE } from "../src/channel.ts";
import { DEFAULT_CONFIG } from "../src/config.ts";
import { checkProduction } from "../src/checks/production.ts";
import { citesSources, sourceContext } from "../src/checks/human.ts";
import { checkTitles, duplicateTitles, repeatedPhrase, smallTemplates } from "../src/checks/titles.ts";
import { loadSnapshot } from "../src/ingest/files.ts";
import type { ChannelReport, SignalResult } from "../src/types.ts";

const run = (name: string): ChannelReport => auditChannel(loadSnapshot(new URL(`./fixtures/calibration/${name}.json`, import.meta.url).pathname));
const signal = (r: ChannelReport, id: string): SignalResult => r.signals.find((s) => s.id === id)!;

test("titles: a repeated suffix after an emoji is caught (12 of 15)", () => {
  const s = signal(run("suffix-after-emoji"), "title-templating");
  assert.equal(s.level, "info");
  assert.equal(s.metrics!.topClusterSize, 12);
  assert.match(s.summary, /12 of 15 recent titles repeat the phrase "true crime documentary"/);
});

test("titles: a repeated segment is caught wherever it sits, in any language (12 of 15)", () => {
  const s = signal(run("repeated-segment"), "title-templating");
  assert.equal(s.level, "info");
  assert.equal(s.metrics!.topClusterSize, 12);
  assert.match(s.summary, /ejercicio de gratitud/);
});

test("titles: the same hashtags on most titles are caught (10 of 15)", () => {
  const s = signal(run("hashtag-suffix"), "title-templating");
  assert.equal(s.level, "info");
  assert.equal(s.metrics!.topClusterSize, 10);
  assert.match(s.summary, /viral fyp viralvideo/);
});

test("titles: exact duplicate titles are flagged even when they are few", () => {
  const r = run("exact-duplicate-titles");
  const s = signal(r, "title-templating");
  assert.equal(s.level, "info");
  assert.equal(s.metrics!.duplicateTitles, 5);
  assert.match(s.summary, /5 videos have exactly the same title as another one/);
  // No transcripts in this fixture: nothing fired, and the result says the scripts were not compared (#123).
  assert.equal(r.summary.rulesFlagged, 0);
  assert.equal(r.overall.notEnough, "no-scripts");
  assert.deepEqual(duplicateTitles(["A b", "a  B", "c"]), [0, 1]);
});

test("false positive guard: three or four uploads a day, hours apart, is a note and not a flag (#156)", () => {
  const s = signal(run("several-uploads-a-day"), "mass-production");
  assert.equal(s.metrics!.burstShare, 0);
  assert.equal(s.metrics!.dayBurstShare, 1);
  assert.equal(s.level, "pass");
  assert.match(s.summary, /15 of 15 videos went up 3 or more within 24 hours/);
  assert.match(s.summary, /notes only/);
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
  assert.equal(r.summary.rulesFlagged, 0);
  assert.equal(r.overall.notEnough, "no-scripts", "no transcripts in this fixture (#123)");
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

test("titles: several small templates are added together (3 pairs, 6 of 15)", () => {
  const r = run("three-small-templates");
  const s = signal(r, "title-templating");
  assert.equal(s.level, "info");
  assert.equal(s.metrics!.smallTemplates, 3);
  assert.match(s.summary, /6 of 15 recent titles fall into 3 small title templates/);
  assert.equal(s.evidence.length, 6);
  // Added-up small templates are a flag at most, even when scripts are known to repeat.
  const cfg = DEFAULT_CONFIG.thresholds.titleTemplate;
  const titles = r.signals.length ? loadSnapshot(new URL("./fixtures/calibration/three-small-templates.json", import.meta.url).pathname).videos : [];
  assert.equal(checkTitles(titles, DEFAULT_CONFIG, "fail").level, "review");
  assert.equal(smallTemplates(titles.map((v) => v.title), cfg).length, 3);
});

test("false positive guard: one or two small templates, and multi-part episodes, are not added up", () => {
  const cfg = DEFAULT_CONFIG.thresholds.titleTemplate;
  const parts = ["The Lighthouse Mystery, Part 1", "The Lighthouse Mystery, Part 2", "The Harbour Fire of 1911, Part 1", "The Harbour Fire of 1911, Part 2", "The Ferry That Ran on Sundays, Part 1", "The Ferry That Ran on Sundays, Part 2", "How We Research an Episode"];
  assert.deepEqual(smallTemplates(parts, cfg), []);
  assert.deepEqual(duplicateTitles(parts), []);
  const vids = (ts: string[]) => ts.map((title, i) => ({ id: `v${i}`, title }));
  assert.equal(checkTitles(vids(parts), DEFAULT_CONFIG).level, "pass");
  const twoPairs = ["Easy 5-Ingredient Chicken Dinner Ready in 20 Minutes", "Easy 5-Ingredient Beef Dinner Ready in 25 Minutes", "I Tried the Viral Baked Feta Pasta So You Don't Have To", "I Tried the Viral Cloud Bread So You Don't Have To", "A Rainy Sunday Stew", "Why My Bread Never Rises", "Knife Skills I Wish I Knew Earlier", "Cleaning a Cast Iron Pan", "Market Haul in January", "Three Soups From One Pot of Stock", "What I Cook When I Am Tired", "A Proper Cup of Tea", "Leftover Rice Four Ways", "Tomatoes in Winter", "My Oven Runs Hot"];
  assert.equal(checkTitles(vids(twoPairs), DEFAULT_CONFIG).level, "pass");
});

test("a strong title promise is a hint in the title finding and never changes the result", () => {
  const snap = loadSnapshot(new URL("./fixtures/calibration/control-real-sources.json", import.meta.url).pathname);
  const before = auditChannel(snap);
  snap.videos[0]!.title = "The Harbour Law They Want This BANNED";
  snap.videos[1]!.title = "This Fishing Net Was Made Illegal";
  const after = auditChannel(snap);
  const titles = (r: typeof after) => r.signals.find((s) => s.id === "title-templating")!;
  assert.match(titles(after).summary, /2 of 15 recent titles make a strong promise/);
  assert.doesNotMatch(titles(before).summary, /strong promise/);
  assert.equal(after.overall.verdict, before.overall.verdict);
  assert.equal(titles(after).level, titles(before).level);
  assert.equal(STRONG_PROMISE.test("Why Is the Sea Salty?"), false);
});

test("false positive guard: the same short description on every video, at a normal pace, is a note and not a flag (#156)", () => {
  const boiler = "Subscribe for more!\nLike and share.\n#facts";
  const vids = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, title: `Video ${i}`, description: boiler, publishedAt: new Date(Date.UTC(2026, 8, 1 + i * 7, 15)).toISOString() }));
  const s = checkProduction(vids, DEFAULT_CONFIG);
  assert.equal(s.metrics!.boilerplateDescriptionShare, 1);
  assert.equal(s.level, "pass");
  assert.equal(s.strength, 100);
  assert.match(s.summary, /100% of descriptions say nothing specific to their video/);
  assert.match(s.summary, /notes only/);
});

test("false positive guard: boilerplate and daily batches together are still notes, not a flag (#156)", () => {
  const boiler = "Subscribe for more!\nLike and share.\n#facts";
  const vids = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, title: `Video ${i}`, description: boiler, publishedAt: new Date(Date.UTC(2026, 10, 1 + Math.floor(i / 3), 8 + (i % 3) * 5)).toISOString() }));
  const s = checkProduction(vids, DEFAULT_CONFIG);
  assert.equal(s.level, "pass");
  assert.match(s.summary, /went up 3 or more within 24 hours/);
  assert.match(s.summary, /say nothing specific/);
});

test("production: real upload bursts are still flagged when the descriptions are boilerplate too (#156)", () => {
  const boiler = "Subscribe for more!\nLike and share.\n#facts";
  // Pairs of uploads 3 minutes apart: half the gaps are bursts.
  const vids = Array.from({ length: 12 }, (_, i) => ({ id: `b${i}`, title: `Video ${i}`, description: boiler, publishedAt: new Date(Date.UTC(2026, 8, 1 + Math.floor(i / 2) * 4, 12, (i % 2) * 3)).toISOString() }));
  const s = checkProduction(vids, DEFAULT_CONFIG);
  assert.ok(s.metrics!.burstShare >= 0.3);
  assert.equal(s.level, "fail");
});

test("production: five or more uploads in one day still flags at Low risk (#156)", () => {
  const vids = Array.from({ length: 10 }, (_, i) => ({ id: `d${i}`, title: `Video ${i}`, description: `A description that is specific to video number ${i} and nothing else.`, publishedAt: (i < 5 ? new Date(Date.UTC(2026, 8, 1, 6 + i * 3)) : new Date(Date.UTC(2026, 8, 1 + (i - 4) * 7, 12))).toISOString() }));
  const s = checkProduction(vids, DEFAULT_CONFIG);
  assert.equal(s.metrics!.maxUploadsPerDay, 5);
  assert.equal(s.level, "review");
});

test("sources: videos whose description was not read do not count, so a run without page reads agrees with a full run (#56)", async () => {
  const { checkHumanSignals } = await import("../src/checks/human.ts");
  // Fictional story channel: every description carries the same link to the creator's own story site.
  const desc = (i: number) => `Part ${i} of the lighthouse keeper's tale.\nRead the full story: https://tales.example/lighthouse`;
  const ids = Array.from({ length: 30 }, (_, i) => `v${String(i).padStart(10, "0")}`);
  const full = { channel: { id: "UCx", title: "Lantern Tales (fictional)" }, source: "file" as const, videos: ids.map((id, i) => ({ id, title: `Tale ${i}`, description: desc(i) })) };
  // Without page reads only the newest videos come with a description; the rest were never read.
  const partial = { ...full, videos: full.videos.map((v, i) => (i < 10 ? v : { id: v.id, title: v.title })) };
  const a = checkHumanSignals(full);
  const b = checkHumanSignals(partial);
  assert.equal(a.metrics!.sourceCitingShare, 0);
  assert.equal(b.metrics!.sourceCitingShare, 0);
  assert.match(b.summary, /0 of 10 descriptions/);
  assert.equal(b.metrics!.descriptionsRead, 10);
});
