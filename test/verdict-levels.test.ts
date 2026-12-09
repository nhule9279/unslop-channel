// Spec tests for the result wording (#107, design/specs/2026-12-08-verdict-levels.md): No flags / Needs fixing /
// Not enough data overall, High risk or Low risk on each finding that fired.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { auditChannel } from "../src/channel.ts";
import { DEFAULT_CONFIG } from "../src/config.ts";
import { gateCut, type CutManifest } from "../src/gate/cut.ts";
import { checkDraft, loadDraftFiles } from "../src/gate/draft.ts";
import { buildGateReport } from "../src/gate/index.ts";
import { LANGS, PROMISE_WORDS, translator, type MsgKey } from "../src/i18n.ts";
import { en } from "../src/messages/en.ts";
import { channelReportMarkdown, draftReportMarkdown, gateReportMarkdown } from "../src/report.ts";
import { headline, renderChannelHtml } from "../src/report-html.ts";
import { renderDraftHtml } from "../src/report-draft-html.ts";
import type { ChannelReport, ChannelSnapshot, DraftReport, GateCheck, GateReport } from "../src/types.ts";

const root = (p: string) => new URL(`../${p}`, import.meta.url).pathname;
const snap = (name: string) => JSON.parse(readFileSync(root(`examples/channels/${name}`), "utf8")) as ChannelSnapshot;
const CLI = root("src/cli.ts");

interface Case { id: string; kind: "channel" | "cut"; snapshot?: ChannelSnapshot; manifest?: CutManifest }
function golden(): Case[] {
  return ["allowed", "not-allowed"].flatMap((g) => {
    const dir = root(`golden/${g}/`);
    return readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(dir + f, "utf8")) as Case);
  });
}

/** Every report the golden set and the examples produce. */
function reports(): (ChannelReport | GateReport | DraftReport)[] {
  const out: (ChannelReport | GateReport | DraftReport)[] = [];
  for (const c of golden()) out.push(c.kind === "channel" ? auditChannel(c.snapshot!) : buildGateReport("cut", c.id, gateCut(c.manifest!, DEFAULT_CONFIG)));
  for (const f of readdirSync(root("examples/channels/")).filter((x) => x.endsWith(".json"))) out.push(auditChannel(snap(f)));
  for (const d of readdirSync(root("examples/drafts/"))) out.push(checkDraft(loadDraftFiles(root(`examples/drafts/${d}`), { reason: "test" }), DEFAULT_CONFIG));
  return out;
}

const check = (id: string, status: GateCheck["status"]): GateCheck => ({ id: `script.${id}`, title: `Rule ${id}`, kind: "measured", status, message: `${id} fired`, fix: `Fix ${id}.`, evidence: [] });
/** One high-risk and two low-risk findings, the high one listed last. */
const mixed = () => buildGateReport("script", "mixed", [check("a", "warn"), check("b", "warn"), check("c", "block"), check("d", "pass")]);

// Spec test 2.
test("severity follows the level one to one: fail or block is high, review or warn is low, nothing else has one", () => {
  for (const r of reports()) {
    const items = "signals" in r ? r.signals.map((s) => [s.level, s.severity, s.verdict] as const) : r.checks.map((c) => [c.status, c.severity, c.verdict] as const);
    for (const [level, severity, verdict] of items) {
      const want = level === "fail" || level === "block" ? "high" : level === "review" || level === "warn" ? "low" : undefined;
      assert.equal(severity, want, `${level} in ${"channel" in r ? r.channel.title : r.draft}`);
      if (want) assert.equal(verdict, want === "high" ? "High risk" : "Low risk");
    }
    const fired = items.filter(([, s]) => s);
    if ("summary" in r && "rulesMeasured" in r.summary) {
      for (const f of r.summary.flagged) assert.equal(f.severity, f.result === "High risk" ? "high" : "low");
      assert.equal(r.counts.high + r.counts.low, r.summary.rulesFlagged);
    } else assert.deepEqual(r.counts, { high: fired.filter(([, s]) => s === "high").length, low: fired.filter(([, s]) => s === "low").length });
  }
});

