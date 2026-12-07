import type { Config } from "../config.ts";
import type { Evidence, CheckResult } from "../types.ts";
import { jaccard, levelFromStrength, maskedTokens, round, strengthFromRatio, shingles } from "../text.ts";

export const SCRIPT_REPETITION_ID = "script-repetition";

export interface Doc {
  ref: string;
  label: string;
  text: string;
  /** Caption times, when the text came from captions: used only to say where a shared passage sits. */
  cues?: { t: number; text: string }[];
}

export interface Pair {
  a: string;
  b: string;
  similarity: number;
}

/**
 * Shingles that sit in the intro or outro of at least half the scripts (three or more scripts):
 * a shared intro or outro is allowed by policy, so these are not counted as shared phrasing.
 */
export function sharedIntroOutro(tokens: string[][], cfg: Config["thresholds"]["scriptRepetition"]): Set<string> {
  const out = new Set<string>();
  if (tokens.length < 3) return out;
  const zoneCount = new Map<string, number>();
  tokens.forEach((t) => {
    // An intro or outro is at most a quarter of the script each. Without this cap a short script
    // would count as all intro and outro, and a fully templated short video would slip through.
    const n = Math.min(cfg.introOutroWords, Math.floor(t.length / 4));
    const zone = new Set([...shingles(t.slice(0, n), cfg.shingleSize), ...shingles(t.slice(t.length - n), cfg.shingleSize)]);
    for (const s of zone) zoneCount.set(s, (zoneCount.get(s) ?? 0) + 1);
  });
  const cutoff = Math.max(2, Math.ceil(tokens.length / 2));
  for (const [s, c] of zoneCount) if (c >= cutoff) out.add(s);
  return out;
}

/**
 * Pairwise similarity of scripts after masking names and numbers.
 * A shared intro or outro is allowed by policy, so shingles that sit in the
 * first or last N words of at least half the scripts are dropped first.
 */
export function compareScripts(docs: Doc[], cfg: Config["thresholds"]["scriptRepetition"]): { pairs: Pair[]; nearest: number[] } {
  const tokens = docs.map((d) => maskedTokens(d.text));
  const sets = tokens.map((t) => shingles(t, cfg.shingleSize));
  const allowed = sharedIntroOutro(tokens, cfg);
  for (const s of allowed) for (const set of sets) set.delete(s);
  const pairs: Pair[] = [];
  const nearest = docs.map(() => 0);
  for (let i = 0; i < docs.length; i++)
    for (let j = i + 1; j < docs.length; j++) {
      const similarity = round(jaccard(sets[i]!, sets[j]!), 3);
      pairs.push({ a: docs[i]!.ref, b: docs[j]!.ref, similarity });
      nearest[i] = Math.max(nearest[i]!, similarity);
      nearest[j] = Math.max(nearest[j]!, similarity);
    }
  pairs.sort((x, y) => y.similarity - x.similarity || x.a.localeCompare(y.a) || x.b.localeCompare(y.b));
  return { pairs, nearest };
}

/** A transcript shorter than this many words (after masking) is too short to compare: a jingle, a one-line short. */
export const MIN_SCRIPT_WORDS = 50;

export function checkScripts(docs: Doc[], config: Config): CheckResult {
  const cfg = config.thresholds.scriptRepetition;
  const base = {
    id: SCRIPT_REPETITION_ID,
    title: "Script repetition",
    policyArea: "Generic or Repetitive Content",
    kind: "measured" as const,
  };
  const usable = docs.filter((d) => maskedTokens(d.text).length >= MIN_SCRIPT_WORDS);
  const tooShort = docs.length - usable.length;
  if (usable.length < 2) {
    return {
      ...base,
      level: "skipped",
      strength: null,
      summary: `Needs transcripts or scripts for at least 2 videos; found ${usable.length}${tooShort ? ` (${tooShort} more too short to compare, under ${MIN_SCRIPT_WORDS} words)` : ""}. Pass them with --transcripts.`,
      evidence: [],
      metrics: { scripts: usable.length, tooShort },
    };
  }
  const { pairs, nearest } = compareScripts(usable, cfg);
  const meanNearest = nearest.reduce((s, x) => s + x, 0) / nearest.length;
  const alike = nearest.filter((x) => x >= cfg.review).length;
  const strength = strengthFromRatio(meanNearest, cfg.review, cfg.fail);
  const level = levelFromStrength(strength);
  const label = (ref: string) => usable.find((d) => d.ref === ref)?.label ?? ref;
  const evidence: Evidence[] = pairs
    .filter((p) => p.similarity >= cfg.review)
    .slice(0, 5)
    .map((p) => ({ ref: `${p.a} + ${p.b}`, label: `"${label(p.a)}" and "${label(p.b)}"`, detail: `${Math.round(p.similarity * 100)}% of masked 5-word sequences are shared` }));
  return {
    ...base,
    level,
    strength,
    summary:
      level === "pass"
        ? `${alike} of ${usable.length} scripts closely match another one. On average a script shares ${Math.round(meanNearest * 100)}% of its phrasing with its closest sibling once names and numbers are masked.`
        : `${alike} of ${usable.length} scripts read like another one with the subject swapped. On average a script shares ${Math.round(meanNearest * 100)}% of its phrasing with its closest sibling once names and numbers are masked.`,
    fix: level === "pass" ? undefined : "Write each script from its own research instead of filling a fixed outline. Start with the pairs listed as evidence: change the structure and the argument, not just the nouns.",
    evidence,
    metrics: { scripts: usable.length, scriptsMatchingAnother: alike, meanNearestSimilarity: round(meanNearest, 3), maxPairSimilarity: pairs[0]?.similarity ?? 0 },
  };
}
