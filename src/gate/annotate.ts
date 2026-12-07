import type { Config } from "../config.ts";
import { sharedIntroOutro } from "../checks/scripts.ts";
import type { Cue } from "../ingest/files.ts";
import { maskedTokenSpans, maskedTokens, words } from "../text.ts";
import { figureSourcedIn } from "./script.ts";
import type { SourceRow } from "./sources.ts";

/**
 * Where the draft check's findings sit in the script (#92). Pure: no I/O, no model.
 * Every mark comes from a rule that already exists (script repetition, figures, stock phrases);
 * this module only finds where in the script each one is, so the report can show it there.
 */

export const WORDS_PER_MINUTE = 150;
/** A shared passage shorter than this many words is not marked: short phrases repeat in any channel. */
export const MIN_SHARED_WORDS = 12;
/** Words at the start of a script compared as its opening. */
export const OPENING_WORDS = 40;

export interface Segment {
  /** Seconds from the start of the video. */
  start: number;
  text: string;
  /** True when the time is estimated from the word count, not read from captions. */
  estimated: boolean;
}

export type MarkKind = "shared" | "figure" | "stock" | "opening";

export interface Mark {
  /** Index of the segment the mark sits in. */
  seg: number;
  /** Character range inside that segment's text, end exclusive. */
  from: number;
  to: number;
  kind: MarkKind;
  /** For a shared passage: the earlier script it is also in, and where. */
  ref?: string;
  label?: string;
  at?: number;
  atEstimated?: boolean;
  /** For a figure or a stock phrase: the text found. */
  text?: string;
}

export type StrengthId = "new-phrasing" | "new-opening" | "own-title" | "own-thumbnail";

export interface Strength {
  id: StrengthId;
  text: string;
}

export interface Annotation {
  segments: Segment[];
  marks: Mark[];
  /** Share of the script's words that sit in marked shared passages; null without earlier scripts. */
  sharedShare: number | null;
  /** The earlier script with the most shared words, when there is one. */
  sharedWith?: { ref: string; label: string };
  /** How many earlier scripts were compared. */
  compared: number;
  figures: { total: number; sourced: number };
  stockPhrases: number;
  /** True when the opening shares no phrasing with any earlier opening; null without earlier scripts. */
  newOpening: boolean | null;
}

export interface EarlierScript {
  ref: string;
  label: string;
  text: string;
  cues?: Cue[];
}

