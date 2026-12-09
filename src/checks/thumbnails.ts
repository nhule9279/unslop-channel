import type { Config } from "../config.ts";
import { hashDistance, isHash } from "../phash.ts";
import type { Evidence, CheckResult, Video } from "../types.ts";
import { levelFromStrength, round, strengthFromRatio } from "../text.ts";

import { tr } from "../i18n.ts";

export const THUMBNAIL_SIMILARITY_ID = "thumbnail-similarity";

/**
 * The largest group of thumbnails that all sit within maxDistance of one of them.
 * A group is built around a single thumbnail on purpose: chaining A~B, B~C, C~D
 * would let a slow drift in style join pictures that no longer look alike.
 */
export function largestThumbnailGroup(hashes: string[], maxDistance: number): number[] {
  let best: number[] = [];
  for (let i = 0; i < hashes.length; i++) {
    const group = hashes.map((h, j) => (hashDistance(hashes[i]!, h) <= maxDistance ? j : -1)).filter((j) => j >= 0);
    if (group.length > best.length) best = group;
  }
  return best;
}

/**
 * Thumbnails that share one layout, measured on a perceptual hash of each picture.
 * Like title templating this is a flag, never High risk: YouTube publishes no example
 * about thumbnail layouts, and a consistent look is normal branding. It is cleared
 * when the scripts behind the videos are shown to differ.
 */
export function checkThumbnails(videos: Video[], config: Config, scriptRepetitionLevel?: CheckResult["level"]): CheckResult {
  const cfg = config.thresholds.thumbnailSimilarity;
  const { t } = tr(config);
  const base = {
    id: THUMBNAIL_SIMILARITY_ID,
    title: t("thumbs.title"),
    policyArea: t("policy.repetitive"),
    kind: "measured" as const,
  };
  const hashed = videos.filter((v) => isHash(v.thumbnailHash));
  if (hashed.length < 5) {
    return { ...base, level: "skipped", skipReason: "no-thumbnails", strength: null, summary: t("thumbs.needs", { n: hashed.length }), evidence: [], metrics: { thumbnails: hashed.length } };
  }
  const group = largestThumbnailGroup(hashed.map((v) => v.thumbnailHash!), cfg.maxDistance);
  const share = group.length >= 3 ? group.length / hashed.length : 0;
  // Low risk at most: the strength stops at 41 even when every thumbnail matches.
  const strength = Math.max(strengthFromRatio(share, cfg.reviewShare, 1), 41);
  const level = levelFromStrength(strength);
  const cleared = scriptRepetitionLevel === "pass";
  const corroborated = scriptRepetitionLevel === "fail" || scriptRepetitionLevel === "review";
  const count = { k: group.length, n: hashed.length };
  let summary: string;
  if (share === 0) summary = t("thumbs.none");
  else if (level === "pass") summary = t("thumbs.below", count);
  else if (corroborated) summary = t("thumbs.corroborated", count);
  else if (cleared) summary = t("thumbs.scriptsDiffer", count);
  else summary = t("thumbs.flagOnly", count);
  const evidence: Evidence[] = share > 0 && level !== "pass" ? group.slice(0, 5).map((i) => ({ ref: hashed[i]!.id, label: hashed[i]!.title })) : [];
  return {
    ...base,
    level: cleared && level !== "pass" ? "info" : level,
    strength: cleared ? Math.max(strength, 71) : strength,
    summary,
    fix:
      level === "pass" || cleared
        ? undefined
        : t("thumbs.fix"),
    evidence,
    metrics: { thumbnails: hashed.length, largestGroupSize: group.length >= 3 ? group.length : 0, largestGroupShare: round(share), maxDistance: cfg.maxDistance, corroboratedByScripts: corroborated },
  };
}
