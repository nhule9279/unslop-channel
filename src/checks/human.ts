import type { Config } from "../config.ts";
import { DEFAULT_CONFIG } from "../config.ts";
import type { GenreResult } from "../genre.ts";
import type { CheckResult, Video, ChannelSnapshot } from "../types.ts";
import { domainOf, round } from "../text.ts";

export const HUMAN_SIGNALS_ID = "human-signals";

/** Social, video, shop, funding, link-in-bio and shortener sites. A link to one of these is never a source. */
const NOT_A_SOURCE =
  /(^|\.)(youtube\.com|youtu\.be|instagram\.com|tiktok\.com|x\.com|twitter\.com|facebook\.com|fb\.com|threads\.net|snapchat\.com|pinterest\.com|linkedin\.com|twitch\.tv|kick\.com|rumble\.com|spotify\.com|podcasts\.apple\.com|apps\.apple\.com|play\.google\.com|discord\.gg|discord\.com|t\.me|telegram\.me|whatsapp\.com|wa\.me|patreon\.com|ko-fi\.com|buymeacoffee\.com|paypal\.com|paypal\.me|gofundme\.com|amazon\.[a-z.]+|amzn\.to|a\.co|ebay\.com|etsy\.com|gumroad\.com|payhip\.com|shopify\.com|myshopify\.com|teespring\.com|spreadshirt\.com|redbubble\.com|hotmart\.com|clickbank\.net|whop\.com|skool\.com|udemy\.com|teachable\.com|kajabi\.com|stan\.store|linktr\.ee|beacons\.ai|bio\.link|lnk\.bio|carrd\.co|bit\.ly|tinyurl\.com|geni\.us|t\.co|goo\.gl|ow\.ly|rebrand\.ly|cutt\.ly|shorturl\.at)$/;
const SOURCES_HEADING = /^[^\p{L}\n]*(sources?|references?|citations?|further reading|bibliography|works cited|fuentes|referencias|quellen|nguồn|tài liệu tham khảo)\b/iu;
const CORRECTION = /\b(correction|corrections|erratum|errata|we got (this|that|it) wrong|update:)\b/i;
const URL_RE = /https?:\/\/[^\s)>\]]+/g;

/** What the channel repeats under every video: its own sites and its boilerplate lines. */
export interface SourceContext {
  /** Domains the channel itself links from its About page, or links from most of its videos. */
  ownDomains: Set<string>;
  /** Lines that appear under at least half of the videos. */
  boilerLines: Set<string>;
}

const norm = (line: string) => line.trim().toLowerCase().replace(/\s+/g, " ");

export function sourceContext(snapshot: ChannelSnapshot): SourceContext {
  const ownDomains = new Set<string>();
  for (const u of (snapshot.channel.about ?? "").match(URL_RE) ?? []) {
    const d = domainOf(u);
    if (d) ownDomains.add(d);
  }
  const boilerLines = new Set<string>();
  const descriptions = snapshot.videos.map((v) => v.description ?? "");
  if (descriptions.length >= 4) {
    const cutoff = Math.ceil(descriptions.length / 2);
    const lineCount = new Map<string, number>();
    const domainCount = new Map<string, number>();
    for (const d of descriptions) {
      for (const l of new Set(d.split("\n").map(norm).filter(Boolean))) lineCount.set(l, (lineCount.get(l) ?? 0) + 1);
      // The same exact link under most videos is the channel's own link, whatever site it is on.
      for (const u of new Set(d.match(URL_RE) ?? [])) domainCount.set(u, (domainCount.get(u) ?? 0) + 1);
    }
    for (const [l, c] of lineCount) if (c >= cutoff) boilerLines.add(l);
    for (const [u, c] of domainCount) if (c >= cutoff) boilerLines.add(norm(u));
  }
  return { ownDomains, boilerLines };
}

function isSourceLink(url: string, ctx: SourceContext): boolean {
  const d = domainOf(url);
  if (d === null || NOT_A_SOURCE.test(d)) return false;
  if (ctx.boilerLines.has(norm(url))) return false;
  return ![...ctx.ownDomains].some((own) => d === own || d.endsWith(`.${own}`));
}

