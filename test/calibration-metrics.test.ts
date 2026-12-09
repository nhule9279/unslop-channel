import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const script = new URL("../scripts/calibration-metrics.ts", import.meta.url).pathname;
const examples = new URL("../examples/channels/", import.meta.url).pathname;
const run = (...args: string[]) => {
  const out = spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
  assert.equal(out.status, 0, out.stderr);
  return out.stdout.trim().split("\n").map((l) => JSON.parse(l));
};

test("the calibration metrics script prints each rule's level, strength and raw metrics per snapshot", () => {
  const rows = run(examples);
  const templated = rows.find((r) => r.file === "templated-channel.json");
  assert.equal(templated.result, "fail");
  assert.equal(templated.signals["mass-production"].level, "fail");
  assert.equal(typeof templated.signals["mass-production"].metrics.burstShare, "number");
  assert.equal(rows.find((r) => r.file === "original-channel.json").result, "pass");
});

test("a config file passed to the calibration metrics script changes the thresholds", () => {
  const dir = mkdtempSync(join(tmpdir(), "unslop-cal-"));
  const cfg = join(dir, "config.json");
  writeFileSync(cfg, JSON.stringify({ thresholds: { massProduction: { reviewShare: 1.01, failShare: 1.02, maxPerDayReview: 999, perDayShareReview: 1.01 }, boilerplateDescriptions: { reviewShare: 1.01 } } }));
  const templated = run(examples, "--config", cfg).find((r) => r.file === "templated-channel.json");
  assert.notEqual(templated.signals["mass-production"].level, "fail");
});
