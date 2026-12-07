import type { Config } from "../config.ts";
import { isHash } from "../phash.ts";
import type { Evidence, SignalResult, Video } from "../types.ts";
import { levelFromScore, round, scoreFromRatio } from "../text.ts";

export const VISUAL_REUSE_ID = "visual-reuse";

/** A hash as two 32-bit halves, so that many comparisons stay fast. */
type Bits = [number, number];
const toBits = (h: string): Bits => [parseInt(h.slice(0, 8), 16), parseInt(h.slice(8), 16)];
function popcount(x: number): number {
  x -= (x >>> 1) & 0x55555555;
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}
const distance = (a: Bits, b: Bits) => popcount(a[0] ^ b[0]) + popcount(a[1] ^ b[1]);

/** Share of the video where one frame is the same picture as the frame before it. Flat frames are left out. */
export function stillShare(hashes: string[], maxDistance: number): number {
  let pairs = 0;
  let still = 0;
  for (let i = 1; i < hashes.length; i++) {
    if (!isHash(hashes[i]) || !isHash(hashes[i - 1])) continue;
    pairs++;
    if (distance(toBits(hashes[i]!), toBits(hashes[i - 1]!)) <= maxDistance) still++;
  }
  return pairs ? still / pairs : 0;
}

interface Shot {
  bits: Bits;
  /** How many frames of the video show this shot. */
  frames: number;
}

/** The distinct shots of one video: frames that are the same picture are counted as one shot. */
export function shotsOf(hashes: string[], maxDistance: number): Shot[] {
  const shots: Shot[] = [];
  for (const h of hashes) {
    if (!isHash(h)) continue;
    const bits = toBits(h);
    const known = shots.find((s) => distance(s.bits, bits) <= maxDistance);
    if (known) known.frames++;
    else shots.push({ bits, frames: 1 });
  }
  return shots;
}

/** Drop the first and last edgeSeconds, where an intro or outro sits. A video too short for that is kept whole. */
export function withoutEdges(frames: NonNullable<Video["frames"]>, edgeSeconds: number): string[] {
  const skip = frames.intervalSeconds > 0 ? Math.ceil(edgeSeconds / frames.intervalSeconds) : 0;
  return frames.hashes.length > skip * 4 ? frames.hashes.slice(skip, frames.hashes.length - skip) : frames.hashes;
}

/**
 * For each video, the share of its frames whose shot also appears in another video of the channel.
 * Up to BRANDING_SHOTS shots seen in half of the videos or more are treated as branding (a logo
 * card, a studio set, a recurring background) and are not counted, in the same way a shared intro
 * is ignored in scripts.
 */
const BRANDING_SHOTS = 5;
export function reuseShares(videos: string[][], maxDistance: number): number[] {
  const shots = videos.map((h) => shotsOf(h, maxDistance));
  const seenIn = shots.map((list) => list.map(() => 0));
  for (let a = 0; a < shots.length; a++)
    for (let b = a + 1; b < shots.length; b++) {
      const hitB = new Set<number>();
      for (let i = 0; i < shots[a]!.length; i++) {
        let hit = false;
        for (let j = 0; j < shots[b]!.length; j++)
          if (distance(shots[a]![i]!.bits, shots[b]![j]!.bits) <= maxDistance) {
            hit = true;
            hitB.add(j);
          }
        if (hit) seenIn[a]![i]!++;
      }
      for (const j of hitB) seenIn[b]![j]!++;
    }
  const most = Math.max(2, Math.floor(videos.length / 2));
  return shots.map((list, v) => {
    const total = list.reduce((s, x) => s + x.frames, 0);
    // A handful of shots seen in most videos is branding. Dozens of them is a shared pool of clips.
    const everywhere = list.filter((_, i) => seenIn[v]![i]! >= most).length;
    const isBranding = (i: number) => seenIn[v]![i]! >= most && everywhere <= BRANDING_SHOTS;
    const reused = list.reduce((s, x, i) => s + (seenIn[v]![i]! >= 1 && !isBranding(i) ? x.frames : 0), 0);
    return total ? reused / total : 0;
  });
}

/**
 * Footage shared between a channel's own videos, measured on small preview frames.
 * A flag only, never a Stop: the thresholds are not calibrated on outcomes yet, and preview
 * frames are tiny. How much of a video is a still picture is reported and never scored,
 * because a creator talking to a fixed camera is "still" in the same way a slideshow is.
 */
export function checkFootage(videos: Video[], config: Config): SignalResult {
  const cfg = config.thresholds.visualReuse;
  const base = {
    id: VISUAL_REUSE_ID,
    title: "Reused footage",
    policyArea: "Reused Content; Generic or Repetitive Content",
    kind: "measured" as const,
  };
  const usable = videos.filter((v) => v.frames && v.frames.hashes.filter(isHash).length >= 10);
  if (usable.length < 5) {
    return { ...base, level: "skipped", score: null, summary: `Needs preview frames of at least 5 videos; read ${usable.length}.`, evidence: [], metrics: { videosWithFrames: usable.length } };
  }
  const bodies = usable.map((v) => withoutEdges(v.frames!, cfg.edgeSeconds));
  const shares = reuseShares(bodies, cfg.maxDistance);
  const mean = shares.reduce((s, x) => s + x, 0) / shares.length;
  const heavy = shares.filter((x) => x >= 0.5).length;
  const stills = usable.map((v) => stillShare(v.frames!.hashes, cfg.maxDistance));
  const meanStill = stills.reduce((s, x) => s + x, 0) / stills.length;
  const frames = usable.reduce((s, v) => s + v.frames!.hashes.length, 0);
  // Never below "Fix first": the score stops at 41 however much is shared.
  const score = Math.max(scoreFromRatio(mean, cfg.reviewShare, 1), 41);
  const level = levelFromScore(score);
  const order = shares.map((x, i) => [x, i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const evidence: Evidence[] =
    level === "pass" ? [] : order.slice(0, 5).filter(([x]) => x >= cfg.reviewShare).map(([x, i]) => ({ ref: usable[i]!.id, label: usable[i]!.title, detail: `${Math.round(x * 100)}% of its frames also appear in another video` }));
  const stillNote = ` On average ${Math.round(meanStill * 100)}% of a video shows the same picture as the moment before (reported, not scored).`;
  return {
    ...base,
    level,
    score,
    summary:
      (level === "pass"
        ? `On average ${Math.round(mean * 100)}% of a video's frames also appear in another video of the channel, below the threshold.`
        : `On average ${Math.round(mean * 100)}% of a video's frames also appear in another video of the channel, and ${heavy} of ${usable.length} videos are more than half shared footage.`) + stillNote,
    fix: level === "pass" ? undefined : "Build each video from footage or pictures made or chosen for it. Where the same clips must return, change what is said over them and say why they are shown again. Start with the videos listed as evidence.",
    evidence,
    metrics: { videosWithFrames: usable.length, framesCompared: frames, meanReusedShare: round(mean), videosMostlyReused: heavy, meanStillShare: round(meanStill), maxDistance: cfg.maxDistance },
  };
}
