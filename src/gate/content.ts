import type { Config } from "../config.ts";
import { compareScripts, type Doc } from "../checks/scripts.ts";
import type { Evidence, GateCheck } from "../types.ts";
import { STOPWORDS, lcs, maskedTokens, plainTokens, round, sentences, shingles, jaccard, words } from "../text.ts";

/**
 * Content checks for a draft (#90, spec 2026-12-07-draft-content-checks): the same template as the
 * channel's recent videos, the title against the script, and ad suitability. Pure: text in, results out.
 */

// --- 1. Same outline ------------------------------------------------------------

const SUBJECT = "§";

/** The words a script is about: its most frequent content words that the other script does not use much. */
function subjectWords(own: string[], other: Set<string>, n = 8): Set<string> {
  const counts = new Map<string, number>();
  for (const t of own) if (t.length > 3 && !STOPWORDS.has(t) && t !== "#" && t !== "@") counts.set(t, (counts.get(t) ?? 0) + 1);
  return new Set(
    [...counts.entries()]
      .filter(([t]) => !other.has(t))
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, n)
      .map(([t]) => t),
  );
}

function topContent(tokens: string[], n: number): Set<string> {
  const counts = new Map<string, number>();
  for (const t of tokens) if (t.length > 3 && !STOPWORDS.has(t) && t !== "#" && t !== "@") counts.set(t, (counts.get(t) ?? 0) + 1);
  return new Set([...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([t]) => t));
}

/**
 * One skeleton per sentence: its first `size` tokens after masking names, numbers and the script's own
 * subject words. A skeleton made only of stopwords and masks ("and then the #") says nothing about the
 * outline and is dropped, so two scripts do not match on how English sentences start.
 */
export function skeletons(text: string, subject: Set<string>, size = 4): string[] {
  const out: string[] = [];
  for (const s of sentences(text)) {
    const toks = maskedTokens(s).map((t) => (subject.has(t) ? SUBJECT : t));
    if (toks.length < size) continue;
    const sk = toks.slice(0, size);
    if (sk.every((t) => STOPWORDS.has(t) || t === "#" || t === "@" || t === SUBJECT)) continue;
    out.push(sk.join(" "));
  }
  return out;
}

/** Longest in-order run of matching skeletons, as a share of the draft's skeletons, with the matching lines. */
export function outlineShare(draft: string, other: string, size = 4): { share: number; matches: string[]; sentences: number } {
  const a = maskedTokens(draft);
  const b = maskedTokens(other);
  const sa = skeletons(draft, subjectWords(a, topContent(b, 30)), size);
  const sb = skeletons(other, subjectWords(b, topContent(a, 30)), size);
  if (!sa.length || !sb.length) return { share: 0, matches: [], sentences: sa.length };
  const common = lcs(sa, sb);
  return { share: round(common.length / sa.length, 3), matches: common, sentences: sa.length };
}

/**
 * Removes a channel's shared intro and outro before outlines are compared (YouTube allows a recurring
 * intro): a sentence in the first or last 60 words that, masked, appears in at least half the scripts.
 */
export function stripSharedFrame(texts: string[]): string[] {
  const framed = texts.map((t) => {
    const ss = sentences(t);
    let seen = 0;
    const total = words(t).length;
    return ss.map((s) => {
      const n = words(s).length;
      const inFrame = seen < 60 || seen + n > total - 60;
      seen += n;
      return { s, key: maskedTokens(s).join(" "), inFrame };
    });
  });
  const counts = new Map<string, number>();
  for (const doc of framed) for (const k of new Set(doc.filter((x) => x.inFrame && x.key).map((x) => x.key))) counts.set(k, (counts.get(k) ?? 0) + 1);
  const need = Math.max(2, Math.ceil(texts.length / 2));
  return framed.map((doc) => doc.filter((x) => !(x.inFrame && (counts.get(x.key) ?? 0) >= need)).map((x) => x.s).join(" "));
}

