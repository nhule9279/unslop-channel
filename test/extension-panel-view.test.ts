/**
 * The side panel shows the result as a verdict block, one row per rule and the fixes,
 * built from the stored report JSON with every text escaped.
 */
import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { auditChannel, configurePlatform, render } from "../src/core.ts";
import type { ChannelSnapshot } from "../src/types.ts";
import { canRetry } from "../src/creator-view.ts";
import { langSwitch, levelClass, parseChannelReport, progressStep, resultHtml, resultViews, verdictField } from "../extension/panel-view.ts";
import { LAST_REPORT_KEY, lastReportFromStorage, reportFile } from "../extension/report-download.ts";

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
  assert.doesNotMatch(html, /Backed by calibration|Policy rule|Not calibrated yet|Early signal|Being calibrated/, "no calibration label in the panel (#148)");
  assert.match(html, /High risk · Fix first/);
  assert.match(html, /Checked \d of \d checks/);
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
  assert.equal(levelClass("info"), "i");
  assert.equal(verdictField("info"), "pass");
  assert.equal(verdictField("skipped"), "skipped");
});

test("progress messages map to the three steps, with the transcript count", () => {
  assert.deepStrictEqual(progressStep("Fetching channel data..."), { step: "data" });
  assert.deepStrictEqual(progressStep("Reading transcripts (opens each video in a background tab)"), { step: "transcripts" });
  assert.deepStrictEqual(progressStep("Reading transcripts: 3 of 12 (opens each video in a background tab)"), { step: "transcripts", done: 3, total: 12 });
  assert.deepStrictEqual(progressStep("Analyzing..."), { step: "analyzing" });
});

test("rows read high risk, low risk, info, no flags, then not checked (#148)", async () => {
  const report = parseChannelReport(await reportJson("templated-channel.json"));
  assert.ok(report);
  const html = resultHtml(report);
  const shown = [...html.matchAll(/<span class="name">([^<]+)<\/span>/g)].map((m) => report.signals.find((s) => s.title === m[1].replace(/&amp;/g, "&"))!.level);
  const order = { fail: 0, review: 1, info: 2, pass: 3, skipped: 4 } as Record<string, number>;
  assert.equal(shown.length, report.signals.length);
  assert.deepStrictEqual(shown, [...shown].sort((a, b) => order[a]! - order[b]!));
  assert.equal(shown[0], "fail");
});

test("not checked rows give a plain reason and a Check again button; the since-last line shows when given (#148)", () => {
  const report = parseChannelReport(readFileSync("test/fixtures/report-snapshots/example-original-channel.json", "utf-8"));
  assert.ok(report);
  const skipped = report.signals.filter((s) => canRetry(s)).length;
  const html = resultHtml(report, "en", { date: "2026-12-02", fixed: 1, open: 0, new: 0 });
  assert.equal((html.match(/data-check-again/g) ?? []).length, skipped);
  assert.doesNotMatch(html, /--[a-z]/);
  assert.match(html, /Since your last check on 2026-12-02: 1 fixed, 0 still open, 0 new\./);
  assert.doesNotMatch(resultHtml(report), /Since your last check/);
});

test("the result is built in English and Vietnamese, with an EN | VI switch marking the shown one", async () => {
  const snapshot: ChannelSnapshot = JSON.parse(readFileSync("examples/channels/templated-channel.json", "utf-8"));
  const views = resultViews(await auditChannel(snapshot));
  assert.deepStrictEqual(Object.keys(views).sort(), ["en", "vi"]);
  assert.match(views.en, /<h2>Needs fixing<\/h2>/);
  assert.match(views.en, /data-lang="en"[^>]*aria-pressed="true"/);
  assert.match(views.vi, /<h2>Cần sửa<\/h2>/);
  assert.match(views.vi, /Rủi ro cao · Sửa trước/);
  assert.match(views.vi, /Rủi ro cao/);
  assert.match(views.vi, /data-lang="vi"[^>]*aria-pressed="true"/);
  assert.match(langSwitch("vi"), /data-lang="en"[^>]*aria-pressed="false"/);
});

test("a stored report keeps its views and full HTML; anything else in those fields is dropped", () => {
  const base = { ref: "@x", markdown: "# r", json: "{}" };
  const kept = lastReportFromStorage({ [LAST_REPORT_KEY]: { ...base, views: { en: "<p>a</p>", vi: "<p>b</p>" }, html: "<!DOCTYPE html>" } });
  assert.deepStrictEqual(kept, { ...base, views: { en: "<p>a</p>", vi: "<p>b</p>" }, html: "<!DOCTYPE html>" });
  const dropped = lastReportFromStorage({ [LAST_REPORT_KEY]: { ...base, views: { en: 1 }, html: 2 } });
  assert.deepStrictEqual(dropped, base);
  assert.equal(reportFile("@x", "html", "<p>").filename, "unslop-x.html");
});

test("only Chrome and Edge get the sandboxed report page; Firefox saves the report as a file", async () => {
  const { firefoxManifest } = await import("../scripts/firefox-manifest.js");
  const chromium = JSON.parse(readFileSync("extension/manifest.json", "utf-8"));
  assert.deepStrictEqual(chromium.sandbox, { pages: ["report-frame.html"] });
  assert.equal(firefoxManifest(chromium).sandbox, undefined);
  // The sandboxed frame accepts the report only from the page that holds it.
  assert.match(readFileSync("extension/report-frame.ts", "utf-8"), /event\.source !== window\.parent/);
});
