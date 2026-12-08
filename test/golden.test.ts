import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { auditChannel } from "../src/channel.ts";
import { DEFAULT_CONFIG } from "../src/config.ts";
import { gateCut, type CutManifest } from "../src/gate/cut.ts";
import { buildGateReport } from "../src/gate/index.ts";
import { checkDraft } from "../src/gate/draft.ts";
import type { ChannelSnapshot } from "../src/types.ts";

interface Case { id: string; kind: "channel" | "cut"; officialExample: string; expect?: string; snapshot?: ChannelSnapshot; manifest?: CutManifest }

function load(group: string): Case[] {
  const dir = new URL(`../golden/${group}/`, import.meta.url);
  return readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")) as Case);
}

/** Runs one case and returns the verdict plus the ids of everything that raised a flag. */
function run(c: Case): { verdict: string; flagged: string[]; scriptsRead?: boolean } {
  if (c.kind === "channel") {
    const r = auditChannel(c.snapshot!);
    return { verdict: r.overall.verdict, scriptsRead: r.transcriptsAnalyzed >= 2, flagged: r.signals.filter((s) => s.level === "review" || s.level === "fail").map((s) => s.id) };
  }
  const r = buildGateReport("cut", c.id, gateCut(c.manifest!, DEFAULT_CONFIG));
  return { verdict: r.verdict, flagged: r.checks.filter((x) => x.status === "warn" || x.status === "block").map((x) => x.id) };
}

// The launch bar: zero false positives on what YouTube says is allowed.
for (const c of load("allowed")) {
  test(`golden allowed: ${c.id} raises no flags`, () => {
    const r = run(c);
    assert.deepEqual(r.flagged, [], c.officialExample);
    // With fewer than two transcripts read, the strongest signal is unmeasured, so a clean case reads Not enough data (#123).
    assert.equal(r.verdict, r.scriptsRead === false ? "Not enough data" : "No flags");
  });
}

for (const c of load("not-allowed")) {
  test(`golden not allowed: ${c.id} is flagged by ${c.expect}`, () => {
    const r = run(c);
    assert.notEqual(r.verdict, "No flags");
    assert.ok(r.flagged.includes(c.expect!), `expected ${c.expect}, got ${r.flagged.join(", ") || "nothing"}`);
  });
}

// Every allowed draft, run as a draft check with nothing else given, is No flags or Not checked; notes never become a fix (#84 test 11).
for (const c of load("allowed").filter((x) => x.kind === "cut")) {
  test(`golden allowed as a draft check: ${c.id} is No flags or Not checked`, () => {
    const r = checkDraft({ name: c.id, reason: "golden case", manifest: c.manifest }, DEFAULT_CONFIG);
    assert.ok(["No flags", "Not checked"].includes(r.verdict), `${r.verdict}: ${r.checks.filter((x) => x.status === "warn" || x.status === "block").map((x) => x.id).join(", ")}`);
    assert.ok(!r.topFixes.some((f) => f.signalId.startsWith("note.")));
  });
}

// Only calibrated rules checked by code can be High risk (#107): over every golden channel case, allowed or not.
for (const c of [...load("allowed"), ...load("not-allowed")].filter((x) => x.kind === "channel")) {
  test(`golden ${c.id}: only rules backed by calibration or taken from the policy text are High risk`, () => {
    for (const s of auditChannel(c.snapshot!).signals.filter((x) => x.severity === "high")) assert.ok(s.calibration === "backed" || s.calibration === "policy-rule", `${s.id} is High risk with calibration ${s.calibration ?? "none"}`);
  });
}