/** The opening after a shared channel intro: evidence only, never a flag on its own. */
export function openingSimilarity(draft: string, others: string[], cfg: Config["thresholds"]["scriptRepetition"]): number {
  const all = [draft, ...others].map((t) => maskedTokens(t));
  const zone = new Map<string, number>();
  for (const t of all) for (const s of shingles(t.slice(0, 60), cfg.shingleSize)) zone.set(s, (zone.get(s) ?? 0) + 1);
  const intro = new Set([...zone].filter(([, c]) => c >= Math.max(2, Math.ceil(all.length / 2))).map(([s]) => s));
  const opening = (t: string[]) => {
    let start = 0;
    for (let i = 0; i + cfg.shingleSize <= Math.min(t.length, 60); i++) if (intro.has(t.slice(i, i + cfg.shingleSize).join(" "))) start = i + cfg.shingleSize;
    return shingles(t.slice(start, start + 80), cfg.shingleSize);
  };
  const mine = opening(all[0]!);
  return round(Math.max(0, ...all.slice(1).map((t) => jaccard(mine, opening(t)))), 3);
}

/** Outlines need sentences: automatic captions without punctuation give one "sentence" per video. */
export const punctuated = (text: string, maxWordsPerSentence = 60) => sentences(text).length >= words(text).length / maxWordsPerSentence;

/**
 * Same template as the channel's recent videos: the outline measure. Shared phrasing is the existing
 * script.repetition check. Fix first at most until calibration backs it (thresholds.outline.scored).
 */
export function sameTemplateCheck(narration: string, previous: Doc[], config: Config): GateCheck | null {
  const cfg = config.thresholds.outline;
  const base = { id: "script.outline", title: "Not the channel's outline with the subject swapped", kind: "measured" as const };
  if (!previous.length) return null;
  if (!punctuated(narration, cfg.maxWordsPerSentence))
    return { ...base, status: "skipped", message: "The script has almost no sentence punctuation (often automatic captions), so its outline cannot be split into sentences.", evidence: [] };
  const recent = previous.filter((d) => words(d.text).length >= 50 && punctuated(d.text, cfg.maxWordsPerSentence)).slice(0, cfg.recentVideos);
  if (recent.length < cfg.minVideos)
    return { ...base, status: "skipped", message: `Needs transcripts of at least ${cfg.minVideos} of the channel's videos to compare outlines; found ${recent.length}.`, evidence: [] };
  const [body, ...bodies] = stripSharedFrame([narration, ...recent.map((d) => d.text)]);
  const scored = recent.map((d, i) => ({ d, ...outlineShare(body!, bodies[i]!, cfg.skeletonTokens) })).sort((x, y) => y.share - x.share);
  const alike = scored.filter((x) => x.share >= cfg.review);
  const flag = alike.length >= cfg.minVideos;
  const opening = openingSimilarity(narration, recent.map((d) => d.text), config.thresholds.scriptRepetition);
  const shown = (flag ? alike : scored).slice(0, 3);
  const evidence: Evidence[] = shown.map((x) => ({ ref: x.d.ref, label: x.d.label, detail: `${Math.round(x.share * 100)}% same outline${x.matches.length ? `, e.g. "${x.matches.slice(0, 2).join('" / "')}"` : ""}` }));
  return {
    ...base,
    status: flag ? (cfg.scored && alike.length / recent.length >= cfg.failShare ? "block" : "warn") : "pass",
    message: flag
      ? `This draft follows the same outline as ${alike.length} of the channel's ${recent.length} recent videos (at least ${Math.round(cfg.review * 100)}% of its sentences in the same order and shape).`
      : `The closest of the channel's ${recent.length} recent videos shares ${Math.round((scored[0]?.share ?? 0) * 100)}% of the draft's outline.`,
    fix: flag ? `This draft follows the same outline as ${shown.map((x) => `"${x.d.label}"`).join(", ")}. Build it from its own question and research: a different order, different evidence, a point your other videos did not make.` : undefined,
    evidence: flag ? evidence : [],
    metrics: { maxOutlineShare: scored[0]?.share ?? 0, alikeVideos: alike.length, compared: recent.length, openingSimilarity: opening },
  };
}

