import assert from "node:assert/strict";
import { test } from "node:test";
import { en, format, LANGS, paramsOf, parseLang, percent, number, date, PROMISE_WORDS, translator, vi, type MsgKey } from "../src/i18n.ts";
import { markdownToHtml } from "../src/report.ts";
import { CALIBRATION, CALIBRATION_LABEL, DEFAULT_CONFIG } from "../src/config.ts";
import { explanationMarkdown, explanations } from "../src/explain.ts";
import { GATE_JUDGMENTS, gateJudgments } from "../src/judgments.ts";

const keys = Object.keys(en) as MsgKey[];

// Spec test 2. Marked todo until the Vietnamese catalog lands (plan step 3); it must then pass with no todo.
test("every English key has a Vietnamese entry with the same parameters", { todo: "vi catalog is written in plan step 3" }, () => {
  const missing = keys.filter((k) => vi[k] === undefined);
  assert.deepEqual(missing, []);
  for (const k of keys) assert.deepEqual(paramsOf(vi[k]!).sort(), paramsOf(en[k]).sort(), k);
});

test("Vietnamese entries that exist use the same parameters as English", () => {
  for (const k of keys) if (vi[k] !== undefined) assert.deepEqual(paramsOf(vi[k]!).sort(), paramsOf(en[k]).sort(), k);
});

test("verdicts use the wording the maintainer chose", () => {
  const { t } = translator("vi");
  assert.deepEqual([t("verdict.noFlags"), t("verdict.needsFixing"), t("verdict.notEnoughData")], ["Chưa thấy lỗi", "Cần sửa", "Chưa đủ dữ liệu"]);
  assert.deepEqual([t("severity.high"), t("severity.low")], ["Rủi ro cao", "Rủi ro thấp"]);
});

// Spec test 5.
test("numbers and shares follow the reader's format", () => {
  assert.equal(percent(0.035, "vi", 1), "3,5%");
  assert.equal(percent(0.035, "en", 1), "3.5%");
  assert.equal(number(1200, "vi"), "1.200");
  assert.equal(number(1200, "en"), "1,200");
  assert.equal(number(-1234567.5, "vi"), "-1.234.567,5");
  assert.equal(percent(0.4, "en"), "40%");
  assert.equal(date("2026-12-07T10:00:00Z", "vi"), "07/12/2026");
  assert.equal(date("2026-12-07", "en"), "2026-12-07");
});

test("templates fill parameters and pick a form by count", () => {
  assert.equal(format("{n|# video|# videos} from {who}", { n: 1, who: "x" }), "1 video from x");
  assert.equal(format("{n|# video|# videos}", { n: 1200 }, "en"), "1,200 videos");
  assert.equal(format("{n|# video|# video}", { n: 1200 }, "vi"), "1.200 video");
  assert.equal(format("left {alone}", {}), "left {alone}");
  assert.deepEqual(paramsOf("{a} and {n|# x|# xs} and {a}"), ["a", "n"]);
});

test("a missing Vietnamese entry falls back to English, never to an empty string", () => {
  const missing = keys.find((k) => vi[k] === undefined);
  if (missing) assert.equal(translator("vi").t(missing), en[missing]);
});

// Spec test 6.
test("an unknown language is an English error that lists the supported ones", () => {
  assert.equal(parseLang(undefined), "en");
  assert.equal(parseLang("VI"), "vi");
  assert.throws(() => parseLang("fr"), /Unknown report language "fr"\. Supported: en, vi\./);
  assert.deepEqual([...LANGS], ["en", "vi"]);
});

test("the English promise pattern catches promises but not the report's own denial", () => {
  for (const x of ["We guarantee monetization", "a guarantee of monetization", "guaranteed income", "it guarantees a pass"]) assert.match(x, PROMISE_WORDS.en, x);
  assert.doesNotMatch("That is not a guarantee of monetization.", PROMISE_WORDS.en);
});

// Spec test 7.
test("no catalog uses promise wording", () => {
  for (const lang of LANGS) {
    const { t } = translator(lang);
    for (const k of keys) assert.doesNotMatch(t(k), PROMISE_WORDS[lang], `${lang} ${k}`);
  }
});

test("result cells are coloured by verdict in either language", () => {
  const html = (cell: string) => markdownToHtml(`| Rule | Result |\n|---|---|\n| a | ${cell} |`, "t");
  assert.match(html("Low risk"), /<td class="warn">Low risk/);
  assert.match(html("Cần sửa"), /<td class="warn">Cần sửa/);
  assert.match(html("Rủi ro thấp"), /<td class="warn">/);
  assert.match(html("Rủi ro cao"), /<td class="block">/);
  assert.match(html("High risk"), /<td class="block">/);
  assert.match(html("Chưa thấy lỗi"), /<td class="pass">/);
});

test("a channel report built in Vietnamese has the same result and shows the Vietnamese verdict", async () => {
  const { readFileSync } = await import("node:fs");
  const { auditChannel } = await import("../src/channel.ts");
  const { DEFAULT_CONFIG } = await import("../src/config.ts");
  const { channelReportMarkdown } = await import("../src/report.ts");
  const { renderChannelHtml } = await import("../src/report-html.ts");
  const snap = JSON.parse(readFileSync(new URL("../examples/channels/templated-channel.json", import.meta.url), "utf8"));
  const enR = auditChannel(snap);
  const viR = auditChannel(snap, { ...DEFAULT_CONFIG, lang: "vi" });
  assert.equal(viR.overall.verdict, enR.overall.verdict);
  assert.deepEqual(viR.signals.map((s) => [s.id, s.level]), enR.signals.map((s) => [s.id, s.level]));
  assert.match(channelReportMarkdown(viR, "vi"), /\*\*Cần sửa · /);
  assert.match(renderChannelHtml(viR, { lang: "vi", date: "2026-01-01" }), /<html lang="vi">/);
});

// Calibration labels and notes live in the config and, for translation, in the catalog: the English copies must agree.
test("calibration labels and notes in the catalog match the config (#98)", () => {
  const KEY: Record<string, string> = { backed: "calib.backed", early: "calib.early", "policy-rule": "calib.policyRule", "not-yet": "calib.notYet", "being-calibrated": "calib.beingCalibrated" };
  for (const [label, text] of Object.entries(CALIBRATION_LABEL)) assert.equal((en as Record<string, string>)[KEY[label]!], text, label);
  for (const [id, c] of Object.entries(CALIBRATION)) assert.equal((en as Record<string, string>)[`calibNote.${id}`], c.note, id);
});

test("explain text and gate judgments come from the catalog, with English unchanged (#98)", () => {
  assert.equal(GATE_JUDGMENTS.pitch![1]!.title, "Swap test");
  assert.deepEqual(gateJudgments("vi").pitch!.map((j) => j.id), GATE_JUDGMENTS.pitch!.map((j) => j.id));
  const e = explanations(DEFAULT_CONFIG).find((x) => x.id === "mass-production")!;
  assert.match(e.calibration!, /^Backed by calibration\. Flagged demonetized/);
  assert.match(explanationMarkdown(e), /\nType: measured\nPolicy area: /);
});
