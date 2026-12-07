import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { auditChannel } from "../src/channel.ts";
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
  assert.equal(r.overall.score, 100);
  assert.equal(r.topFixes.length, 0);
});

test("the overall score is the worst signal, not an average", () => {
  const r = auditChannel(snap("templated-channel.json"));
  const scores = r.signals.map((s) => s.score).filter((s): s is number => s !== null);
  assert.equal(r.overall.score, Math.min(...scores));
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

test("a reviewer verdict is shown as judgment and can raise a review, never a fail", () => {
  const r = auditChannel(snap("original-channel.json"), DEFAULT_CONFIG, [{ id: "information-novelty", verdict: "fail", note: "Three newest videos restate the top results.", assessor: "independent reviewer", evidence: [{ ref: "orig0000007", label: "newest" }] }]);
  assert.equal(r.overall.level, "review");
  assert.equal(r.overall.score, 100);
  assert.equal(r.topFixes[0]!.kind, "judgment");
  assert.throws(() => auditChannel(snap("original-channel.json"), DEFAULT_CONFIG, [{ id: "nope", verdict: "pass", note: "" }]), /Unknown judgment id/);
  assert.throws(() => auditChannel(snap("original-channel.json"), DEFAULT_CONFIG, [{ id: "reused-content", verdict: "fail", note: "x", evidence: [{ ref: "made-up-id", label: "x" }] }]), /not one of the videos/);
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

test("reports render as markdown, json and html and never promise an outcome", () => {
  const r = auditChannel(snap("templated-channel.json"));
  const md = render(r, "md");
  assert.match(md, /## Fix these first/);
  assert.match(md, /Not affiliated with YouTube/);
  assert.doesNotMatch(md, /safe from|probability|\bPASS\b/i);
  assert.match(md, /\*\*Stop\*\*/);
  assert.match(md, /12 of 12 recent titles/);
  assert.match(md, /Unslop estimate, not YouTube data/);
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
  const areas = [...r.signals, ...r.judgments].map((x) => x.policyArea).join(" | ");
  assert.doesNotMatch(areas, /Inauthentic/);
  assert.match(areas, /Generic or Repetitive Content/);
  assert.match(areas, /Unsatisfying or Off-putting Content/);
});

const plain = (n: number, title = (i: number) => `A different subject number ${i} explained`): Video[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${String(i).padStart(10, "0")}`, title: title(i), description: `What episode ${i} covers and where its facts come from, in its own words.`, publishedAt: new Date(Date.UTC(2026, 0, 1 + i * 7)).toISOString() }));

test("a channel with no videos, or fewer than five, gets no verdict and no score", () => {
  for (const n of [0, 1, 4]) {
    const r = auditChannel({ channel: { id: "x", title: "Tiny" }, source: "file", videos: plain(n) });
    assert.equal(r.overall.level, "skipped", `${n} videos`);
    assert.equal(r.overall.verdict, "Not measured");
    assert.equal(r.overall.score, null);
    assert.match(r.overall.summary, /Not enough data/);
    assert.match(r.limits[0]!, /Not enough data/);
  }
  assert.equal(auditChannel({ channel: { id: "x", title: "Small" }, source: "file", videos: plain(5) }).overall.level, "pass");
});

test("one weak signal alone is a note and does not set the result; two weak signals together do", () => {
  const titled = plain(12, (i) => `Top ${i + 3} Facts About Planet Number ${i}`);
  const alone = auditChannel({ channel: { id: "x", title: "T" }, source: "file", videos: titled });
  const t = alone.signals.find((s) => s.id === "title-templating")!;
  assert.equal(t.level, "info");
  assert.match(t.summary, /On its own this is a note/);
  assert.equal(alone.overall.level, "pass");
  assert.equal(alone.overall.score, 100);
  assert.match(alone.overall.summary, /One note to read: title templating/);
  // The same titles with thumbnails that are all one picture: two weak signals agree, so the result is Fix first.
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
  assert.equal(report.verdict, "Not measured");
  assert.match(render(report, "md"), /> \*\*Partial check:\*\*/);
  assert.match(render(report, "html"), /Partial check/);
});
