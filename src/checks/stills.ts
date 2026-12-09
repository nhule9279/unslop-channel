import type { Config } from "../config.ts";
import { hashDistance, isHash } from "../phash.ts";
import { round, strengthFromRatio, levelFromStrength } from "../text.ts";
import type { Evidence, CheckResult, Video } from "../types.ts";
import { withoutEdges } from "./footage.ts";

import { tr } from "../i18n.ts";

export const STILL_FRAMES_ID = "still-frames";

type StillCfg = Config["thresholds"]["stillFrames"];

export interface Held {
  /** Share of the video's frames that sit in held pictures. */
  heldShare: number;
  /** Different pictures among the held ones, clustered across the whole video. */
  distinct: number;
  /** Length of the frames counted, in minutes, after intro and outro are dropped. */
  minutes: number;
  /** Different held pictures needed for a slideshow-like video of this length. */
  need: number;
  /** Seconds per held picture, on average. */
  secondsPerPicture: number;
}

/**
 * Held pictures in one video: runs of the same picture shown for at least minHoldSeconds.
 * A run is measured against its first frame. Different pictures are clustered against every
 * other held picture, so a fixed camera that drifts and comes back stays one picture.
 */
export function heldImages(frames: NonNullable<Video["frames"]>, cfg: StillCfg, maxDistance: number, edgeSeconds: number): Held {
  const hashes = withoutEdges(frames, edgeSeconds).filter(isHash);
  const interval = frames.intervalSeconds > 0 ? frames.intervalSeconds : 1;
  const minRun = Math.max(2, Math.ceil(cfg.minHoldSeconds / interval));
  const held: string[] = [];
  let heldFrames = 0;
  for (let i = 0; i < hashes.length; ) {
    let j = i + 1;
    while (j < hashes.length && hashDistance(hashes[i]!, hashes[j]!) <= maxDistance) j++;
    if (j - i >= minRun) {
      held.push(hashes[i]!);
      heldFrames += j - i;
    }
    i = j;
  }
  const clusters: string[] = [];
  for (const h of held) if (!clusters.some((c) => hashDistance(c, h) <= maxDistance)) clusters.push(h);
  const minutes = (hashes.length * interval) / 60;
  return {
    heldShare: hashes.length ? heldFrames / hashes.length : 0,
    distinct: clusters.length,
    minutes: round(minutes, 2),
    need: Math.max(3, Math.ceil((cfg.minDistinctPer10Min * minutes) / 10)),
    secondsPerPicture: held.length ? (heldFrames * interval) / held.length : 0,
  };
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2) : 0;
};

/**
 * Videos made mostly of different still pictures held one after another, a slideshow under narration.
 * Reported as Info until calibration supports scoring it (thresholds.stillFrames.scored). When scored, a flag only,
 * never High risk: YouTube allows still pictures, and the numbers are not calibrated on outcomes.
 * Music channels are left out, and Shorts have too few frames to count.
 */
export function checkStills(videos: Video[], config: Config, genre?: string): CheckResult {
  const cfg = config.thresholds.stillFrames;
  const { maxDistance, edgeSeconds } = config.thresholds.visualReuse;
  const { t } = tr(config);
  const base = { id: STILL_FRAMES_ID, title: t("stills.title"), policyArea: t("policy.repetitive"), kind: "measured" as const };
  const usable = videos.filter((v) => v.frames && v.frames.hashes.filter(isHash).length >= 10 && !(v.durationSeconds !== undefined && v.durationSeconds <= 60));
  if (usable.length < 5) {
    return { ...base, level: "skipped", skipReason: "no-frames", strength: null, summary: t("stills.needs", { n: usable.length }), evidence: [], metrics: { videosWithFrames: usable.length } };
  }
  const measured = usable.map((v) => ({ v, h: heldImages(v.frames!, cfg, maxDistance, edgeSeconds) }));
  const slides = measured.filter(({ h }) => h.heldShare >= cfg.videoShare && h.distinct >= h.need);
  const share = slides.length / measured.length;
  const meanHeld = measured.reduce((s, { h }) => s + h.heldShare, 0) / measured.length;
  const perPicture = median(slides.map(({ h }) => h.secondsPerPicture));
  const metrics = { videosWithFrames: usable.length, slideshowVideos: slides.length, slideshowShare: round(share), meanHeldShare: round(meanHeld), medianSecondsPerPicture: round(perPicture, 1) };
  const found = t("stills.found", { k: slides.length, n: usable.length });
  const pace = t("stills.pace", { s: Math.round(perPicture) });
  const held = (h: Held) => t("stills.held", { pct: Math.round(h.heldShare * 100), n: h.distinct });
  if (genre === "music") {
    return { ...base, level: "info", strength: null, summary: `${found}. ${t("stills.music")}`, evidence: [], metrics };
  }
  if (!cfg.scored) {
    const listed = [...slides].sort((a, b) => b.h.heldShare - a.h.heldShare || a.v.id.localeCompare(b.v.id)).slice(0, 5);
    return {
      ...base,
      level: "info",
      strength: null,
      summary: `${found}${slides.length ? ` (${pace})` : ""}. ${t("stills.calibrating")}`,
      evidence: listed.map(({ v, h }) => ({ ref: v.id, label: v.title, detail: held(h) })),
      metrics,
    };
  }
  // Low risk at most: the strength stops at 41 however many videos are slideshows.
  const strength = Math.max(strengthFromRatio(share, cfg.reviewShare, 1), 41);
  const level = levelFromStrength(strength);
  const evidence: Evidence[] =
    level === "pass"
      ? []
      : [...slides]
          .sort((a, b) => b.h.heldShare - a.h.heldShare || a.v.id.localeCompare(b.v.id))
          .slice(0, 5)
          .map(({ v, h }) => ({ ref: v.id, label: v.title, detail: held(h) }));
  return {
    ...base,
    level,
    strength,
    summary: level === "pass" ? t("stills.below", { found }) : `${found} (${pace}).`,
    fix:
      level === "pass"
        ? undefined
        : t("stills.fix"),
    evidence,
    metrics,
  };
}
