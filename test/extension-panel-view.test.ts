/**
 * The side panel shows the result as a verdict block, one row per rule and the fixes,
 * built from the stored report JSON with every text escaped.
 */
import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { auditChannel, configurePlatform, render } from "../src/core.ts";
import type { ChannelSnapshot } from "../src/types.ts";
import { levelClass, parseChannelReport, progressStep, resultHtml, verdictField } from "../extension/panel-view.ts";

configurePlatform({});

async function reportJson(file: string, edit?: (s: ChannelSnapshot) => void): Promise<string> {
  const snapshot: ChannelSnapshot = JSON.parse(readFileSync(`examples/channels/${file}`, "utf-8"));
  edit?.(snapshot);
  return render(await auditChannel(snapshot), "json");
}

test("a channel that needs fixing shows the result, the count, Fix first and every rule", async () => {
  const report = parseChannelReport(await reportJson("templated-channel.json"));
  assert.ok(report);
  const html = resultHtml(report);
  assert.match(html, /data-v="fail"/);
  assert.match(html, /<h2>Needs fixing<\/h2>/);
  assert.match(html, new RegExp(`<b>${report.summary.rulesFlagged}</b><span>of ${report.summary.rulesMeasured} measured rules flagged`));
  assert.match(html, /Fix first: /);
  for (const s of report.signals) assert.ok(html.includes(s.title), `row for ${s.title}`);
  assert.match(html, /Backed by calibration/, "each rule shows its calibration label");
  assert.match(html, /class="rule h"/);
  assert.match(html, /href="https:\/\/youtu\.be\/tmpl\d+"/);
});

test("a channel with no flags has no Fix first line and no fix list", async () => {
  const report = parseChannelReport(await reportJson("original-channel.json"));
  assert.ok(report);
  const html = resultHtml(report);
  assert.match(html, /data-v="pass"/);
  assert.doesNotMatch(html, /class="big"/);
  assert.doesNotMatch(html, /Fix first/);
  assert.doesNotMatch(html, /Fix these first/);
});

test("channel names and titles are escaped", async () => {
  const report = parseChannelReport(await reportJson("templated-channel.json", (s) => {
    s.channel.title = `<img src=x onerror="alert(1)">`;
  }));
  assert.ok(report);
  const html = resultHtml(report);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
});

test("anything that is not a channel report falls back to the Markdown text", () => {
  assert.equal(parseChannelReport("not json"), undefined);
  assert.equal(parseChannelReport("{}"), undefined);
  assert.equal(parseChannelReport(JSON.stringify({ type: "draft-check" })), undefined);
});

test("rule colors and the verdict block follow the report's levels", () => {
  assert.equal(levelClass("fail"), "h");
  assert.equal(levelClass("review"), "l");
  assert.equal(levelClass("pass"), "ok");
  assert.equal(levelClass("skipped"), "n");
  assert.equal(levelClass("info"), "n");
  assert.equal(verdictField("info"), "pass");
  assert.equal(verdictField("skipped"), "skipped");
});

test("progress messages map to the three steps, with the transcript count", () => {
  assert.deepStrictEqual(progressStep("Fetching channel data..."), { step: "data" });
  assert.deepStrictEqual(progressStep("Reading transcripts (opens each video in a background tab)"), { step: "transcripts" });
  assert.deepStrictEqual(progressStep("Reading transcripts: 3 of 12 (opens each video in a background tab)"), { step: "transcripts", done: 3, total: 12 });
  assert.deepStrictEqual(progressStep("Analyzing..."), { step: "analyzing" });
});

test("flagged rules come first, high risk before low risk", async () => {
  const report = parseChannelReport(await reportJson("templated-channel.json"));
  assert.ok(report);
  const classes = [...resultHtml(report).matchAll(/class="rule (\w+)"/g)].map((m) => m[1]);
  const order = { h: 0, l: 1, ok: 2, n: 3 } as Record<string, number>;
  assert.deepStrictEqual(classes, [...classes].sort((a, b) => order[a]! - order[b]!));
  assert.equal(classes[0], "h");
});
