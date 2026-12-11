import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { auditChannel, auditChannelInternal } from "../src/channel.ts";
import { resolveConfig, DEFAULT_CONFIG } from "../src/config.ts";
import { checkPersona } from "../src/checks/persona.ts";
import { checkProduction } from "../src/checks/production.ts";
import { loadSnapshot } from "../src/ingest/files.ts";
import { render } from "../src/report.ts";
import type { Video } from "../src/types.ts";

const snap = (file: string) => loadSnapshot(new URL(`../examples/channels/${file}`, import.meta.url).pathname);

test("the templated example channel fails with three ranked fixes", () => {
  const r = auditChannel(snap("templated-channel.json"));
  assert.equal(r.overall.level, "fail");
  assert.equal(r.topFixes.length, 3);
  assert.deepEqual(r.topFixes.map((f) => f.rank), [1, 2, 3]);
  assert.ok(r.topFixes.every((f) => f.evidence.length > 0));
});

test("the original example channel passes with nothing to fix", () => {
  const r = auditChannel(snap("original-channel.json"));
  assert.equal(r.overall.level, "pass");
  assert.equal(r.topFixes.length, 0);
  assert.equal(r.summary.rulesFlagged, 0);
});

test("only rules backed by calibration or taken from the policy text are High risk; the others stay flagged at Low risk", () => {
  const files = ["owner-transcripts", "captions"] as const;
  const base = snap("templated-channel.json");
  for (const source of files) {
    const r = auditChannel({ ...base, videos: base.videos.map((v) => ({ ...v, transcriptSource: source === "captions" ? ("captions" as const) : ("file" as const) })) });
    for (const s of r.signals.filter((x) => x.severity === "high")) assert.ok(s.calibration === "backed" || s.calibration === "policy-rule", `${s.id} is High risk with calibration ${s.calibration}`);
    for (const id of ["script-repetition", "title-templating"]) {
      const s = r.signals.find((x) => x.id === id)!;
      assert.equal(s.severity, "low", `${id} from ${source}`);
      assert.equal(s.level, "review", `${id} stays flagged`);
    }
    assert.equal(r.signals.find((x) => x.id === "mass-production")!.severity, "high");
  }
});

test("the result is set by the most serious rule, not an average", () => {
  const { report, strengths } = auditChannelInternal(snap("templated-channel.json"));
  const high = report.signals.filter((s) => s.level === "fail").map((s) => s.id);
  const weakest = Object.entries(strengths).filter((e): e is [string, number] => e[1] !== null && high.includes(e[0])).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))[0]!;
  assert.equal(report.overall.worstSignal, weakest[0]);
  assert.equal(report.overall.level, "fail");
});

test("no score reaches the user: report, JSON and Markdown carry no 0-100 number", () => {
  for (const f of ["templated-channel.json", "original-channel.json"]) {
    const r = auditChannel(snap(f));
    const json = render(r, "json");
    assert.doesNotMatch(json, /"(score|scoreLabel|strength|judgments)"/);
    for (const out of [json, render(r, "md"), render(r, "html")]) assert.doesNotMatch(out, /\/100|policy alignment|Unslop estimate/i);
  }
});

test("every measured rule says how far calibration backs it, and still frames are information only", () => {
  const r = auditChannel(snap("templated-channel.json"));
  assert.equal(r.signals.find((s) => s.id === "mass-production")!.calibration, "backed");
  assert.equal(r.signals.find((s) => s.id === "script-repetition")!.calibration, "not-yet");
  assert.equal(r.signals.find((s) => s.id === "sensitive-persona")!.calibration, "policy-rule");
  const frames = Array.from({ length: 30 }, (_, k) => (k % 2 ? "0f0f0f0f0f0f0f0f" : "f0f0f0f0f0f0f0f0"));
  const withFrames = auditChannel({ channel: { id: "x", title: "F" }, source: "file", videos: plain(6).map((v) => ({ ...v, frames: { intervalSeconds: 5, hashes: frames } })) });
  const still = withFrames.signals.find((s) => s.id === "still-frames")!;
  assert.equal(still.level, "info");
  assert.equal(still.calibration, "being-calibrated");
  assert.match(still.summary, /it does not change the result/);
  assert.ok(!withFrames.summary.flagged.some((f) => f.rule === "still-frames"));
});

