import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { auditChannel } from "../src/channel.ts";
import { DEFAULT_CONFIG } from "../src/config.ts";
import { gateCut, type CutManifest } from "../src/gate/cut.ts";
import { buildGateReport } from "../src/gate/index.ts";
import type { ChannelSnapshot } from "../src/types.ts";

interface Case { id: string; kind: "channel" | "cut"; officialExample: string; expect?: string; snapshot?: ChannelSnapshot; manifest?: CutManifest }

function load(group: string): Case[] {
  const dir = new URL(`../golden/${group}/`, import.meta.url);
  return readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")) as Case);
}

/** Runs one case and returns the verdict plus the ids of everything that raised a flag. */
function run(c: Case): { verdict: string; flagged: string[] } {
  if (c.kind === "channel") {
    const r = auditChannel(c.snapshot!);
    return { verdict: r.overall.verdict, flagged: r.signals.filter((s) => s.level === "review" || s.level === "fail").map((s) => s.id) };
  }
  const r = buildGateReport("cut", c.id, gateCut(c.manifest!, DEFAULT_CONFIG));
  return { verdict: r.verdict, flagged: r.checks.filter((x) => x.status === "warn" || x.status === "block").map((x) => x.id) };
}

// The launch bar: zero false positives on what YouTube says is allowed.
for (const c of load("allowed")) {
  test(`golden allowed: ${c.id} raises no flags`, () => {
    const r = run(c);
    assert.deepEqual(r.flagged, [], c.officialExample);
    assert.equal(r.verdict, "No flags");
  });
}

for (const c of load("not-allowed")) {
  test(`golden not allowed: ${c.id} is flagged by ${c.expect}`, () => {
    const r = run(c);
    assert.notEqual(r.verdict, "No flags");
    assert.ok(r.flagged.includes(c.expect!), `expected ${c.expect}, got ${r.flagged.join(", ") || "nothing"}`);
  });
}
