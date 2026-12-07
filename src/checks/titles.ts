import type { Config } from "../config.ts";
import type { Evidence, CheckResult, Video } from "../types.ts";
import { STOPWORDS, lcs, levelFromStrength, round, strengthFromRatio, words } from "../text.ts";

export const TITLE_TEMPLATE_ID = "title-templating";

function titleTokens(title: string): string[] {
  return words(title).map((w) => (/^\p{N}/u.test(w) ? "#" : w.toLowerCase()));
}

const isContent = (t: string) => t === "#" || !STOPWORDS.has(t);

/**
 * Two titles are a "template pair" when most of their words line up AND the
 * shared part contains real content words. "Top 10 Facts About Mars" and
 * "Top 7 Facts About Venus" pair up. "Why Do We Dream?" and "Why Do We Yawn?"
 * do not: the shared frame is only function words, and one question per video
 * is exactly what the policy allows.
 */
export function isTemplatePair(a: string, b: string, cfg: Config["thresholds"]["titleTemplate"]): boolean {
  const ta = titleTokens(a);
  const tb = titleTokens(b);
  if (ta.length < 3 || tb.length < 3) return false;
  const shared = lcs(ta, tb);
  const similarity = shared.length / Math.max(ta.length, tb.length);
  return similarity >= cfg.pairSimilarity && shared.filter(isContent).length >= cfg.minSharedContentTokens;
}

/** Connected groups of template pairs, largest first. */
export function titleClusters(titles: string[], cfg: Config["thresholds"]["titleTemplate"]): number[][] {
  const parent = titles.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
  for (let i = 0; i < titles.length; i++)
    for (let j = i + 1; j < titles.length; j++)
      if (isTemplatePair(titles[i]!, titles[j]!, cfg)) parent[find(i)] = find(j);
  const groups = new Map<number, number[]>();
  titles.forEach((_, i) => {
    const r = find(i);
    groups.set(r, [...(groups.get(r) ?? []), i]);
  });
  return [...groups.values()].sort((x, y) => y.length - x.length || x[0]! - y[0]!);
}

/**
 * The phrase repeated in the most titles, wherever it sits: a suffix such as "True Crime Documentary",
 * a segment after "|", or a run of the same hashtags. LCS pairing misses these when the rest of the
 * title is long. A phrase needs three or more words with at least two content words, so a shared
 * topic word or a question frame ("Why do we") does not count. Words from the channel's own name
 * are ignored: signing every title with the channel name is branding, not a template.
 */
export function repeatedPhrase(titles: string[], channelTitle = ""): { phrase: string; indices: number[] } | null {
  const brand = new Set(titleTokens(channelTitle));
  const seen = new Map<string, Set<number>>();
  titles.forEach((title, i) => {
    const t = titleTokens(title);
    for (let n = 3; n <= 6; n++)
      for (let k = 0; k + n <= t.length; k++) {
        const gram = t.slice(k, k + n);
        if (gram.filter((w) => isContent(w) && w !== "#" && !brand.has(w)).length < 2) continue;
        const key = gram.join(" ");
        seen.set(key, (seen.get(key) ?? new Set()).add(i));
      }
  });
  let best: { phrase: string; indices: number[] } | null = null;
  for (const [phrase, set] of seen) {
    if (set.size < 3) continue;
    // Most titles first, then the longest phrase, so the evidence quotes the whole repeated part.
    if (!best || set.size > best.indices.length || (set.size === best.indices.length && phrase.length > best.phrase.length)) best = { phrase, indices: [...set].sort((a, b) => a - b) };
  }
  return best;
}

/**
 * Several small templates that each stay under the three-video threshold but together cover a
 * large part of the channel: three pairs in fifteen titles, for example. A group whose titles
 * are the same apart from a number ("..., Part 1" and "..., Part 2") is a multi-part video,
 * not a template, and is left out.
 */
export function smallTemplates(titles: string[], cfg: Config["thresholds"]["titleTemplate"]): number[][] {
  const multiPart = (g: number[]) => new Set(g.map((i) => titleTokens(titles[i]!).join(" "))).size === 1;
  return titleClusters(titles, cfg).filter((g) => g.length >= 2 && !multiPart(g));
}

/** Indices of videos whose title is exactly the same as another video's (case and spacing ignored). */
export function duplicateTitles(titles: string[]): number[] {
  const groups = new Map<string, number[]>();
  titles.forEach((t, i) => {
    // Numbers are kept: "Part 1" and "Part 2" are not duplicates.
    const key = words(t).join(" ").toLowerCase();
    if (key) groups.set(key, [...(groups.get(key) ?? []), i]);
  });
  return [...groups.values()].filter((g) => g.length >= 2).flat().sort((a, b) => a - b);
}

