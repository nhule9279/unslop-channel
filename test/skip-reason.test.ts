// Invented channels only. Each skip path in src/checks/ says why it skipped with a code (#148).
import "../src/platform-node.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkComments } from "../src/checks/comments.ts";
import { checkFootage } from "../src/checks/footage.ts";
import { checkProduction } from "../src/checks/production.ts";
import { checkScripts } from "../src/checks/scripts.ts";
import { checkStills } from "../src/checks/stills.ts";
import { checkThumbnails } from "../src/checks/thumbnails.ts";
import { checkTitles } from "../src/checks/titles.ts";
import { DEFAULT_CONFIG } from "../src/config.ts";
import type { Video } from "../src/types.ts";

const C = DEFAULT_CONFIG;
const few: Video[] = [1, 2, 3].map((i) => ({ id: `s${String(i).padStart(10, "0")}`, title: `Pond notes ${i}` }));
const eight: Video[] = Array.from({ length: 8 }, (_, i) => ({ id: `s${String(i).padStart(10, "0")}`, title: `Pond notes ${i}` }));
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");

test("skipReason: each skip path sets its code", () => {
  assert.equal(checkTitles(few, C).skipReason, "few-videos");
  assert.equal(checkProduction(few, C).skipReason, "few-videos");
  assert.equal(checkThumbnails(eight, C).skipReason, "no-thumbnails");
  assert.equal(checkFootage(eight, C).skipReason, "no-frames");
  assert.equal(checkStills(eight, C).skipReason, "no-frames");
  assert.equal(checkComments(eight, C).skipReason, "no-comments");
  assert.equal(checkComments(eight.map((v) => ({ ...v, commentsOff: true })), C).skipReason, "comments-off");
  assert.equal(checkScripts([], C).skipReason, "no-transcripts");
  assert.equal(checkScripts([{ ref: "a", label: "a", text: "short jingle" }, { ref: "b", label: "b", text: "short jingle" }], C).skipReason, "short-transcripts");
});

test("skipReason: measured signals carry none", () => {
  const docs = ["a", "b", "c"].map((ref) => ({ ref, label: ref, text: words(120) }));
  const s = checkScripts(docs, C);
  assert.notEqual(s.level, "skipped");
  assert.equal("skipReason" in s, false);
});