test("the summary for agents names the verdict, the flagged rules with links and the fixes", () => {
  const r = auditChannel(snap("templated-channel.json"));
  assert.equal(r.summary.verdict, "Needs fixing");
  assert.ok(r.summary.counts.high > 0);
  assert.ok(r.summary.rulesFlagged >= 3 && r.summary.rulesFlagged <= r.summary.rulesMeasured);
  assert.deepEqual(r.summary.fixes.length, 3);
  assert.ok(r.summary.flagged.every((f) => f.evidence.length > 0 && f.evidence.length <= 3));
  assert.equal(r.summary.read.transcripts, 12);
});

test("the same input always gives the same report", () => {
  const a = JSON.stringify(auditChannel(snap("templated-channel.json")));
  const b = JSON.stringify(auditChannel(snap("templated-channel.json")));
  assert.equal(a, b);
});

test("without transcripts, a templated-title channel is review at worst from titles", () => {
  const s = snap("templated-channel.json");
  const noBursts = s.videos.map((v, i) => ({ ...v, transcript: undefined, description: `About ${v.title}, with notes ${i} on what we cover here.`, publishedAt: new Date(Date.UTC(2026, 0, 1 + i * 7)).toISOString() }));
  const r = auditChannel({ ...s, videos: noBursts });
  assert.equal(r.overall.level, "review");
  assert.ok(r.limits.some((l) => /No transcripts/.test(l)));
});

test("the channel check reports only what code measures: no judgment items, and --judgments is refused", () => {
  const r = auditChannel(snap("original-channel.json"), DEFAULT_CONFIG);
  assert.equal("judgments" in r, false);
  assert.doesNotMatch(render(r, "md"), /Judgment|not answered/i);
  const cli = spawnSync(process.execPath, [new URL("../src/cli.ts", import.meta.url).pathname, "check", "--from", new URL("../examples/channels/original-channel.json", import.meta.url).pathname, "--judgments", "x.json"], { encoding: "utf8" });
  assert.equal(cli.status, 3);
  assert.match(cli.stderr, /video gate only/);
});

test("false positive guard: uniform video length alone does not lower the score", () => {
  const videos: Video[] = Array.from({ length: 8 }, (_, i) => ({ id: `v${i}`, title: `Episode about thing ${i}`, durationSeconds: 500, description: `A specific description for episode ${i} that explains what is covered.`, publishedAt: new Date(Date.UTC(2026, 0, 1 + i * 7)).toISOString() }));
  const r = checkProduction(videos, DEFAULT_CONFIG);
  assert.equal(r.level, "pass");
  assert.equal(r.metrics.durationVariation, 0);
});

test("expert persona: flagged on sensitive topics, not on quoting or neutral topics", () => {
  const hit = checkPersona([{ id: "a", title: "As a doctor, here is the cure for diabetes" }], DEFAULT_CONFIG);
  assert.notEqual(hit.level, "pass");
  const neutral = checkPersona([{ id: "a", title: "Why Do Octopuses Have Three Hearts?", description: "A doctor of marine biology helped us." }], DEFAULT_CONFIG);
  assert.equal(neutral.level, "pass");
  const real = checkPersona([{ id: "a", title: "As a doctor, here is the cure for diabetes" }], resolveConfig({ channel: { hostIsCredentialedHuman: true } }));
  assert.equal(real.level, "info");
});

test("expert persona: someone's job told in a story is not the narrator posing as an expert (#72)", () => {
  // Fictional lines shaped like the false positives on monetized channels in the 0.6.1 calibration runs.
  const story = [
    "Her mother moved to the city to train as a nurse and left her son with his grandparents. Years later she was diagnosed with cancer.",
    "The ship's doctor matters more now, because his role in the story as a doctor could be the cure for the captain.",
    "The system grants him points for acting as a therapist, then he finds the treatment the elder needs.",
    "Like almost every princess of her time she trained as a nurse; after the war she lost custody of her son.",
    "She worked as a nurse at this hospital and had managed to book a check-up before the diagnosis.",
    "Take your medication as your doctor directed, usually before breakfast.",
    "The judge is not acting as an attorney here; he simply enters a plea in the court case.",
  ];
  for (const text of story) {
    const r = checkPersona([{ id: "a", title: "A story", transcript: text }], DEFAULT_CONFIG);
    assert.equal(r.level, "pass", text);
  }
  // The narrator claiming the role is still found, at the start of a sentence or a clause.
  for (const text of [
    "Most of you are wrong about knee pain. As a doctor, I need to tell you the truth about this treatment.",
    "People accept fatigue as the price of aging. But as a doctor, I see something different in my diabetes patients.",
    "Welcome back. As your financial advisor, here is where to put your retirement savings.",
  ]) {
    const r = checkPersona([{ id: "a", title: "Episode", transcript: text }], DEFAULT_CONFIG);
    assert.notEqual(r.level, "pass", text);
  }
});

