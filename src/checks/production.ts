import type { Config } from "../config.ts";
import type { Evidence, CheckResult, Video } from "../types.ts";
import { levelFromStrength, round, strengthFromRatio } from "../text.ts";

import { tr } from "../i18n.ts";

export const MASS_PRODUCTION_ID = "mass-production";

/** Text of a description that is not shared, line for line, with most other videos. */
export function uniqueDescriptionChars(descriptions: string[]): number[] {
  const lineSets = descriptions.map((d) => new Set(d.split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter(Boolean)));
  const count = new Map<string, number>();
  for (const set of lineSets) for (const l of set) count.set(l, (count.get(l) ?? 0) + 1);
  const cutoff = Math.max(2, Math.ceil(descriptions.length / 2));
  return lineSets.map((set) => [...set].filter((l) => (count.get(l) ?? 0) < cutoff).reduce((s, l) => s + l.length, 0));
}

/**
 * Signs of batch output: uploads minutes apart, many uploads in a day, and
 * descriptions that are pure boilerplate. Uniform video length is reported
 * but never scored, because a consistent format is normal for a real channel.
 */
export function checkProduction(videos: Video[], config: Config): CheckResult {
  const cfg = config.thresholds.massProduction;
  const { t } = tr(config);
  const base = {
    id: MASS_PRODUCTION_ID,
    title: t("production.title"),
    policyArea: t("policy.massProduction"),
    kind: "measured" as const,
  };
  const dated = videos
    .filter((v) => v.publishedAt && !Number.isNaN(Date.parse(v.publishedAt)))
    .sort((a, b) => Date.parse(a.publishedAt!) - Date.parse(b.publishedAt!));
  if (dated.length < 5) {
    return { ...base, level: "skipped", skipReason: "few-videos", strength: null, summary: t("production.needs", { n: dated.length }), evidence: [], metrics: { videos: dated.length } };
  }
  const evidence: Evidence[] = [];
  let bursts = 0;
  for (let i = 1; i < dated.length; i++) {
    const gapMin = (Date.parse(dated[i]!.publishedAt!) - Date.parse(dated[i - 1]!.publishedAt!)) / 60000;
    if (gapMin < cfg.burstMinutes) {
      bursts++;
      if (evidence.length < 3) evidence.push({ ref: dated[i]!.id, label: dated[i]!.title, detail: t("production.burstDetail", { min: Math.round(gapMin), prev: dated[i - 1]!.title }) });
    }
  }
  const burstShare = bursts / (dated.length - 1);
  const perDay = new Map<string, number>();
  for (const v of dated) {
    const day = new Date(Date.parse(v.publishedAt!)).toISOString().slice(0, 10);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  const maxPerDay = Math.max(...perDay.values());

  // Several uploads inside any 24 hours, day after day. Uploads can be hours apart, so the
  // minutes-apart rule above does not see this. A rolling window avoids time zone edges.
  const times = dated.map((v) => Date.parse(v.publishedAt!));
  const inDayBurst = new Array<boolean>(times.length).fill(false);
  for (let i = 0, j = 0; i < times.length; i++) {
    while (j + 1 < times.length && times[j + 1]! - times[i]! < 24 * 3600 * 1000) j++;
    if (j - i + 1 >= cfg.perDayBurst) for (let k = i; k <= j; k++) inDayBurst[k] = true;
  }
  const dayBurstCount = inDayBurst.filter(Boolean).length;
  const dayBurstShare = dayBurstCount / dated.length;

  const unique = uniqueDescriptionChars(videos.map((v) => v.description ?? ""));
  const boilerCfg = config.thresholds.boilerplateDescriptions;
  const boilerShare = unique.filter((n) => n < boilerCfg.minUniqueChars).length / videos.length;

  let strength = strengthFromRatio(burstShare, cfg.reviewShare, cfg.failShare);
  const notes: string[] = [];
  if (bursts > 0) notes.push(t("production.bursts", { k: bursts, n: dated.length - 1, min: cfg.burstMinutes }));
  if (dayBurstShare >= cfg.perDayShareReview) {
    strength = Math.min(strength, 60);
    notes.push(t("production.dayBursts", { k: dayBurstCount, n: dated.length, per: cfg.perDayBurst }));
  }
  if (maxPerDay >= cfg.maxPerDayReview) {
    strength = Math.min(strength, 60);
    notes.push(t("production.maxPerDay", { n: maxPerDay }));
  }
  if (boilerShare >= boilerCfg.reviewShare) {
    strength = Math.min(strength, 60);
    notes.push(t("production.boiler", { pct: Math.round(boilerShare * 100) }));
  }
  const level = levelFromStrength(strength);
  // Daily bursts, many uploads in a day and boilerplate descriptions each cap the strength at 60.
  // Two or three of them together do not lower it further, so say so instead of leaving it unexplained.
  const capped = notes.length >= 2 && strength === 60;

  const durations = videos.map((v) => v.durationSeconds).filter((d): d is number => typeof d === "number" && d > 0);
  const metrics: CheckResult["metrics"] = { videos: dated.length, burstShare: round(burstShare), dayBurstShare: round(dayBurstShare), maxUploadsPerDay: maxPerDay, boilerplateDescriptionShare: round(boilerShare) };
  if (durations.length >= 5) {
    const mean = durations.reduce((s, d) => s + d, 0) / durations.length;
    const sd = Math.sqrt(durations.reduce((s, d) => s + (d - mean) ** 2, 0) / durations.length);
    metrics.durationVariation = round(sd / mean);
  }
  return {
    ...base,
    level,
    strength,
    summary: notes.length ? `${notes.join("; ")}.${capped ? " " + t("production.capped") : ""}` : t("production.none"),
    fix:
      level === "pass"
        ? undefined
        : t("production.fix"),
    evidence,
    metrics,
  };
}
