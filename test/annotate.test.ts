import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { maskedTokenSpans, maskedTokens, sentences, words } from "../src/text.ts";

/** The tokenizer as it was before spans, kept here to prove the comparison did not change. */
function referenceMaskedTokens(text: string): string[] {
  const proper = new Set<string>();
  const perSentence = sentences(text).map((s) => words(s));
  for (const ws of perSentence) ws.forEach((w, i) => {
    const low = w.toLowerCase();
    if (i > 0 && /^\p{Lu}/u.test(w) && !["i", "i'm", "i’m", "i'll", "i’ll", "i've", "i’ve", "i'd", "i’d"].includes(low)) proper.add(low);
  });
  const out: string[] = [];
  for (const ws of perSentence) for (const w of ws) {
    const low = w.toLowerCase();
    const tok = /^\p{N}/u.test(w) ? "#" : proper.has(low) ? "@" : low;
    if (tok === "@" && out[out.length - 1] === "@") continue;
    out.push(tok);
  }
  return out;
}

function textsUnder(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...textsUnder(p));
    else if (/\.(md|txt|srt|vtt)$/.test(e.name)) out.push(readFileSync(p, "utf8"));
    else if (e.name.endsWith(".json")) {
      const walk = (x: unknown): void => {
        if (typeof x === "string" && x.length > 80) out.push(x);
        else if (x && typeof x === "object") for (const v of Object.values(x)) walk(v);
      };
      walk(JSON.parse(readFileSync(p, "utf8")));
    }
  }
  return out;
}

test("maskedTokens is unchanged by the span version, on every text fixture", () => {
  const texts = [...textsUnder("test/fixtures"), ...textsUnder("golden"), ...textsUnder("examples"), "In 2017, Cassini made 22 dives.\nNASA said so. Then New York City and Jupiter's moons!"];
  assert.ok(texts.length > 30);
  for (const t of texts) assert.deepEqual(maskedTokens(t), referenceMaskedTokens(t));
});

test("each span points at its words, and a run of proper nouns spans all of them", () => {
  const text = "In 2017, Cassini made 22 dives. Then New York City called.";
  const spans = maskedTokenSpans(text);
  assert.deepEqual(spans.map((s) => s.tok), ["in", "#", "@", "made", "#", "dives", "then", "@", "called"]);
  assert.equal(text.slice(spans[1]!.start, spans[1]!.end), "2017");
  assert.equal(text.slice(spans[7]!.start, spans[7]!.end), "New York City");
});

import { captionsToCues } from "../src/ingest/files.ts";
import { parseJson3Cues, parseTranscriptPanelCues } from "../src/ingest/transcripts.ts";

test("caption files keep their times", () => {
  const srt = "1\n00:00:01,500 --> 00:00:04,000\nSaturn's rings\nare <i>young</i>.\n\n2\n00:01:12,000 --> 00:01:15,000\nHere is a fact.\n";
  assert.deepEqual(captionsToCues(srt), [{ t: 1.5, text: "Saturn's rings are young." }, { t: 72, text: "Here is a fact." }]);
  const vtt = "WEBVTT\n\n00:05.250 --> 00:07.000\nshort form\n\n01:02:03.000 --> 01:02:05.000\nlong form\n";
  assert.deepEqual(captionsToCues(vtt), [{ t: 5.25, text: "short form" }, { t: 3723, text: "long form" }]);
});

test("YouTube captions keep their times: json3 and both transcript panels", () => {
  assert.deepEqual(parseJson3Cues(JSON.stringify({ events: [{ tStartMs: 0, segs: [{ utf8: "hello " }, { utf8: "there" }] }, { tStartMs: 5 }, { tStartMs: 2500, segs: [{ utf8: "\nfriend [Music]" }] }] })), [{ t: 0, text: "hello there" }, { t: 2.5, text: "friend" }]);
  assert.deepEqual(parseTranscriptPanelCues({ actions: [{ transcriptSegmentRenderer: { startMs: "1200", snippet: { runs: [{ text: "first" }, { text: " line" }] } } }, { transcriptSegmentRenderer: { startMs: "64000", snippet: { simpleText: "second" } } }] }), [{ t: 1.2, text: "first line" }, { t: 64, text: "second" }]);
  const seg = (at: string, words: string, line: string) => ({ timelineItemViewModel: { contentItems: [{ transcriptSegmentViewModel: { startTimeText: { content: at }, simpleTimestampA11y: words, body: { content: line } } }] } });
  assert.deepEqual(parseTranscriptPanelCues({ content: [seg("0:00", "0 seconds", "the tide comes in"), seg("1:07", "1 minute, 7 seconds", "and goes out again")] }), [{ t: 0, text: "the tide comes in" }, { t: 67, text: "and goes out again" }]);
});