test("reports render as markdown, json and html and never promise an outcome", () => {
  const r = auditChannel(snap("templated-channel.json"));
  const md = render(r, "md");
  assert.match(md, /## Fix these first/);
  assert.match(md, /Not affiliated with YouTube/);
  assert.doesNotMatch(md, /safe from|probability|\bPASS\b/i);
  assert.match(md, /\*\*Needs fixing · \d+ high risk/);
  assert.match(md, /12 of 12 recent titles/);
  assert.match(md, /measured rules flagged/);
  assert.match(md, /Backed by calibration/);
  const ok = render(auditChannel(snap("original-channel.json")), "md");
  assert.match(ok, /\*\*No flags\*\*/);
  assert.match(ok, /not a guarantee/);
  assert.equal(JSON.parse(render(r, "json")).overall.level, "fail");
  assert.match(render(r, "html"), /^<!DOCTYPE html>/);
});

test("unknown config keys are rejected", () => {
  assert.throws(() => resolveConfig({ threshholds: {} }), /Unknown config key/);
  assert.equal(resolveConfig({ thresholds: { titleTemplate: { reviewShare: 0.5 } } }).thresholds.titleTemplate.failShare, 0.7);
});

test("the sample follows what reviewers look at: newest plus most viewed", () => {
  const videos: Video[] = Array.from({ length: 40 }, (_, i) => ({ id: `v${String(i).padStart(2, "0")}`, title: `A distinct subject number ${i} explored`, views: i === 39 ? 999999 : i, publishedAt: new Date(Date.UTC(2026, 0, 40 - i)).toISOString() }));
  const r = auditChannel({ channel: { id: "x", title: "x" }, source: "file", videos }, resolveConfig({ recentVideos: 5, mostViewedVideos: 2 }));
  assert.equal(r.videosAnalyzed, 7);
  assert.ok(r.limits.some((l) => /most viewed/.test(l)));
  assert.ok(r.limits.some((l) => /no numeric thresholds/.test(l)));
});

test("policy areas use YouTube's current headings", () => {
  const r = auditChannel(snap("original-channel.json"));
  const areas = r.signals.map((x) => x.policyArea).join(" | ");
  assert.doesNotMatch(areas, /Inauthentic/);
  assert.match(areas, /Generic or Repetitive Content/);
});

const plain = (n: number, title = (i: number) => `A different subject number ${i} explained`): Video[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${String(i).padStart(10, "0")}`, title: title(i), description: `What episode ${i} covers and where its facts come from, in its own words.`, publishedAt: new Date(Date.UTC(2026, 0, 1 + i * 7)).toISOString() }));

test("a channel with no videos, or fewer than five, gets no verdict", () => {
  for (const n of [0, 1, 4]) {
    const r = auditChannel({ channel: { id: "x", title: "Tiny" }, source: "file", videos: plain(n) });
    assert.equal(r.overall.level, "skipped", `${n} videos`);
    assert.equal(r.overall.verdict, "Not enough data");
    assert.equal(r.summary.rulesMeasured, 0);
    assert.match(r.overall.summary, /Not enough data/);
    assert.match(r.limits[0]!, /Not enough data/);
  }
  // Five videos are enough; what is missing then is only the transcripts (#123).
  assert.equal(auditChannel({ channel: { id: "x", title: "Small" }, source: "file", videos: plain(5) }).overall.notEnough, "no-scripts");
});

test("one weak signal alone is a note and does not set the result; two weak signals together do", () => {
  const titled = plain(12, (i) => `Top ${i + 3} Facts About Planet Number ${i}`);
  const alone = auditChannel({ channel: { id: "x", title: "T" }, source: "file", videos: titled });
  const t = alone.signals.find((s) => s.id === "title-templating")!;
  assert.equal(t.level, "info");
  assert.match(t.summary, /On its own this is a note/);
  assert.equal(alone.summary.rulesFlagged, 0);
  assert.equal(alone.overall.notEnough, "no-scripts");
  assert.match(alone.overall.summary, /One note to read: same title pattern/);
  // The same titles with thumbnails that are all one picture: two weak signals agree, so the result is Needs fixing, with low risk only.
  const both = auditChannel({ channel: { id: "x", title: "T" }, source: "file", videos: titled.map((v) => ({ ...v, thumbnailHash: "00ff00ff00ff00ff" })) });
  assert.equal(both.signals.find((s) => s.id === "title-templating")!.level, "review");
  assert.equal(both.overall.level, "review");
});

test("the CLI exits 0 on a finished run whatever the result, and only reports the result as an exit code with --exit-code", () => {
  const cli = new URL("../src/cli.ts", import.meta.url).pathname;
  const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" }).status;
  const stop = new URL("../examples/channels/templated-channel.json", import.meta.url).pathname;
  const clean = new URL("../examples/channels/original-channel.json", import.meta.url).pathname;
  assert.equal(run("check", "--from", stop), 0);
  assert.equal(run("check", "--from", stop, "--exit-code"), 2);
  assert.equal(run("check", "--from", clean, "--exit-code"), 0);
  assert.equal(run("check", "--from", "/no/such/file.json"), 3);
});

test("a saved snapshot keeps what YouTube blocked, so checking it later is still partial (#44)", async () => {
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const file = join(mkdtempSync(join(tmpdir(), "unslop-snap-")), "partial.json");
  writeFileSync(file, JSON.stringify({ ...snap("original-channel.json"), incomplete: ["the upload history: YouTube answered HTTP 429."] }));
  const report = auditChannel(loadSnapshot(file));
  assert.equal(report.partial, true);
  assert.equal(report.verdict, "Not enough data");
  assert.match(render(report, "md"), /> \*\*Partial check:\*\*/);
  assert.match(render(report, "html"), /Partial check/);
});

// Still frames (#71): invented frame hashes, 36 different pictures held 10 s each.
function frameHash(seed: number): string {
  let x = (seed + 1) * 2654435761;
  let out = "";
  for (let i = 0; i < 16; i++) {
    x = (Math.imul(x ^ (x >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    out += (x & 15).toString(16);
  }
  return out;
}
const slideFrames = (v: number) => ({ intervalSeconds: 2, hashes: Array.from({ length: 200 }, (_, k) => frameHash(v * 1000 + Math.floor(k / 5))) });

const SCORED = resolveConfig({ thresholds: { stillFrames: { scored: true } } });

test("still frames are Info by default and never change the result (#71)", () => {
  const base = snap("templated-channel.json");
  const withFrames = { ...base, videos: base.videos.map((v, i) => ({ ...v, frames: slideFrames(i) })) };
  const s = auditChannel(withFrames).signals.find((x) => x.id === "still-frames")!;
  assert.equal(s.level, "info");
  assert.equal(auditChannel(withFrames).verdict, auditChannel(base).verdict);
});

test("with scoring on, still frames standing alone are a note and leave the result at No flags; music is Info (#71)", () => {
  const base = snap("original-channel.json");
  const slides = { ...base, videos: base.videos.map((v, i) => ({ ...v, frames: slideFrames(i) })) };
  const r = auditChannel(slides, SCORED);
  const s = r.signals.find((x) => x.id === "still-frames")!;
  assert.equal(s.level, "info");
  assert.match(s.summary, /On its own this is a note: it does not change the result\./);
  assert.equal(r.verdict, "No flags");
  const music = auditChannel(slides, resolveConfig({ channel: { genre: "music" }, thresholds: { stillFrames: { scored: true } } }));
  assert.equal(music.signals.find((x) => x.id === "still-frames")!.level, "info");
  assert.match(music.signals.find((x) => x.id === "still-frames")!.summary, /not used for music channels/);
});

test("with scoring on, still frames corroborated by repeating scripts count, and never reach High risk (#71)", () => {
  const base = snap("templated-channel.json");
  const r = auditChannel({ ...base, videos: base.videos.map((v, i) => ({ ...v, frames: slideFrames(i) })) }, SCORED);
  const s = r.signals.find((x) => x.id === "still-frames")!;
  assert.equal(s.level, "review");
  assert.equal(s.verdict, "Low risk");
  assert.equal(s.severity, "low");
  assert.ok(r.topFixes.length <= 3);
});
