import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

test("the calibration script prints each rule's internal strength from saved snapshots", () => {
  const script = new URL("../scripts/calibration-strengths.ts", import.meta.url).pathname;
  const out = spawnSync(process.execPath, [script, new URL("../examples/channels/", import.meta.url).pathname], { encoding: "utf8" });
  assert.equal(out.status, 0, out.stderr);
  const [head, ...rows] = out.stdout.trim().split("\n");
  assert.match(head!, /^file,channel,result,overall,minStrength,title-templating,/);
  const templated = rows.find((r) => r.startsWith("templated-channel.json"))!.split(",");
  assert.equal(templated[2], "fail");
  // Mass-production (backed) sets the result; script repetition keeps its measured strength 0 at Low risk.
  assert.equal(templated[3], "10");
  assert.equal(templated[4], "0");
  const original = rows.find((r) => r.startsWith("original-channel.json"))!.split(",");
  assert.equal(original[2], "pass");
  assert.equal(original[3], "100");
});