// Spec test 3.
test("only calibrated code rules are high risk: rules capped below it and reviewer judgments never are", () => {
  const capped = new Set(["thumbnail-similarity", "visual-reuse", "still-frames", "viewer-complaints", "human-signals"]);
  for (const r of reports()) {
    if ("signals" in r) for (const s of r.signals) if (capped.has(s.id)) assert.notEqual(s.severity, "high", s.id);
    for (const j of r.judgments ?? []) assert.ok(!("severity" in j));
  }
  // A reviewer's "No" can ask for a fix but carries no severity and is never counted as high risk.
  const g = buildGateReport("script", "x", [check("a", "pass")], [{ id: "script-rewritten", verdict: "fail", note: "Reads like the last one." }]);
  assert.equal(g.verdict, "Needs fixing");
  assert.deepEqual(g.counts, { high: 0, low: 0 });
  for (const f of g.topFixes) assert.equal(f.severity, undefined);
  // Captions read from YouTube cap script repetition at low risk.
  const base = snap("templated-channel.json");
  const fetched = auditChannel({ ...base, videos: base.videos.map((v) => ({ ...v, transcriptSource: "captions" as const })) });
  assert.equal(fetched.signals.find((s) => s.id === "script-repetition")!.severity, "low");
});

// Spec test 4.
test("headline counts high risk first, the Fix first line names the high-risk finding, and the fix list leads with it", () => {
  const r = mixed();
  assert.deepEqual(r.counts, { high: 1, low: 2 });
  assert.deepEqual(r.topFixes.map((f) => [f.signalId, f.severity]), [["script.c", "high"], ["script.a", "low"], ["script.b", "low"]]);
  const md = gateReportMarkdown(r);
  assert.match(md, /\*\*Needs fixing · 1 high risk, 2 low risk\*\*/);
  assert.match(md, /\nFix first: Rule c\n/);
  assert.match(md, /1\. \*\*Rule c\*\* \(High risk, measured\)/);
  // The channel report: the same headline in Markdown, on the page and on the share card, and the new Fix first line.
  const ch = auditChannel(snap("templated-channel.json"));
  assert.equal(headline(ch), "Needs fixing · 1 high risk, 3 low risk");
  assert.match(channelReportMarkdown(ch), /\*\*Needs fixing · 1 high risk, 3 low risk\*\*[^\n]*\n\nFix first: Mass-produced uploads\n/);
  const html = renderChannelHtml(ch, { date: "2026-01-01" });
  assert.match(html, /<h1>Needs fixing<span class="cnt">1 high risk, 3 low risk<\/span><\/h1><p class="first">Fix first: Mass-produced uploads<\/p>/);
  assert.match(html, /"headline":"Needs fixing · 1 high risk, 3 low risk"/);
  // The draft report leads with its first fix in the same words.
  const slop = checkDraft(loadDraftFiles(root("examples/drafts/slop-draft"), { reason: "test" }), DEFAULT_CONFIG);
  assert.match(draftReportMarkdown(slop), /\*\*Needs fixing · \d+ high risk, \d+ low risk\*\* · Fix first: /);
  assert.match(renderDraftHtml(slop, { date: "2026-01-01" }), />Needs fixing · \d+ high risk, \d+ low risk<\/span><br>Fix first: /);
});

// Spec test 5.
test("Not enough data for too few videos or a partial read with nothing fired; one rule not measured stays No flags", () => {
  const base = snap("original-channel.json");
  const few = auditChannel({ ...base, videos: base.videos.slice(0, 3) });
  assert.equal(few.verdict, "Not enough data");
  assert.match(headline(few), /^Not enough data: too few videos/);
  const partial = auditChannel({ ...base, incomplete: ["comments: YouTube showed a consent or verification page."] });
  assert.equal(partial.verdict, "Not enough data");
  assert.match(headline(partial), /^Not enough data: part of the check could not be read/);
  const clean = auditChannel(base);
  assert.ok(clean.signals.some((s) => s.level === "skipped"), "the original example has a rule not measured");
  assert.equal(clean.verdict, "No flags");
  assert.deepEqual(clean.counts, { high: 0, low: 0 });
});

// Spec test 5b (#123): script repetition is the strongest signal, so with no usable transcripts nothing reads as "No flags".
test("Not enough data when no transcripts could be compared and nothing fired; a finding still stands", () => {
  const base = snap("original-channel.json");
  const noScripts = auditChannel({ ...base, videos: base.videos.map(({ transcript: _t, transcriptCues: _c, transcriptSource: _s, ...v }) => v) });
  assert.equal(noScripts.signals.find((s) => s.id === "script-repetition")?.level, "skipped");
  assert.equal(noScripts.verdict, "Not enough data");
  assert.equal(noScripts.partial, undefined);
  assert.match(noScripts.overall.summary, /transcripts/i);
  assert.match(headline(noScripts), /^Not enough data: no transcripts to compare/);
  assert.match(headline(noScripts, translator("vi").t), /^Chưa đủ dữ liệu: /);
  // A problem found without transcripts is still reported as found.
  const t = snap("templated-channel.json");
  const flagged = auditChannel({ ...t, videos: t.videos.map(({ transcript: _t, transcriptCues: _c, transcriptSource: _s, ...v }) => v) });
  assert.equal(flagged.signals.find((s) => s.id === "script-repetition")?.level, "skipped");
  assert.equal(flagged.verdict, "Needs fixing");
});

