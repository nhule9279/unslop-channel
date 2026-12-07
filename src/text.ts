/** Small text utilities. No dependencies, no network. */

const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu;

export function words(s: string): string[] {
  return s.match(WORD) ?? [];
}

export function sentences(s: string): string[] {
  return s
    .split(/(?<=[.?!…])\s+|\n+/)
    .map((x) => x.trim())
    .filter((x) => words(x).length > 0);
}

const isNumber = (w: string) => /^\p{N}/u.test(w);
const isCapitalized = (w: string) => /^\p{Lu}/u.test(w);
const NOT_PROPER = new Set(["i", "i'm", "i’m", "i'll", "i’ll", "i've", "i’ve", "i'd", "i’d"]);

/**
 * Tokens for script comparison. Numbers become "#" and proper nouns become "@",
 * so two scripts that differ only in the names and figures dropped into a
 * template still look alike. A word counts as a proper noun when it appears
 * capitalized in the middle of a sentence anywhere in the text.
 */
export interface TokenSpan {
  /** The masked token: "#" for a number, "@" for a proper noun (a run of them counts once), else the lowercase word. */
  tok: string;
  /** Character range in the text, end exclusive. A run of proper nouns spans all of them. */
  start: number;
  end: number;
}

const SENTENCE_BREAK = /(?<=[.?!…])\s+|\n+/g;

/** Sentences with their offsets, split the same way as sentences(). */
function sentenceRanges(s: string): { start: number; text: string }[] {
  const out: { start: number; text: string }[] = [];
  let from = 0;
  const push = (end: number) => {
    const raw = s.slice(from, end);
    const lead = raw.length - raw.trimStart().length;
    if (words(raw).length > 0) out.push({ start: from + lead, text: raw.trim() });
  };
  for (const m of s.matchAll(SENTENCE_BREAK)) {
    push(m.index!);
    from = m.index! + m[0].length;
  }
  push(s.length);
  return out;
}

/** maskedTokens with the character range of each token, so a finding can point at the words in the text. */
export function maskedTokenSpans(text: string): TokenSpan[] {
  const perSentence = sentenceRanges(text).map((r) => [...r.text.matchAll(WORD)].map((m) => ({ w: m[0], start: r.start + m.index!, end: r.start + m.index! + m[0].length })));
  const proper = new Set<string>();
  for (const ws of perSentence) {
    ws.forEach(({ w }, i) => {
      const low = w.toLowerCase();
      if (i > 0 && isCapitalized(w) && !NOT_PROPER.has(low)) proper.add(low);
    });
  }
  const out: TokenSpan[] = [];
  for (const ws of perSentence) {
    for (const { w, start, end } of ws) {
      const low = w.toLowerCase();
      const tok = isNumber(w) ? "#" : proper.has(low) ? "@" : low;
      const last = out[out.length - 1];
      if (tok === "@" && last?.tok === "@") {
        last.end = end;
        continue;
      }
      out.push({ tok, start, end });
    }
  }
  return out;
}

/**
 * Tokens for script comparison. Numbers become "#" and proper nouns become "@",
 * so two scripts that differ only in the names and figures dropped into a
 * template still look alike. A word counts as a proper noun when it appears
 * capitalized in the middle of a sentence anywhere in the text.
 */
export function maskedTokens(text: string): string[] {
  return maskedTokenSpans(text).map((t) => t.tok);
}

export function plainTokens(text: string): string[] {
  return words(text).map((w) => w.toLowerCase());
}

export function shingles(tokens: string[], k: number): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i + k <= tokens.length; i++) out.add(tokens.slice(i, i + k).join(" "));
  return out;
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  const [small, big] = a.size < b.size ? [a, b] : [b, a];
  for (const x of small) if (big.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

/** Longest common subsequence, returned as the shared tokens in order. */
export function lcs(a: string[], b: string[]): string[] {
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i]![j] = a[i] === b[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
    }
  }
  const out: string[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push(a[i]!);
      i++;
      j++;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) i++;
    else j++;
  }
  return out;
}

/** Function words. A title frame made only of these ("Why do we ...?") is not a template. */
export const STOPWORDS = new Set(
  `a an the and or but nor so yet if then than that this these those there here
  of in on at by for from to into onto with without within about over under after before between through during against across around behind beyond near off out up down
  is are was were be been being am do does did done doing have has had having can could will would shall should may might must
  i you he she it we they me him her us them my your his its our their mine yours ours theirs myself yourself
  who whom whose what which when where why how
  not no never ever always only just also too very more most much many some any all each every both few less least own same such still even really actually
  as s t don't doesn't didn't can't won't isn't aren't wasn't weren't it's that's you're we're they're i'm`
    .split(/\s+/)
    .filter(Boolean),
);

export function round(x: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}

/**
 * Map a "how bad" ratio onto a 0-100 strength with fixed anchor points:
 * 0 -> 100, reviewAt -> 70, failAt -> 40, 1 -> 0. Linear in between.
 */
export function strengthFromRatio(x: number, reviewAt: number, failAt: number): number {
  const lerp = (x0: number, y0: number, x1: number, y1: number) =>
    x1 === x0 ? y1 : y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  let s: number;
  if (x <= 0) s = 100;
  else if (x < reviewAt) s = lerp(0, 100, reviewAt, 70);
  else if (x < failAt) s = lerp(reviewAt, 70, failAt, 40);
  else if (x < 1) s = lerp(failAt, 40, 1, 0);
  else s = 0;
  return Math.round(s);
}

export function levelFromStrength(strength: number): "pass" | "review" | "fail" {
  return strength > 70 ? "pass" : strength > 40 ? "review" : "fail";
}

export function domainOf(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}
