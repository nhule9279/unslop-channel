import type { Config } from "../config.ts";
import { hashDistance, isHash } from "../phash.ts";
import type { Evidence, CheckResult, Video } from "../types.ts";
import { levelFromStrength, round, strengthFromRatio } from "../text.ts";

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
 * Like title templating this is a flag, never a Stop: YouTube publishes no example
 * about thumbnail layouts, and a consistent look is normal branding. It is cleared
 * when the scripts behind the videos are shown to differ.
 */
export function checkThumbnails(videos: Video[], config: Config, scriptRepetitionLevel?: CheckResult["level"]): CheckResult {
  const cfg = config.thresholds.thumbnailSimilarity;
  const base = {
    id: THUMBNAIL_SIMILARITY_ID,
    title: "Look-alike thumbnails",
    policyArea: "Generic or Repetitive Content",
    kind: "measured" as const,
  };
  const hashed = videos.filter((v) => isHash(v.thumbnailHash));
  if (hashed.length < 5) {
    return { ...base, level: "skipped", strength: null, summary: `Needs the thumbnails of at least 5 videos; read ${hashed.length}.`, evidence: [], metrics: { thumbnails: hashed.length } };
  }
  const group = largestThumbnailGroup(hashed.map((v) => v.thumbnailHash!), cfg.maxDistance);
  const share = group.length >= 3 ? group.length / hashed.length : 0;
  // Never below "Fix first": the strength stops at 41 even when every thumbnail matches.
  const strength = Math.max(strengthFromRatio(share, cfg.reviewShare, 1), 41);
  const level = levelFromStrength(strength);
  const cleared = scriptRepetitionLevel === "pass";
  const corroborated = scriptRepetitionLevel === "fail" || scriptRepetitionLevel === "review";
  const count = `${group.length} of ${hashed.length}`;
  let summary: string;
  if (share === 0) summary = "No thumbnail layout is shared by three or more recent videos.";
  else if (level === "pass") summary = `${count} recent thumbnails share one layout, below the threshold.`;
  else if (corroborated) summary = `${count} recent thumbnails share one layout, and the scripts behind them also repeat.`;
  else if (cleared) summary = `${count} recent thumbnails share one layout, but the scripts behind them differ. A consistent thumbnail style is allowed.`;
  else summary = `${count} recent thumbnails share one layout. This is only a flag: supply transcripts to check whether the videos themselves repeat.`;
  const evidence: Evidence[] = share > 0 && level !== "pass" ? group.slice(0, 5).map((i) => ({ ref: hashed[i]!.id, label: hashed[i]!.title })) : [];
  return {
    ...base,
    level: cleared && level !== "pass" ? "info" : level,
    strength: cleared ? Math.max(strength, 71) : strength,
    summary,
    fix:
      level === "pass" || cleared
        ? undefined
        : "Keep the brand (font, colours, logo) but build each thumbnail around a picture that belongs to that video, so that two of them cannot be told apart only by the text. Run the check again with transcripts to confirm the videos themselves differ.",
    evidence,
    metrics: { thumbnails: hashed.length, largestGroupSize: group.length >= 3 ? group.length : 0, largestGroupShare: round(share), maxDistance: cfg.maxDistance, corroboratedByScripts: corroborated },
  };
}
