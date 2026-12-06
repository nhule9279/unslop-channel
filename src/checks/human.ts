import type { SignalResult, Video, ChannelSnapshot } from "../types.ts";
import { domainOf, round } from "../text.ts";

export const HUMAN_SIGNALS_ID = "human-signals";

const OWN_PLATFORMS = /(youtube\.com|youtu\.be|instagram\.com|tiktok\.com|x\.com|twitter\.com|facebook\.com|patreon\.com|discord\.(gg|com)|linktr\.ee|amzn\.to|bit\.ly|t\.me)$/;
const SOURCES_HEADING = /^\s*(sources?|references?|citations?|further reading|bibliography|works cited)\b/im;
const CORRECTION = /\b(correction|corrections|erratum|errata|we got (this|that|it) wrong|update:)\b/i;

export function citesSources(description: string): boolean {
  if (SOURCES_HEADING.test(description)) return true;
  const urls = description.match(/https?:\/\/[^\s)>\]]+/g) ?? [];
  return urls.some((u) => {
    const d = domainOf(u);
    return d !== null && !OWN_PLATFORMS.test(d);
  });
}

/**
 * Positive signs that people do the work and stand behind it: cited sources,
 * public corrections, an About page. Reported as a bonus. It is never scored
 * down, because a channel cannot prove a negative.
 */
export function checkHumanSignals(snapshot: ChannelSnapshot): SignalResult {
  const videos: Video[] = snapshot.videos;
  const withSources = videos.filter((v) => citesSources(v.description ?? ""));
  const withCorrections = videos.filter((v) => CORRECTION.test(v.description ?? ""));
  const share = videos.length ? withSources.length / videos.length : 0;
  const about = (snapshot.channel.about ?? "").trim();
  const parts = [`${withSources.length} of ${videos.length} descriptions cite sources`];
  if (withCorrections.length) parts.push(`${withCorrections.length} carry a public correction`);
  if (snapshot.channel.about !== undefined) parts.push(about.length >= 80 ? "the About page says who makes the channel" : "the About page is empty or very short");
  return {
    id: HUMAN_SIGNALS_ID,
    title: "Signs of real human work",
    policyArea: "Bonus across all areas",
    kind: "measured",
    level: "info",
    score: null,
    summary: `${parts.join("; ")}.`,
    fix: share < 0.5 ? "List the sources for each video in its description, and say on the About page who makes the channel and how. This is the easiest evidence to show in a monetization review." : undefined,
    evidence: withSources.slice(0, 3).map((v) => ({ ref: v.id, label: v.title, detail: "cites sources" })),
    metrics: { sourceCitingShare: round(share), videosWithCorrections: withCorrections.length, aboutChars: about.length },
  };
}