/** Phrasing shared with each recent video, for the evidence line (the rule itself is script.repetition). */
export function closestPhrasing(narration: string, previous: Doc[], config: Config): number {
  if (!previous.length) return 0;
  const { pairs } = compareScripts([{ ref: "draft", label: "draft", text: narration }, ...previous], config.thresholds.scriptRepetition);
  return pairs.find((p) => p.a === "draft" || p.b === "draft")?.similarity ?? 0;
}

// --- 2. Copying a competitor's video ---------------------------------------------

/** A competing video: its transcript when it could be read, else why not. */
export interface Competitor {
  ref: string;
  label: string;
  text?: string;
  unreadable?: string;
}

/**
 * The script without quoted passages: text in quotation marks that open after a space or line start and
 * close before a space, punctuation or line end (so 5" for inches does not open a quote), and lines that
 * start with "Quote:" or ">". Quoting with commentary is allowed, so quotes are left out of the
 * word-for-word share, but only while they stay a small part of the script: above maxQuotedShare of the
 * words, nothing is left out, because a script that is mostly quotation is a re-reading, not commentary.
 */
export function withoutQuotes(script: string, maxQuotedShare = 0.4): { text: string; quotedShare: number; exempt: boolean } {
  const lines = script.split("\n");
  const kept = lines.filter((l) => !/^\s*(>|quote\s*:)/i.test(l)).join("\n");
  const stripped = kept.replace(/(^|[\s(\[—–-])["“][^"“”\n]{1,800}?["”](?=[\s.,;:!?)\]—–-]|$)/gm, "$1 ");
  const total = words(script).length || 1;
  const quotedShare = round(1 - words(stripped).length / total, 3);
  const exempt = quotedShare <= maxQuotedShare;
  return { text: exempt ? stripped : script, quotedShare, exempt };
}

/** Share of the draft's words inside runs of runWords or more words found word for word in the other text. */
export function verbatimShare(draft: string, other: string, runWords: number): { share: number; sample?: string } {
  const d = plainTokens(draft);
  if (d.length < runWords) return { share: 0 };
  const grams = shingles(plainTokens(other), runWords);
  const covered = new Array<boolean>(d.length).fill(false);
  let first = -1;
  for (let i = 0; i + runWords <= d.length; i++)
    if (grams.has(d.slice(i, i + runWords).join(" "))) {
      if (first < 0) first = i;
      for (let k = i; k < i + runWords; k++) covered[k] = true;
    }
  return { share: round(covered.filter(Boolean).length / d.length, 3), ...(first >= 0 ? { sample: d.slice(first, first + runWords).join(" ") } : {}) };
}

/**
 * The draft against competing videos on the same topic (spec item 2): word for word (quotes left out),
 * reworded (masked 5-word sequences) and the same outline. Fix first at most until calibration
 * (thresholds.competitorCopy.scored); word for word at verbatim.blockShare is the only route to Stop.
 */
export function competitorCheck(narration: string, competitors: Competitor[], config: Config): GateCheck | null {
  if (!competitors.length) return null;
  const base = { id: "script.competitor-copy", title: "Not a competitor's video re-read or reworded", kind: "measured" as const };
  const readable = competitors.filter((c) => c.text && words(c.text).length >= 50);
  if (!readable.length)
    return { ...base, status: "skipped", message: `None of the ${competitors.length} competing video(s) had a readable transcript.`, evidence: [], metrics: { compared: 0, unreadable: competitors.length } };
  const v = config.thresholds.verbatim;
  const rep = config.thresholds.scriptRepetition;
  const ol = config.thresholds.outline;
  const quotes = withoutQuotes(narration, config.thresholds.competitorCopy.maxQuotedShare);
  const own = quotes.text;
  const rows = readable.map((c) => {
    const vb = verbatimShare(own, c.text!, v.runWords);
    const { pairs } = compareScripts([{ ref: "draft", label: "draft", text: narration }, { ref: c.ref, label: c.label, text: c.text! }], rep);
    const reworded = pairs[0]?.similarity ?? 0;
    const outline = punctuated(narration, ol.maxWordsPerSentence) && punctuated(c.text!, ol.maxWordsPerSentence) ? outlineShare(narration, c.text!, ol.skeletonTokens).share : 0;
    return { c, verbatim: vb.share, sample: vb.sample, reworded, outline };
  });
  const top = [...rows].sort((a, b) => b.verbatim - a.verbatim || b.reworded - a.reworded)[0]!;
  const copied = rows.filter((r) => r.verbatim >= v.warnShare);
  const alike = rows.filter((r) => r.verbatim < v.warnShare && (r.reworded >= rep.review || r.outline >= ol.review));
  const stop = config.thresholds.competitorCopy.scored && top.verbatim >= v.blockShare;
  const flagged = [...copied, ...alike];
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const quoteNote = quotes.exempt ? "" : ` Quoted passages were not left out: ${pct(quotes.quotedShare)} of the script is quotation, more than commentary allows.`;
  const result: GateCheck = {
    ...base,
    status: stop ? "block" : flagged.length ? "warn" : "pass",
    message: copied.length
      ? `${pct(top.verbatim)} of the script repeats "${top.c.label}" word for word (runs of ${v.runWords}+ words, quotes left out).`
      : alike.length
        ? `The script is close to ${alike.length} competing video(s) once reworded: ${alike.map((r) => `"${r.c.label}" (${pct(r.reworded)} shared phrasing, ${pct(r.outline)} same outline)`).join(", ")}. Popular topics share facts and order, so this is a weak sign.`
        : `Compared with ${readable.length} competing video(s): at most ${pct(top.verbatim)} word for word and ${pct(Math.max(...rows.map((r) => r.reworded)))} shared phrasing.`,
    fix: copied.length
      ? `${pct(top.verbatim)} of the script repeats "${top.c.label}" word for word. Write it from your own research, and add what you think, found or tested.`
      : alike.length
        ? "Check the script against these videos and build it from your own research and angle, not their order and phrasing."
        : undefined,
    evidence: flagged.slice(0, 3).map((r) => ({ ref: r.c.ref, label: r.c.label, detail: r.sample ? `"${r.sample} ..."` : `${pct(r.reworded)} shared phrasing, ${pct(r.outline)} same outline` })),
    metrics: { quotedShare: quotes.quotedShare, quotesLeftOut: quotes.exempt ? 1 : 0, compared: readable.length, unreadable: competitors.length - readable.length, maxVerbatimShare: top.verbatim, maxReworded: Math.max(...rows.map((r) => r.reworded)), maxOutline: Math.max(...rows.map((r) => r.outline)) },
  };
  result.message += quoteNote;
  return result;
}

// --- 3. Title vs script -----------------------------------------------------------

const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20 };
const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"];
const LIST_NOUN = /^(facts?|things?|reasons?|secrets?|tips?|ways?|moments?|mysteries|myths?|mistakes?|signs?|places?|questions?|lessons?|rules?|steps?|tricks?|habits?|ideas?|stories|animals?|inventions?|discoveries|theories|events?|people|countries|cities|planets?|books?|films?|movies?|games?)$/i;

/** "Top 10 facts", "7 reasons", "ten things": the number the title promises, if any. */
export function promisedCount(title: string): number | undefined {
  const w = words(title.toLowerCase());
  for (let i = 0; i < w.length; i++) {
    const n = /^\d{1,2}$/.test(w[i]!) ? Number(w[i]) : NUMBER_WORDS[w[i]!];
    if (n === undefined || n < 2 || n > 50) continue;
    if (w.slice(i + 1, i + 4).some((x) => LIST_NOUN.test(x))) return n;
  }
  return undefined;
}

/** 1, 2, ... k all present: the length of the run from 1. "The number 5 bus" alone is not a list. */
const runFromOne = (set: Set<number>) => {
  let k = 0;
  while (set.has(k + 1)) k++;
  return k;
};

/**
 * How many list items the script marks: numbered lines or headings, "number five", or ordinals
 * ("the third"). Only a run from 1 of at least 3 counts, so a stray "number 5" in prose is not a list.
 */
export function listItems(script: string): number {
  const numbered = new Set<number>();
  for (const m of script.matchAll(/^\s*(?:#{1,3}\s*)?(?:no\.?\s*|number\s+|#)?(\d{1,2})[.):]\s+\S/gim)) numbered.add(Number(m[1]));
  const spoken = new Set<number>();
  for (const m of script.toLowerCase().matchAll(/\bnumber (\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g)) spoken.add(/^\d/.test(m[1]!) ? Number(m[1]) : NUMBER_WORDS[m[1]!]!);
  const low = script.toLowerCase();
  let ordinal = 0;
  for (let i = 0; i < ORDINALS.length; i++) if (new RegExp(`\\b(the |our |my )?${ORDINALS[i]}\\b`).test(low)) ordinal = i + 1;
  else break;
  const n = Math.max(runFromOne(numbered), runFromOne(spoken), ordinal);
  return n >= 3 ? n : 0;
}

const PROMISE_WORDS = /\b(banned|exposed|illegal|shocking|forbidden|secret they|the truth (they|about)|they don'?t want you to know|hidden truth|cover[- ]?up|nobody talks about|will blow your mind|you won'?t believe)\b/i;
const TITLE_FILLER = new Set(["top", "facts", "fact", "things", "thing", "reasons", "reason", "ways", "video", "videos", "explained", "everything", "need", "know", "really", "actually", "truth", "shocking", "secret", "secrets", "banned", "exposed", "never", "always", "will", "your", "mind", "blow", "believe", "about", "that", "this", "what", "when", "where", "which", "while", "them", "they", "hide"]);

/** Content words of a title that should appear in the script. */
export function titleTopicWords(title: string): string[] {
  return [...new Set(words(title.toLowerCase()).filter((w) => w.length >= 4 && !STOPWORDS.has(w) && !TITLE_FILLER.has(w) && !/^\d/.test(w) && NUMBER_WORDS[w] === undefined))];
}

const stem = (w: string) => w.replace(/['’]s$/, "").slice(0, Math.max(4, Math.min(6, w.length - 1)));

export interface TitleResult {
  checks: GateCheck[];
  /** Lines for the judgment item when the title makes a dramatic promise. */
  promise?: string;
}

/** Does the title promise what the script delivers? Wording heuristics: Fix first at most, never Stop. */
export function titleChecks(title: string, script: string): TitleResult {
  const checks: GateCheck[] = [];
  const promised = promisedCount(title);
  if (promised !== undefined) {
    const items = listItems(script);
    // Ordinals in prose ("first ... second ... third") can look like a short list: compare only when the
    // script marks at least half the promised items; fewer is reported as not compared.
    const compared = items >= Math.max(3, Math.ceil(promised / 2));
    const mismatch = compared && items !== promised;
    checks.push({
      id: "script.title-count",
      title: "The script has as many items as the title promises",
      kind: "measured",
      status: mismatch ? "warn" : !compared ? "info" : "pass",
      message: mismatch ? `The title promises ${promised}; the script marks ${items} item(s).` : !compared ? `The title promises ${promised}; the script does not clearly number its items, so the count was not compared.` : `The title promises ${promised} and the script marks ${items}.`,
      fix: mismatch ? `Make the title and the script agree: ${items} in the title, or ${promised} items in the script.` : undefined,
      evidence: [],
      metrics: { promised, items },
    });
  }
  const topic = titleTopicWords(title);
  if (topic.length >= 1) {
    const low = words(script.toLowerCase()).map(stem);
    const have = new Set(low);
    const missing = topic.filter((t) => !have.has(stem(t)));
    const found = topic.length - missing.length;
    const flag = found / topic.length < 0.5;
    checks.push({
      id: "script.title-topic",
      title: "The script talks about what the title names",
      kind: "measured",
      status: flag ? "warn" : "pass",
      message: flag ? `The title names ${missing.map((m) => `"${m}"`).join(", ")}; the script never mentions ${missing.length === 1 ? "it" : "them"}.` : `Key words of the title found in the script: ${found} of ${topic.length}.`,
      fix: flag ? "Retitle the video for what the script covers, or cover what the title names." : undefined,
      evidence: [],
      metrics: { titleWords: topic.length, found },
    });
  }
  const hit = title.match(PROMISE_WORDS)?.[0];
  return { checks, ...(hit ? { promise: `The title makes a strong promise ("${hit}"): check that the script backs it with evidence.` } : {}) };
}

// --- 4. Ad suitability --------------------------------------------------------------

export type AdLevel = "Likely full ads" | "May be limited" | "Likely limited" | "Not checked";

export interface AdSuitability {
  level: AdLevel;
  reason?: string;
  lines: { where: "title" | "description" | "opening" | "script"; category: string; text: string }[];
  note: string;
}

const STRONG_PROFANITY = /\b(fuck\w*|motherfuck\w*|cunt\w*)\b/i;
const MODERATE_PROFANITY = /\b(shit\w*|bullshit|bitch\w*|asshole\w*|bastard\w*|dickhead\w*|piss(ed)? off|prick)\b/i;

/** The advertiser-friendly guideline categories, with open English word lists. A hit is a hint, not a finding. */
export const AD_TOPICS: Record<string, RegExp> = {
  violence: /\b(murder\w*|killing|killed|stabb\w*|shooting|massacre\w*|torture\w*|beheading\w*|gore|bloodbath|assault\w*)\b/i,
  "adult content": /\b(porn\w*|sex(ual|ually)?|nude|nudity|naked|explicit|onlyfans|fetish\w*)\b/i,
  "shocking content": /\b(corpse\w*|dead bod(y|ies)|graphic injur\w*|dismember\w*|autopsy|decompos\w*|maggots)\b/i,
  "harmful acts": /\b(suicide|self[- ]harm|overdose\w*|dangerous challenge|eating disorder\w*)\b/i,
  "hateful content": /\b(racist|racism|slur\w*|nazi\w*|white supremac\w*|ethnic cleansing|genocide)\b/i,
  "recreational drugs": /\b(cocaine|heroin|meth(amphetamine)?|weed|marijuana|cannabis|lsd|ecstasy|mdma|getting high)\b/i,
  firearms: /\b(guns?|rifles?|pistols?|firearms?|ammo|ammunition|ar-15|shotguns?)\b/i,
  "controversial issues": /\b(abortion|terroris\w*|sexual abuse|child abuse|domestic violence|human trafficking)\b/i,
  "sensitive events": /\b(mass shooting|terror attack|war crimes?|bombing|hostage\w*)\b/i,
  "enabling dishonest behaviour": /\b(hack(ing)? into|fake (id|documents?)|cheat(ing)? on (a |the )?(test|exam)|pirat(e|ed|ing) (movies|software))\b/i,
  tobacco: /\b(cigarettes?|vap(e|ing)|tobacco|cigars?|nicotine)\b/i,
};

const EN_COMMON = new Set(["the", "and", "of", "to", "a", "in", "is", "it", "that", "was", "for", "on", "with", "as", "this", "but", "they", "you", "be", "are", "have", "at", "not", "from", "or", "by", "his", "her", "we", "an", "what", "so", "there", "all", "when", "were", "which", "their", "one", "if", "would", "about", "can", "has", "had", "been", "more", "who"]);

/** True when most common words are English ones: the word lists only exist in English so far. */
export function isEnglish(text: string): boolean {
  const w = words(text.toLowerCase()).slice(0, 400);
  if (w.length < 20) return true;
  return w.filter((x) => EN_COMMON.has(x)).length / w.length >= 0.15;
}

const AD_NOTE = "YouTube decides ad suitability from context. This is a word and topic check, not a prediction.";

function lineWith(text: string, re: RegExp): string {
  return (sentences(text).find((s) => re.test(s)) ?? "").slice(0, 160);
}

/**
 * Ads on this video, from the advertiser-friendly content guidelines. Its own section: never part of the
 * draft verdict, never a fix, never Stop. Context (a factual video, or one with sources) keeps topic hits
 * in the script body from lowering the level; the title still counts.
 */
export function adSuitability(input: { title: string; description?: string; script?: string; factual: boolean }): AdSuitability {
  const script = input.script ?? "";
  const all = `${input.title}\n${input.description ?? ""}\n${script}`;
  if (!isEnglish(all)) return { level: "Not checked", reason: "language: the word lists are English only so far", lines: [], note: AD_NOTE };
  const lines: AdSuitability["lines"] = [];
  let level: AdLevel = "Likely full ads";
  const raise = (to: AdLevel) => {
    const order: AdLevel[] = ["Likely full ads", "May be limited", "Likely limited"];
    if (order.indexOf(to) > order.indexOf(level)) level = to;
  };
  // Profanity.
  if (STRONG_PROFANITY.test(input.title)) {
    raise("Likely limited");
    lines.push({ where: "title", category: "strong profanity", text: input.title });
  } else if (MODERATE_PROFANITY.test(input.title)) {
    raise("May be limited");
    lines.push({ where: "title", category: "profanity", text: input.title });
  }
  const tokens = words(script);
  const opening = tokens.slice(0, 75).join(" ");
  const anyProfanity = new RegExp(`${STRONG_PROFANITY.source}|${MODERATE_PROFANITY.source}`, "i");
  if (anyProfanity.test(opening)) {
    raise("May be limited");
    lines.push({ where: "opening", category: "profanity", text: lineWith(script, anyProfanity) });
  } else if (tokens.length) {
    const parts = 10;
    const size = Math.ceil(tokens.length / parts);
    let withProfanity = 0;
    for (let i = 0; i < parts; i++) if (anyProfanity.test(tokens.slice(i * size, (i + 1) * size).join(" "))) withProfanity++;
    if (withProfanity > parts / 2) {
      raise("May be limited");
      lines.push({ where: "script", category: "profanity", text: `Profanity in ${withProfanity} of ${parts} parts of the script.` });
    } else if (withProfanity) lines.push({ where: "script", category: "occasional profanity", text: lineWith(script, anyProfanity) });
  }
  // Topics.
  const firstMinute = tokens.slice(0, 150).join(" ");
  for (const [category, re] of Object.entries(AD_TOPICS)) {
    const global = new RegExp(re.source, "gi");
    const inTitle = (input.title.match(global) ?? []).length;
    const inOpening = (firstMinute.match(global) ?? []).length;
    const inScript = (script.match(global) ?? []).length;
    if (inTitle) {
      if (inTitle + inOpening >= 2) raise("May be limited");
      lines.push({ where: "title", category, text: input.title });
    }
    if (inOpening >= 2 && !input.factual) {
      raise("May be limited");
      lines.push({ where: "opening", category, text: lineWith(firstMinute, re) });
    } else if (inScript && !inTitle) lines.push({ where: "script", category, text: lineWith(script, re) });
  }
  return { level, lines: lines.slice(0, 8), note: AD_NOTE };
}
