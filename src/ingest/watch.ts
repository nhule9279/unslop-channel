import { findAll, getPage, jsonAfter, pageConfig, tokensIn, continuation, type PageConfig, type PageFetcher } from "./pages.ts";

/** What one public video page says about its video. */
export interface WatchPage {
  id: string;
  title?: string;
  /** The YouTube category the creator picked. */
  category?: string;
  publishedAt?: string;
  description?: string;
  durationSeconds?: number;
  views?: number;
  /** Caption tracks the page lists. needsToken: YouTube only serves this track to a verified browser. */
  captionTracks: { language: string; auto: boolean; needsToken: boolean; url?: string }[];
  storyboardSpec?: string;
  /** Token for the first page of comments, when comments are open. */
  commentsToken?: string;
  config?: PageConfig;
}

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x && typeof x === "object" ? (x as Obj) : {});
const num = (x: unknown): number | undefined => (x !== undefined && x !== "" && Number.isFinite(Number(x)) ? Number(x) : undefined);
const text = (x: unknown): string | undefined => (typeof x === "string" ? x : undefined);

export function parseWatchPage(id: string, html: string): WatchPage | undefined {
  const player = obj(jsonAfter(html, "var ytInitialPlayerResponse = "));
  const details = obj(player.videoDetails);
  if (!details.videoId) return undefined;
  const micro = obj(obj(player.microformat).playerMicroformatRenderer);
  const published = text(micro.publishDate) ?? text(micro.uploadDate);
  const tracks = obj(obj(player.captions).playerCaptionsTracklistRenderer).captionTracks;
  const data = jsonAfter(html, "var ytInitialData = ");
  const section = findAll(data, "itemSectionRenderer").find((s) => obj(s).sectionIdentifier === "comment-item-section");
  return {
    id,
    title: text(details.title),
    category: text(micro.category),
    publishedAt: published && !Number.isNaN(Date.parse(published)) ? new Date(Date.parse(published)).toISOString() : undefined,
    description: text(details.shortDescription),
    durationSeconds: num(details.lengthSeconds),
    views: num(details.viewCount),
    captionTracks: (Array.isArray(tracks) ? tracks : []).map((t) => {
      const track = obj(t);
      return { language: text(track.languageCode) ?? "", auto: track.kind === "asr", needsToken: /[?&]exp=xpe/.test(text(track.baseUrl) ?? ""), url: /^https:\/\/www\.youtube\.com\/api\/timedtext\?/.test(text(track.baseUrl) ?? "") ? text(track.baseUrl) : undefined };
    }),
    storyboardSpec: text(obj(obj(player.storyboards).playerStoryboardSpecRenderer).spec),
    commentsToken: section ? tokensIn(section)[0] : undefined,
    config: pageConfig(html),
  };
}

export async function fetchWatchPage(fetcher: PageFetcher, id: string): Promise<WatchPage | undefined> {
  return parseWatchPage(id, await getPage(fetcher, `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`));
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
