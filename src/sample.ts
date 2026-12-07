import type { Config } from "./config.ts";
import type { Video } from "./types.ts";

/**
 * The videos a check looks at: the newest ones plus the most viewed older ones.
 * YouTube says its reviewers may focus on a channel's newest and most viewed videos.
 */
export function sampleVideos(videos: Video[], config: Pick<Config, "recentVideos" | "mostViewedVideos">): { newest: Video[]; mostViewed: Video[] } {
  const byDate = [...videos].sort((a, b) => (Date.parse(b.publishedAt ?? "") || 0) - (Date.parse(a.publishedAt ?? "") || 0));
  const newest = byDate.slice(0, config.recentVideos);
  const mostViewed = [...videos]
    .filter((v) => typeof v.views === "number" && !newest.includes(v))
    .sort((a, b) => b.views! - a.views! || a.id.localeCompare(b.id))
    .slice(0, config.mostViewedVideos);
  return { newest, mostViewed };
}
