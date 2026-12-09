// Creator views (#148): chips, trust sentences, plain reasons, order, since-last. Invented data only.
import assert from "node:assert/strict";
import { test } from "node:test";
import { canRetry, checkedCount, chipText, creatorOrder, sinceLast, trustNote, whatWeSaw } from "../src/creator-view.ts";
import { LANGS, translator, type MsgKey } from "../src/i18n.ts";
import { en } from "../src/messages/en.ts";
import type { CalibrationLabel, Level } from "../src/types.ts";

const t = translator("en").t;
const vi = translator("vi").t;

test("chip per level, en and vi (spec 2)", () => {
  assert.equal(chipText("fail", t), "High risk · Fix first");
  assert.equal(chipText("review", t), "Low risk · Worth fixing");
  assert.equal(chipText("info", t), "Info · Good to know");
  assert.equal(chipText("pass", t), "No flags · Looks fine");
  assert.equal(chipText("skipped", t), "Not checked · Try again");
  assert.equal(chipText("review", vi), "Rủi ro thấp · Nên sửa");
  assert.equal(chipText("skipped", vi, true), "⏸ Chưa kiểm được · Thử lại");
});

test("trust sentence only where calibration does not back a flag (spec 3)", () => {
  const row = (level: Level, calibration: CalibrationLabel) => trustNote({ level, calibration }, t);
  assert.equal(row("review", "not-yet"), "This check is new and may be wrong.");
  assert.equal(row("review", "early"), "This check is new and may be wrong.");
  assert.equal(row("review", "policy-rule"), "");
  assert.equal(row("review", "backed"), "");
  assert.equal(row("fail", "backed"), "");
  assert.equal(row("info", "not-yet"), "");
  assert.equal(row("pass", "not-yet"), "");
  assert.equal(row("info", "being-calibrated"), "Still in testing, not counted.");
  assert.equal(row("pass", "being-calibrated"), "");
  assert.equal(row("skipped", "being-calibrated"), "");
});

test("not checked: a plain reason, never a CLI flag (spec 5)", () => {
  assert.equal(whatWeSaw({ level: "skipped", summary: "Needs transcripts; found 0. Pass them with --transcripts.", skipReason: "no-transcripts" }, t), t("skip.no-transcripts"));
  assert.equal(whatWeSaw({ level: "skipped", summary: "Needs transcripts; found 0. Pass them with --transcripts." }, t), "Needs transcripts; found 0.");
  assert.equal(whatWeSaw({ level: "review", calibration: "not-yet", summary: "3 of 30 titles share a pattern." }, t), "3 of 30 titles share a pattern. This check is new and may be wrong.");
  const cap = t("channel.uncalibratedCap", { low: t("severity.low"), high: t("severity.high") });
  assert.equal(whatWeSaw({ level: "review", calibration: "not-yet", summary: `12 of 12 thumbnails share a layout. ${cap}` }, t), "12 of 12 thumbnails share a layout. This check is new and may be wrong.");
  for (const k of Object.keys(en).filter((k) => k.startsWith("skip."))) for (const l of LANGS) assert.doesNotMatch(translator(l).t(k as MsgKey), /--/);
});

test("rows in reading order, report order kept inside a level", () => {
  const rows = (["pass", "skipped", "info", "review", "pass", "fail"] as Level[]).map((level, i) => ({ level, i }));
  assert.deepEqual(creatorOrder(rows).map((r) => r.i), [5, 3, 2, 0, 4, 1]);
});

test("checked count and since-last on the same channel only", () => {
  const sig = (id: string, level: Level) => ({ id, level });
  const ch = { id: "UCfictional00000000000aa", title: "Pond Notes" };
  const before = { channel: ch, signals: [sig("a", "review"), sig("b", "fail"), sig("c", "pass")] } as never;
  const after = { channel: ch, signals: [sig("a", "pass"), sig("b", "fail"), sig("c", "review"), sig("d", "skipped")] } as never;
  assert.deepEqual(checkedCount(after), { checked: 3, total: 4 });
  assert.deepEqual(sinceLast(before, after), { fixed: 1, open: 1, new: 1 });
  assert.equal(sinceLast(undefined, after), undefined);
  assert.equal(sinceLast({ channel: { id: "UCother00000000000000000", title: "x" }, signals: [] } as never, after), undefined);
});

test("no promise words in chips, trust sentences or reasons (spec 10)", () => {
  const keys = Object.keys(en).filter((k) => /^(chip|trust|skip|creator)\./.test(k) || k === "panel.sinceLast");
  for (const l of LANGS) for (const k of keys) assert.doesNotMatch(translator(l).t(k as MsgKey), /\b(safe|guaranteed?|will be monetized)\b|an toàn|chắc chắn|đảm bảo/i, `${l} ${k}`);
});

test("Check again only where a new read can change the answer", () => {
  assert.equal(canRetry({ level: "skipped", skipReason: "no-transcripts" }), true);
  assert.equal(canRetry({ level: "skipped", skipReason: "no-frames" }), true);
  assert.equal(canRetry({ level: "skipped", skipReason: "few-videos" }), false);
  assert.equal(canRetry({ level: "skipped", skipReason: "comments-off" }), false);
  assert.equal(canRetry({ level: "pass" }), false);
});