/**
 * Title templating is a flag, not a verdict. On its own it can never go below
 * "review": repeated titles only count against a channel when the scripts
 * behind them repeat too (pass scriptRepetitionLevel to corroborate).
 */
export function checkTitles(videos: Video[], config: Config, scriptRepetitionLevel?: CheckResult["level"], channelTitle = ""): CheckResult {
  const cfg = config.thresholds.titleTemplate;
  const base = {
    id: TITLE_TEMPLATE_ID,
    title: "Title templating",
    policyArea: "Generic or Repetitive Content",
    kind: "measured" as const,
  };
  if (videos.length < 5) {
    return { ...base, level: "skipped", strength: null, summary: `Needs at least 5 videos; found ${videos.length}.`, evidence: [], metrics: { videos: videos.length } };
  }
  const titles = videos.map((v) => v.title);
  const cluster = titleClusters(titles, cfg)[0] ?? [];
  const phrase = repeatedPhrase(titles, channelTitle);
  const byPhrase = phrase !== null && phrase.indices.length > cluster.length;
  let top = byPhrase ? phrase.indices : cluster;
  // No single template is big enough: look at several small ones together. The threshold of
  // three videos per template still applies to a single template.
  const small = smallTemplates(titles, cfg);
  const smallCount = small.reduce((s, g) => s + g.length, 0);
  const bySmall = small.length >= 2 && smallCount > top.length && smallCount / titles.length >= cfg.reviewShare;
  if (bySmall) top = small.flat().sort((a, b) => a - b);
  const share = top.length >= 3 ? top.length / titles.length : 0;
  const dupes = duplicateTitles(titles);
  const corroborated = scriptRepetitionLevel === "fail" || scriptRepetitionLevel === "review";
  let strength = strengthFromRatio(share, cfg.reviewShare, cfg.failShare);
  // Two videos with the very same title are worth a look however small their share is.
  if (dupes.length) strength = Math.min(strength, 60);
  // Small templates added together are weaker evidence than one big template: a flag at most.
  if (bySmall) strength = Math.max(strength, 41);
  if (!corroborated) strength = Math.max(strength, 41);
  const level = levelFromStrength(strength);
  const shown = bySmall ? small.flatMap((g) => g.slice(0, 2)).slice(0, 6) : top.slice(0, 5);
  const evidence: Evidence[] = share > 0 ? shown.map((i) => ({ ref: videos[i]!.id, label: videos[i]!.title })) : [];
  for (const i of dupes.slice(0, 4)) if (!evidence.some((e) => e.ref === videos[i]!.id)) evidence.push({ ref: videos[i]!.id, label: videos[i]!.title, detail: "same title as another video" });
  const what = bySmall ? `fall into ${small.length} small title templates` : byPhrase ? `repeat the phrase "${phrase.phrase}"` : "share one template";
  const pct = `${top.length} of ${titles.length}`;
  const dupeNote = dupes.length ? ` ${dupes.length} videos have exactly the same title as another one.` : "";
  let summary: string;
  if (share === 0 && dupes.length) summary = `${dupes.length} of ${titles.length} recent videos have exactly the same title as another one.`;
  else if (share === 0) summary = "No title template is shared by three or more recent videos.";
  else if (level === "pass") summary = `${pct} recent titles ${what}, below the threshold.`;
  else if (corroborated) summary = `${pct} recent titles ${what}, and the scripts behind them also repeat.`;
  else if (scriptRepetitionLevel === "pass") summary = `${pct} recent titles ${what}, but the scripts behind them differ. A consistent title format is allowed.`;
  else summary = `${pct} recent titles ${what}. This is only a flag: supply transcripts to check whether the videos themselves repeat.`;
  if (share > 0) summary += dupeNote;
  return {
    ...base,
    level: scriptRepetitionLevel === "pass" && level !== "pass" ? "info" : level,
    strength: scriptRepetitionLevel === "pass" ? Math.max(strength, 71) : strength,
    summary,
    fix:
      level === "pass" || scriptRepetitionLevel === "pass"
        ? undefined
        : "Give each video its own question or claim in the title, and make sure the script is not the same outline with the subject swapped. Run the check again with transcripts to confirm.",
    evidence,
    metrics: { titles: titles.length, topClusterSize: top.length >= 3 ? top.length : 0, topClusterShare: round(share), smallTemplates: bySmall ? small.length : 0, duplicateTitles: dupes.length, corroboratedByScripts: corroborated },
  };
}
