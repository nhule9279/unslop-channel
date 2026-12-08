/**
 * YouTube page URL helpers shared by the side panel and its tests.
 * The host list matches manifest host_permissions: without the tabs
 * permission, Chrome only reveals tab URLs on those hosts. m.youtube.com
 * and music.youtube.com are outside that list on purpose (spec: www.youtube.com,
 * youtu.be, i.ytimg.com and www.googleapis.com only).
 */
import { parseChannelRef } from "../src/core.ts";

const PAGE_HOSTS = new Set(["www.youtube.com", "youtu.be"]);

export function isYouTubePageUrl(url: string): boolean {
  try {
    return PAGE_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

export function extractChannelRef(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!isYouTubePageUrl(url)) return null;
    const path = parsed.pathname;

    let candidate: string | null = null;

    // Channel page: /channel/UC..., /@handle, /c/name, /user/name.
    // The segment after the prefix, not the last segment (/@handle/videos).
    if (path.startsWith("/channel/")) {
      candidate = path.substring("/channel/".length).split("/")[0] ?? null;
    } else if (path.startsWith("/@")) {
      const handle = path.substring(2).split("/")[0];
      candidate = handle ? `@${handle}` : null;
    } else if (path.startsWith("/c/")) {
      candidate = path.substring("/c/".length).split("/")[0] ?? null;
    } else if (path.startsWith("/user/")) {
      candidate = path.substring("/user/".length).split("/")[0] ?? null;
    } else if (path === "/watch" && parsed.searchParams.has("v")) {
      candidate = parsed.searchParams.get("v") ?? null;
    } else if (parsed.hostname === "youtu.be" && path.length > 1) {
      candidate = path.substring(1).split("/")[0] ?? null;
    }

    if (candidate) {
      try {
        parseChannelRef(candidate);
        return candidate;
      } catch {
        return null;
      }
    }
  } catch {
    // Invalid URL
  }
  return null;
}
