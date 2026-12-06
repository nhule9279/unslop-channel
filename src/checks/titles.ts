import type { Config } from "../config.ts";
import type { Evidence, SignalResult, Video } from "../types.ts";
import { STOPWORDS, lcs, levelFromScore, round, scoreFromRatio, words } from "../text.ts";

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
 * Title templating is a flag, not a verdict. On its own it can never go below
 * "review": repeated titles only count against a channel when the scripts
 * behind them repeat too (pass scriptRepetitionLevel to corroborate).
 */
export function checkTitles(videos: Video[], config: Config, scriptRepetitionLevel?: SignalResult["level"]): SignalResult {
  const cfg = config.thresholds.titleTemplate;
  const base = {
    id: TITLE_TEMPLATE_ID,
    title: "Title templating",
    policyArea: "Inauthentic content: generic or repetitive",
    kind: "measured" as const,
  };
  if (videos.length < 5) {
    return { ...base, level: "skipped", score: null, summary: `Needs at least 5 videos; found ${videos.length}.`, evidence: [], metrics: { videos: videos.length } };
  }
  const titles = videos.map((v) => v.title);
  const top = titleClusters(titles, cfg)[0] ?? [];
  const share = top.length >= 3 ? top.length / titles.length : 0;
  const corroborated = scriptRepetitionLevel === "fail" || scriptRepetitionLevel === "review";
  let score = scoreFromRatio(share, cfg.reviewShare, cfg.failShare);
  if (!corroborated) score = Math.max(score, 41);
  const level = levelFromScore(score);
  const evidence: Evidence[] = share > 0 ? top.slice(0, 5).map((i) => ({ ref: videos[i]!.id, label: videos[i]!.title })) : [];
  const pct = Math.round(share * 100);
  let summary: string;
  if (share === 0) summary = "No title template is shared by three or more recent videos.";
  else if (level === "pass") summary = `${pct}% of recent titles share one template, below the review threshold.`;
  else if (corroborated) summary = `${pct}% of recent titles share one template, and the scripts behind them also repeat.`;
  else if (scriptRepetitionLevel === "pass") summary = `${pct}% of recent titles share one template, but the scripts behind them differ. A consistent title format is allowed.`;
  else summary = `${pct}% of recent titles share one template. This is only a flag: supply transcripts to check whether the videos themselves repeat.`;
  return {
    ...base,
    level: scriptRepetitionLevel === "pass" && level !== "pass" ? "info" : level,
    score: scriptRepetitionLevel === "pass" ? Math.max(score, 71) : score,
    summary,
    fix:
      level === "pass" || scriptRepetitionLevel === "pass"
        ? undefined
        : "Give each video its own question or claim in the title, and make sure the script is not the same outline with the subject swapped. Run the check again with transcripts to confirm.",
    evidence,
    metrics: { titles: titles.length, topClusterSize: top.length >= 3 ? top.length : 0, topClusterShare: round(share), corroboratedByScripts: corroborated },
  };
}