// Spec test 6.
test("--exit-code keeps its numbers: 0 No flags, 0 Not enough data, 1 low risk only, 2 any high risk", () => {
  const run = (...args: string[]) => spawnSync(process.execPath, [CLI, ...args, "--exit-code", "--format", "json"], { encoding: "utf8", timeout: 30000 }).status;
  const tmp = mkdtempSync(join(tmpdir(), "unslop-verdict-levels-"));
  assert.equal(run("check", "--from", root("examples/channels/original-channel.json")), 0);
  assert.equal(run("check", "--from", root("examples/channels/templated-channel.json")), 2);
  const s = snap("templated-channel.json");
  writeFileSync(join(tmp, "few.json"), JSON.stringify({ ...s, videos: s.videos.slice(0, 3) }));
  assert.equal(run("check", "--from", join(tmp, "few.json")), 0);
  // Low risk only: a fictional script whose one finding is stock phrases.
  mkdirSync(join(tmp, "draft"));
  writeFileSync(join(tmp, "draft", "script.md"), "# The old harbour\n\nLet us delve into the rich tapestry of the old harbour, a testament to the families who fished there. The first pier came before the town hall. The lighthouse keeper kept a daily log. Storms moved the sandbar twice. Each family kept its own boat shed, and the sheds still stand along the water today. Buckle up. People still walk the pier at dawn to watch the boats go out.\n");
  assert.equal(run("check", join(tmp, "draft"), "--no-search", "--no-cache"), 1);
  rmSync(tmp, { recursive: true, force: true });
});

// Spec test 7.
test("low risk is never framed as safe: a report with only low-risk findings reads Needs fixing and lists each fix", () => {
  const r = buildGateReport("script", "low", [check("a", "warn"), check("b", "warn")]);
  assert.equal(r.verdict, "Needs fixing");
  assert.deepEqual(r.counts, { high: 0, low: 2 });
  const md = gateReportMarkdown(r);
  assert.match(md, /\*\*Needs fixing · 2 low risk\*\*/);
  for (const id of ["a", "b"]) assert.match(md, new RegExp(`\\*\\*Rule ${id}\\*\\* \\(Low risk, measured\\): Fix ${id}\\.`));
  assert.doesNotMatch(md, PROMISE_WORDS.en);
  assert.doesNotMatch(md, /\b(safe|optional|ignore)\b/i);
});

// Spec test 8.
test("no Stop and no Fix first verdict is left in any report, help text, catalog entry or skill", () => {
  // Verdict positions only: a video title may well start with "Stop".
  const STOP = /\*\*(Stop|Fix first)\b|\| (Stop|Fix first) \||\((Stop|Fix first),|>(Stop|Fix first)<|\b(Stop|Fix first): |: (Stop|Fix first)\n/;
  for (const r of reports()) {
    const text = "signals" in r ? channelReportMarkdown(r) + renderChannelHtml(r, { date: "2026-01-01" }) : "stages" in r ? draftReportMarkdown(r) + renderDraftHtml(r, { date: "2026-01-01" }) : gateReportMarkdown(r);
    assert.doesNotMatch(text.replace(/Fix first: [A-Z]/g, ""), STOP);
    assert.doesNotMatch(JSON.stringify(r), /"(Stop|Fix first)"/);
  }
  for (const lang of LANGS) {
    const { t } = translator(lang);
    for (const k of Object.keys(en) as MsgKey[]) if (k !== "result.fixFirstLine" && k !== "report.fixFirst" && k !== "chip.fail") assert.doesNotMatch(t(k), /\bStop\b|\bFix first\b/, `${lang} ${k}`);
  }
  const help = spawnSync(process.execPath, [CLI, "--help"], { encoding: "utf8" }).stdout;
  assert.match(help, /Needs fixing/);
  assert.doesNotMatch(help, /\bStop\b|Fix first/);
  for (const f of ["skills/channel-check/SKILL.md", "skills/video-gate/SKILL.md"]) assert.doesNotMatch(readFileSync(root(f), "utf8"), /\bStop\b|\bFix first\b(?!:)/, f);
});