/**
 * A description cites sources when it links to an outside reference that is specific to this video,
 * or lists references in words under a "Sources" heading. Shop, social, funding and shortened links,
 * the channel's own sites, and lines repeated under most videos ("watch next", "get my book") do not count.
 */
export function citesSources(description: string, ctx: SourceContext = { ownDomains: new Set(), boilerLines: new Set() }): boolean {
  const lines = description.split("\n").filter((l) => l.trim() && !ctx.boilerLines.has(norm(l)));
  if (lines.some((l) => (l.match(URL_RE) ?? []).some((u) => isSourceLink(u, ctx)))) return true;
  // A written reference with no link: the lines right under a "Sources" heading.
  const at = lines.findIndex((l) => SOURCES_HEADING.test(l));
  if (at === -1) return false;
  const wordsIn = (l: string) => (l.match(/\p{L}{2,}/gu) ?? []).length;
  const written = (l: string, min: number) => !/https?:\/\//.test(l) && !l.trim().startsWith("#") && wordsIn(l) >= min;
  const inline = lines[at]!.replace(/^[^:：]*[:：]?/, "").trim();
  return written(inline, 2) || lines.slice(at + 1, at + 6).some((l) => written(l, 3));
}

/**
 * Positive signs that people do the work and stand behind it: cited sources,
 * public corrections, an About page. A bonus for every genre. Only for a channel that
 * explains real events (factual) do few sources become a Fix first, and the report
 * shows that as a note that never changes the result: YouTube's policies do not require sources.
 */
export function checkHumanSignals(snapshot: ChannelSnapshot, config: Config = DEFAULT_CONFIG, genre?: GenreResult): CheckResult {
  const videos: Video[] = snapshot.videos;
  const ctx = sourceContext(snapshot);
  const withSources = videos.filter((v) => citesSources(v.description ?? "", ctx));
  const withCorrections = videos.filter((v) => CORRECTION.test(v.description ?? ""));
  const share = videos.length ? withSources.length / videos.length : 0;
  const about = (snapshot.channel.about ?? "").trim();
  const parts = [`${withSources.length} of ${videos.length} descriptions cite sources`];
  if (withCorrections.length) parts.push(`${withCorrections.length} carry a public correction`);
  if (snapshot.channel.about !== undefined) parts.push(about.length >= 80 ? "the About page says who makes the channel" : "the About page is empty or very short");
  const g = genre?.genre;
  const intro = !genre ? "" : g === "unknown" ? `Genre: not clear (${genre.reason}). ` : `Genre: ${g} (${genre.reason}). `;
  const general = "List the sources for each video in its description, and say on the About page who makes the channel and how. This is the easiest evidence to show in a monetization review.";
  const factualNote = g === "factual" && videos.length >= 5 && share < config.thresholds.sourceCiting.factualNoteShare;
  let summary = `${intro}${parts.join("; ")}.`;
  let fix: string | undefined = share < 0.5 ? general : undefined;
  if (g === "story" || g === "music") {
    summary += " Sources are not expected for this genre, so this is not counted against the channel.";
    fix = undefined;
  } else if (g === "unknown" && share < 0.5) {
    summary += " Pass --genre factual if this channel explains real events, so that missing sources are pointed out.";
  } else if (factualNote) {
    fix = "Add 2 to 3 source links under each video, or a Sources list in the description, starting with the videos listed. Say on the About page who makes the channel and how.";
  }
  const without = [...videos].filter((v) => !withSources.includes(v)).sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
  return {
    id: HUMAN_SIGNALS_ID,
    title: "Signs of real human work",
    policyArea: "Bonus across all areas",
    kind: "measured",
    level: factualNote ? "review" : "info",
    strength: null,
    summary,
    fix,
    evidence: factualNote
      ? without.slice(0, 3).map((v) => ({ ref: v.id, label: v.title, detail: "no sources in the description" }))
      : withSources.slice(0, 3).map((v) => ({ ref: v.id, label: v.title, detail: "cites sources" })),
    metrics: { sourceCitingShare: round(share), videosWithCorrections: withCorrections.length, aboutChars: about.length, ...(genre ? { genre: g! } : {}) },
  };
}