const minutes = (words: number) => (words / WORDS_PER_MINUTE) * 60;
const endsSentence = (s: string) => /[.?!…]["”’)]?$/.test(s.trim());

/** Timed captions merged into segments of about 15 to 30 seconds, broken at a sentence end when there is one. */
export function segmentsFromCues(cues: Cue[]): Segment[] {
  const out: Segment[] = [];
  let cur: Segment | undefined;
  for (const c of cues) {
    if (!cur) {
      cur = { start: c.t, text: c.text, estimated: false };
      continue;
    }
    const span = c.t - cur.start;
    if ((span >= 15 && endsSentence(cur.text)) || span >= 30) {
      out.push(cur);
      cur = { start: c.t, text: c.text, estimated: false };
    } else cur.text = `${cur.text} ${c.text}`;
  }
  if (cur) out.push(cur);
  return out;
}

/**
 * A written script in segments: one per paragraph, and a long paragraph split at sentence ends
 * every 80 words or so. Headings start a new segment and are not narration. Times are estimated.
 */
export function segmentsFromText(text: string): Segment[] {
  const parts: string[] = [];
  for (const block of text.replace(/\r\n?/g, "\n").split(/\n\s*\n|\n(?=#{1,6}\s)/)) {
    const para = block
      .split("\n")
      .filter((l) => !/^#{1,6}\s/.test(l.trim()))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (!words(para).length) continue;
    let chunk = "";
    for (const sentence of para.split(/(?<=[.?!…])\s+/)) {
      chunk = chunk ? `${chunk} ${sentence}` : sentence;
      if (words(chunk).length >= 80) {
        parts.push(chunk);
        chunk = "";
      }
    }
    if (chunk) parts.push(chunk);
  }
  let spoken = 0;
  return parts.map((p) => {
    const seg = { start: Math.round(minutes(spoken)), text: p, estimated: true };
    spoken += words(p).length;
    return seg;
  });
}

/** Where token i of a text falls in time: the cue holding it, else estimated from the word count. */
function timeOfToken(text: string, cues: Cue[] | undefined, tokenIndex: number): { at: number; estimated: boolean } {
  if (cues?.length) {
    let seen = 0;
    for (const c of cues) {
      const n = maskedTokens(c.text).length;
      if (seen + n > tokenIndex) return { at: c.t, estimated: false };
      seen += n;
    }
    return { at: cues[cues.length - 1]!.t, estimated: false };
  }
  return { at: Math.round(minutes(tokenIndex)), estimated: true };
}

export interface AnnotateOptions {
  previous?: EarlierScript[];
  /** The source table, or the rows made from links in the script. */
  sources?: SourceRow[] | null;
  stockPhrases: string[];
  cfg: Config["thresholds"]["scriptRepetition"];
}

/** Find where the shared passages, figures, stock phrases and opening sit in the script. */
export function annotate(segments: Segment[], opts: AnnotateOptions): Annotation {
  const joiner = "\n\n";
  const offsets: number[] = [];
  let pos = 0;
  for (const s of segments) {
    offsets.push(pos);
    pos += s.text.length + joiner.length;
  }
  const joined = segments.map((s) => s.text).join(joiner);
  const segOf = (charPos: number) => {
    let i = 0;
    while (i + 1 < offsets.length && offsets[i + 1]! <= charPos) i++;
    return i;
  };
  const marks: Mark[] = [];
  const spans = maskedTokenSpans(joined);
  const toks = spans.map((s) => s.tok);
  const k = opts.cfg.shingleSize;
  const previous = (opts.previous ?? []).filter((p) => maskedTokens(p.text).length >= k);

  // --- Shared passages ---------------------------------------------------------
  let sharedShare: number | null = null;
  let sharedWith: Annotation["sharedWith"];
  let newOpening: boolean | null = null;
  if (previous.length) {
    const prevToks = previous.map((p) => maskedTokens(p.text));
    const allowed = sharedIntroOutro([toks, ...prevToks], opts.cfg);
    const firstAt = prevToks.map((t) => {
      const m = new Map<string, number>();
      for (let i = 0; i + k <= t.length; i++) {
        const sh = t.slice(i, i + k).join(" ");
        if (!m.has(sh)) m.set(sh, i);
      }
      return m;
    });
    // For each token: which earlier script shares the shingle starting there, and where in it.
    const hit: ({ doc: number; at: number } | undefined)[] = toks.map(() => undefined);
    const covered: boolean[] = toks.map(() => false);
    for (let i = 0; i + k <= toks.length; i++) {
      const sh = toks.slice(i, i + k).join(" ");
      if (allowed.has(sh)) continue;
      const doc = firstAt.findIndex((m) => m.has(sh));
      if (doc < 0) continue;
      hit[i] = { doc, at: firstAt[doc]!.get(sh)! };
      for (let j = i; j < i + k; j++) covered[j] = true;
    }
    let sharedWords = 0;
    const perDoc = previous.map(() => 0);
    for (let i = 0; i < toks.length; ) {
      if (!covered[i]) {
        i++;
        continue;
      }
      let j = i;
      while (j < toks.length && covered[j]) j++;
      if (j - i >= MIN_SHARED_WORDS) {
        const hits = hit.slice(i, j).filter((h): h is { doc: number; at: number } => !!h);
        const counts = new Map<number, number>();
        for (const h of hits) counts.set(h.doc, (counts.get(h.doc) ?? 0) + 1);
        const doc = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]![0];
        const first = hits.find((h) => h.doc === doc)!;
        const p = previous[doc]!;
        const where = timeOfToken(p.text, p.cues, first.at);
        sharedWords += j - i;
        perDoc[doc] = perDoc[doc]! + (j - i);
        // A passage that crosses a segment break is marked in each segment it touches.
        let a = i;
        while (a < j) {
          const seg = segOf(spans[a]!.start);
          let b = a;
          while (b + 1 < j && segOf(spans[b + 1]!.start) === seg) b++;
          marks.push({ seg, from: spans[a]!.start - offsets[seg]!, to: spans[b]!.end - offsets[seg]!, kind: "shared", ref: p.ref, label: p.label, at: where.at, atEstimated: where.estimated });
          a = b + 1;
        }
      }
      i = j;
    }
    sharedShare = toks.length ? sharedWords / toks.length : 0;
    const top = perDoc.indexOf(Math.max(...perDoc));
    if (perDoc[top]! > 0) sharedWith = { ref: previous[top]!.ref, label: previous[top]!.label };

    // --- Opening -----------------------------------------------------------------
    const open = new Set<string>();
    const head = toks.slice(0, OPENING_WORDS);
    for (let i = 0; i + k <= head.length; i++) open.add(head.slice(i, i + k).join(" "));
    newOpening = !prevToks.some((t) => {
      const h = t.slice(0, OPENING_WORDS);
      for (let i = 0; i + k <= h.length; i++) if (open.has(h.slice(i, i + k).join(" "))) return true;
      return false;
    });
    if (newOpening && segments.length) {
      const end = spans[Math.min(head.length, spans.length) - 1];
      if (end) {
        const seg0End = Math.min(end.end, segments[0]!.text.length);
        // The opening is marked up to the end of its first sentence, or its first 40 words, whichever is shorter.
        const firstStop = segments[0]!.text.search(/[.?!…](\s|$)/);
        marks.push({ seg: 0, from: 0, to: firstStop >= 0 ? Math.min(firstStop + 1, seg0End) : seg0End, kind: "opening" });
      }
    }
  }

  // --- Figures without a source -------------------------------------------------
  const isSourced = figureSourcedIn(opts.sources ?? []);
  let total = 0;
  let sourced = 0;
  segments.forEach((s, seg) => {
    for (const m of s.text.matchAll(/\d[\d,]*(?:\.\d+)?%?/g)) {
      const raw = m[0].replace(/,/g, "");
      if (!(raw.endsWith("%") || parseFloat(raw) >= 10)) continue;
      total++;
      if (isSourced(raw)) {
        sourced++;
        continue;
      }
      marks.push({ seg, from: m.index!, to: m.index! + m[0].length, kind: "figure", text: m[0] });
    }
  });

  // --- Stock phrases ----------------------------------------------------------
  let stockPhrases = 0;
  segments.forEach((s, seg) => {
    const low = s.text.toLowerCase().replace(/’/g, "'");
    for (const p of opts.stockPhrases) {
      const re = new RegExp(`(^|[^\\p{L}])(${p.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?=[^\\p{L}]|$)`, "gu");
      for (const m of low.matchAll(re)) {
        const from = m.index! + m[1]!.length;
        stockPhrases++;
        marks.push({ seg, from, to: from + m[2]!.length, kind: "stock", text: s.text.slice(from, from + m[2]!.length) });
      }
    }
  });

  marks.sort((a, b) => a.seg - b.seg || a.from - b.from || a.to - b.to);
  return { segments, marks, sharedShare, ...(sharedWith ? { sharedWith } : {}), compared: previous.length, figures: { total, sourced }, stockPhrases, newOpening };
}

/** What is the creator's own in this draft, measured: only the items that are true are returned. */
export function strengthsOf(a: Annotation, checks: { id: string; status: string; metrics?: Record<string, number> }[]): Strength[] {
  const out: Strength[] = [];
  if (a.sharedShare !== null && a.compared) {
    const pct = Math.round((1 - a.sharedShare) * 100);
    if (pct >= 90) out.push({ id: "new-phrasing", text: `${pct}% of the script's words are in no passage of ${a.compared === 1 ? "the earlier script" : `the ${a.compared} earlier scripts`}` });
  }
  if (a.newOpening) out.push({ id: "new-opening", text: `The opening shares no phrasing with any of ${a.compared === 1 ? "the earlier script's opening" : `the ${a.compared} earlier openings`}` });
  const title = checks.find((c) => c.id === "pitch.title-template");
  if (title?.status === "pass") out.push({ id: "own-title", text: `The title is not on the template of the channel's ${title.metrics?.compared ?? "newest"} newest titles` });
  const thumb = checks.find((c) => c.id === "cut.thumbnail");
  if (thumb?.status === "pass") out.push({ id: "own-thumbnail", text: `The thumbnail looks like none of the channel's ${thumb.metrics?.compared ?? "newest"} newest thumbnails` });
  return out;
}
