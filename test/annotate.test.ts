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

import { DEFAULT_CONFIG } from "../src/config.ts";
import { annotate, segmentsFromCues, segmentsFromText, strengthsOf, type Annotation } from "../src/gate/annotate.ts";

const cfg = DEFAULT_CONFIG.thresholds.scriptRepetition;
const base = { stockPhrases: ["let that sink in"], cfg };
// Fictional channel material.
const SHARED = "the lighthouse keeper climbed one hundred and twelve steps every single night to wind the heavy brass clockwork by hand";
const fresh = (n: number, seed: string) => Array.from({ length: n }, (_, i) => `${seed}${i}`).join(" ");

test("segments from timed captions use the caption times", () => {
  const segs = segmentsFromCues([{ t: 0, text: "First line." }, { t: 8, text: "Second line." }, { t: 16, text: "Third line." }, { t: 20, text: "and on" }, { t: 62, text: "Last." }]);
  assert.deepEqual(segs.map((s) => [s.start, s.estimated]), [[0, false], [16, false], [62, false]]);
  assert.equal(segs[0]!.text, "First line. Second line.");
});

test("segments from a written script: one per paragraph, a heading starts a new one, times estimated at 150 words a minute", () => {
  const md = `# Title\n\n${fresh(150, "a")}.\n\n## Part two\n${fresh(30, "b")}.`;
  const segs = segmentsFromText(md);
  assert.ok(segs.every((s) => s.estimated));
  assert.equal(segs[0]!.start, 0);
  assert.ok(!segs.some((s) => s.text.includes("Part two") || s.text.includes("Title")));
  const last = segs[segs.length - 1]!;
  assert.ok(last.text.startsWith("b0"));
  assert.equal(last.start, 60);
});

test("a shared passage of 20 words is marked with the earlier script and its time", () => {
  const draft = segmentsFromText(`${fresh(30, "x")}.\n\n${SHARED}.`);
  const earlier = { ref: "vid1", label: "Old episode", text: `${fresh(10, "y")} ${SHARED} ${fresh(10, "z")}`, cues: [{ t: 0, text: fresh(10, "y") }, { t: 42, text: SHARED }, { t: 60, text: fresh(10, "z") }] };
  const a = annotate(draft, { ...base, previous: [earlier] });
  const shared = a.marks.filter((m) => m.kind === "shared");
  assert.equal(shared.length, 1);
  assert.equal(shared[0]!.seg, 1);
  assert.equal(draft[1]!.text.slice(shared[0]!.from, shared[0]!.to), SHARED);
  assert.deepEqual([shared[0]!.ref, shared[0]!.label, shared[0]!.at, shared[0]!.atEstimated], ["vid1", "Old episode", 42, false]);
  assert.deepEqual(a.sharedWith, { ref: "vid1", label: "Old episode" });
  assert.ok(a.sharedShare! > 0.3 && a.sharedShare! < 0.5);
});

test("an overlap of 10 words is not marked: short phrases repeat in any channel", () => {
  const ten = "every single night to wind the heavy brass clockwork by";
  const a = annotate(segmentsFromText(`${fresh(20, "x")} ${ten} ${fresh(20, "w")}.`), { ...base, previous: [{ ref: "v", label: "v", text: `${fresh(20, "y")} ${ten} ${fresh(20, "z")}` }] });
  assert.equal(a.marks.filter((m) => m.kind === "shared").length, 0);
  assert.equal(a.sharedShare, 0);
});

test("an outro the channel shares across its scripts is not marked", () => {
  const outro = "thanks for watching and if you enjoyed this story please subscribe and ring the bell so you never miss the next one";
  const mk = (s: string) => `${fresh(200, s)} ${outro}`;
  const a = annotate(segmentsFromText(mk("d")), { ...base, previous: [{ ref: "1", label: "1", text: mk("p") }, { ref: "2", label: "2", text: mk("q") }] });
  assert.equal(a.marks.filter((m) => m.kind === "shared").length, 0);
});

test("a figure in the source table is not marked; one that is not, is", () => {
  const segs = segmentsFromText("The tower is 112 metres tall and was built in 1902 by 300 workers.");
  const a = annotate(segs, { ...base, sources: [{ claim: "Tower height 112 m", source: "Harbour board (1902)", url: "https://example.org", tier: "", status: "full-text", quote: "" }] });
  const figs = a.marks.filter((m) => m.kind === "figure").map((m) => m.text);
  assert.deepEqual(figs, ["300"]);
  assert.deepEqual(a.figures, { total: 3, sourced: 2 });
});

test("a stock phrase is marked where it is", () => {
  const segs = segmentsFromText("The keeper never left. Let that sink in.");
  const a = annotate(segs, base);
  const m = a.marks.find((x) => x.kind === "stock")!;
  assert.equal(segs[0]!.text.slice(m.from, m.to), "Let that sink in");
  assert.equal(a.stockPhrases, 1);
});

test("an opening reused from an earlier script is not new; a fresh one is marked as the creator's own", () => {
  const opening = "on a cold night in the harbour town the lamp went dark for the first time in forty years and nobody knew why";
  const prev = [{ ref: "1", label: "1", text: `${opening} ${fresh(100, "p")}` }];
  const reused = annotate(segmentsFromText(`${opening} ${fresh(100, "d")}`), { ...base, previous: prev });
  assert.equal(reused.newOpening, false);
  assert.ok(!reused.marks.some((m) => m.kind === "opening"));
  const own = annotate(segmentsFromText(`The lamp is cold. ${fresh(100, "d")}`), { ...base, previous: prev });
  assert.equal(own.newOpening, true);
  const m = own.marks.find((x) => x.kind === "opening")!;
  assert.equal(own.segments[0]!.text.slice(m.from, m.to), "The lamp is cold.");
  assert.equal(annotate(segmentsFromText("Anything."), base).newOpening, null);
});

test("strengths are listed only when they are true", () => {
  const ann = (over: Partial<Annotation>): Annotation => ({ segments: [], marks: [], sharedShare: 0.02, compared: 4, figures: { total: 0, sourced: 0 }, stockPhrases: 0, newOpening: true, ...over });
  const checks = [{ id: "pitch.title-template", status: "pass", metrics: { compared: 30 } }, { id: "cut.thumbnail", status: "warn" }];
  assert.deepEqual(strengthsOf(ann({}), checks).map((s) => s.id), ["new-phrasing", "new-opening", "own-title"]);
  assert.match(strengthsOf(ann({}), checks)[0]!.text, /^98% .* 4 earlier scripts/);
  assert.deepEqual(strengthsOf(ann({ sharedShare: 0.2, newOpening: false }), []).map((s) => s.id), []);
  assert.deepEqual(strengthsOf(ann({ sharedShare: null, newOpening: null, compared: 0 }), []).map((s) => s.id), []);
});

test("caption segments wait for a sentence end, up to 45 seconds; captions without punctuation break every 30", () => {
  const cues = [{ t: 0, text: "Watch closely and count" }, { t: 28, text: "every change" }, { t: 33, text: "you see. Then compare." }, { t: 40, text: "Next part." }];
  assert.deepEqual(segmentsFromCues(cues).map((s) => s.start), [0, 40]);
  assert.equal(segmentsFromCues(cues)[0]!.text, "Watch closely and count every change you see. Then compare.");
  const auto = [{ t: 0, text: "watch closely and count" }, { t: 28, text: "every change" }, { t: 33, text: "you see" }];
  assert.deepEqual(segmentsFromCues(auto).map((s) => s.start), [0, 33]);
});
