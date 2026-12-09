import { findAll, getPage, jsonAfter, pageConfig, tokensIn, continuation, type PageConfig, type PageFetcher } from "./pages.ts";

/** What one public video page says about its video. */
export interface WatchPage {
  id: string;
  title?: string;
  /** The channel that published the video. */
  channelId?: string;
  /** The page marks the video unlisted: anyone with the link can watch it, but it is not on the channel. */
  unlisted?: boolean;
  /** The YouTube category the creator picked. */
  category?: string;
  publishedAt?: string;
  description?: string;
  durationSeconds?: number;
  views?: number;
  /** Caption tracks the page lists. needsToken: YouTube only serves this track to a verified browser. */
  captionTracks: { language: string; auto: boolean; needsToken: boolean; url?: string }[];
  /** The player says it will not play the video here (a sign-in or bot check): the page then lists no captions, whatever the video has. */
  notPlayable?: true;
  storyboardSpec?: string;
  /** Token for the first page of comments, when comments are open. */
  commentsToken?: string;
  /** The page shows YouTube's notice that comments are turned off for this video. */
  commentsOff?: true;
  config?: PageConfig;
}

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x && typeof x === "object" ? (x as Obj) : {});
const num = (x: unknown): number | undefined => (x !== undefined && x !== "" && Number.isFinite(Number(x)) ? Number(x) : undefined);
const text = (x: unknown): string | undefined => (typeof x === "string" ? x : undefined);
const runs = (x: unknown): string => {
  const t = obj(x);
  return text(t.simpleText) ?? (Array.isArray(t.runs) ? t.runs.map((r) => text(obj(r).text) ?? "").join("") : "");
};

/**
 * Whether the page shows the "Comments are turned off" notice. The same words also sit in
 * every watch page's interface strings, so only a rendered message block counts.
 */
function commentsTurnedOff(data: unknown): boolean {
  return findAll(data, "messageRenderer").some((m) => /comments are (turned off|disabled)/i.test(runs(obj(m).text)));
}

export function parseWatchPage(id: string, html: string): WatchPage | undefined {
  const player = obj(jsonAfter(html, "var ytInitialPlayerResponse = "));
  const details = obj(player.videoDetails);
  if (!details.videoId) return undefined;
  const micro = obj(obj(player.microformat).playerMicroformatRenderer);
  const published = text(micro.publishDate) ?? text(micro.uploadDate);
  const status = text(obj(player.playabilityStatus).status);
  const tracks = obj(obj(player.captions).playerCaptionsTracklistRenderer).captionTracks;
  const data = jsonAfter(html, "var ytInitialData = ");
  const section = findAll(data, "itemSectionRenderer").find((s) => obj(s).sectionIdentifier === "comment-item-section");
  const commentsToken = section ? tokensIn(section)[0] : undefined;
  return {
    id,
    title: text(details.title),
    channelId: text(details.channelId),
    ...(micro.isUnlisted === true ? { unlisted: true } : {}),
    category: text(micro.category),
    publishedAt: published && !Number.isNaN(Date.parse(published)) ? new Date(Date.parse(published)).toISOString() : undefined,
    description: text(details.shortDescription),
    durationSeconds: num(details.lengthSeconds),
    views: num(details.viewCount),
    captionTracks: (Array.isArray(tracks) ? tracks : []).map((t) => {
      const track = obj(t);
      return { language: text(track.languageCode) ?? "", auto: track.kind === "asr", needsToken: /[?&]exp=xpe/.test(text(track.baseUrl) ?? ""), url: /^https:\/\/www\.youtube\.com\/api\/timedtext\?/.test(text(track.baseUrl) ?? "") ? text(track.baseUrl) : undefined };
    }),
    ...(status && status !== "OK" ? { notPlayable: true as const } : {}),
    storyboardSpec: text(obj(obj(player.storyboards).playerStoryboardSpecRenderer).spec),
    commentsToken,
    ...(!commentsToken && commentsTurnedOff(data) ? { commentsOff: true as const } : {}),
    config: pageConfig(html),
  };
}

/** What the page says about the video's captions, or undefined when a page that does not play says nothing about them. */
export function captionsOf(page: WatchPage): "none" | "locked" | "open" | undefined {
  if (!page.captionTracks.length) return page.notPlayable ? undefined : "none";
  return page.captionTracks.every((t) => t.needsToken) ? "locked" : "open";
}

export async function fetchWatchPage(fetcher: PageFetcher, id: string): Promise<WatchPage | undefined> {
  return parseWatchPage(id, await getPage(fetcher, `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`));
}

/**
 * The same page for a Short, asked for at /shorts/ directly. A Short's watch page redirects there, and a
 * browser extension cannot always follow that redirect without cookies (#121): Firefox 161 failed 5 of 15
 * watch pages of one channel this way, and all 5 answered at /shorts/ with the player data and preview frames.
 */
export async function fetchShortsPage(fetcher: PageFetcher, id: string): Promise<WatchPage | undefined> {
  return parseWatchPage(id, await getPage(fetcher, `https://www.youtube.com/shorts/${encodeURIComponent(id)}`));
}

/** Top-level comment text from one page of comments. Author names are not read. */
export function parseComments(json: unknown, max: number): string[] {
  const mutations = obj(obj(obj(json).frameworkUpdates).entityBatchUpdate).mutations;
  const out: string[] = [];
  for (const m of Array.isArray(mutations) ? mutations : []) {
    const props = obj(obj(obj(obj(m).payload).commentEntityPayload).properties);
    const body = text(obj(props.content).content)?.trim();
    if (!body || (num(props.replyLevel) ?? 0) > 0) continue;
    out.push(body.slice(0, 500));
    if (out.length >= max) break;
  }
  return out;
}

/** The first page of public comments (about 20, most relevant first). One request. */
export async function fetchComments(fetcher: PageFetcher, page: WatchPage, max = 20): Promise<string[] | undefined> {
  if (!page.commentsToken || !page.config) return undefined;
  return parseComments(await continuation(fetcher, page.config, "next", page.commentsToken), max);
}
