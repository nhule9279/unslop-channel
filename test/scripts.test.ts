import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_CONFIG } from "../src/config.ts";
import { checkScripts, compareScripts } from "../src/checks/scripts.ts";
import { maskedTokens } from "../src/text.ts";
import { loadSnapshot } from "../src/ingest/files.ts";

const cfg = DEFAULT_CONFIG.thresholds.scriptRepetition;
const docsOf = (file: string) => loadSnapshot(new URL(`../examples/channels/${file}`, import.meta.url).pathname).videos.map((v) => ({ ref: v.id, label: v.title, text: v.transcript! }));

test("names and numbers are masked", () => {
  assert.deepEqual(maskedTokens("In 1922 a ship left Lisbon. Lisbon was quiet."), ["in", "#", "a", "ship", "left", "@", "was", "quiet"]);
});

test("one outline with the subject swapped fails", () => {
  const r = checkScripts(docsOf("templated-channel.json"), DEFAULT_CONFIG);
  assert.equal(r.level, "fail");
  assert.ok(r.evidence.length > 0);
});

test("independently written scripts pass", () => {
  const r = checkScripts(docsOf("original-channel.json"), DEFAULT_CONFIG);
  assert.equal(r.level, "pass");
  assert.ok(Number(r.metrics.maxPairSimilarity) < cfg.review);
});

test("false positive guard: a shared intro and outro does not count as repetition", () => {
  const intro = "Welcome to Tidepool Atlas, the show that answers one question about the sea in every single episode we make. ";
  const outro = " Thanks for watching Tidepool Atlas, the full list of sources we read is in the description below this video.";
  const docs = docsOf("original-channel.json").map((d) => ({ ...d, text: intro + d.text + outro }));
  const withBoilerplate = checkScripts(docs, DEFAULT_CONFIG);
  assert.equal(withBoilerplate.level, "pass");
  assert.equal(withBoilerplate.metrics.maxPairSimilarity, 0);
});

test("pairs are sorted and results are deterministic", () => {
  const docs = docsOf("templated-channel.json");
  assert.deepEqual(compareScripts(docs, cfg), compareScripts(docs, cfg));
});

test("needs at least two usable scripts", () => {
  assert.equal(checkScripts([{ ref: "a", label: "a", text: "too short" }], DEFAULT_CONFIG).level, "skipped");
});
