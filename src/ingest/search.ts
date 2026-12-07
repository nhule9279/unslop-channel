import { findAll, getPage, jsonAfter, Refused, type PageFetcher } from "./pages.ts";
import { parseClock, parseUploads } from "./uploads.ts";

/**
 * Competing videos for a draft (#90 item 2): YouTube's public search page for the draft's title, as a
 * signed-out browser loads it, or the Data API's search.list with a key. One request. Never retried:
 * a refusal is reported and the competitor check is Not checked.
 */

export interface SearchHit {
  id: string;
  title: string;
  channelId?: string;
  channelName?: string;
  durationSeconds?: number;
  /** Rough age in years from "3 years ago"; undefined when the page does not say. */
  ageYears?: number;
}

export interface SearchOptions {
  max?: number;
  excludeChannelId?: string;
  /** Long-form only: at least this many seconds. */
  minSeconds?: number;
  maxAgeYears?: number;
}

const obj = (x: unknown): Record<string, unknown> => (x && typeof x === "object" ? (x as Record<string, unknown>) : {});
const text = (x: unknown): string | undefined => {
  const o = obj(x);
  if (typeof o.simpleText === "string") return o.simpleText;
  if (Array.isArray(o.runs)) return o.runs.map((r) => obj(r).text).filter((t) => typeof t === "string").join("");
  return undefined;
};

/** "3 years ago", "11 months ago", "Streamed 2 weeks ago" to years. */
export function ageInYears(s: string): number | undefined {
  const m = s.match(/(\d+)\s+(second|minute|hour|day|week|month|year)s?\s+ago/i);
  if (!m) return undefined;
  const n = Number(m[1]);
  const per: Record<string, number> = { second: 0, minute: 0, hour: 0, day: 1 / 365, week: 7 / 365, month: 1 / 12, year: 1 };
  return n * per[m[2]!.toLowerCase()]!;
}

/** The video results on a search page. Ads, shorts shelves and channels are skipped. */
export function parseSearch(data: unknown): SearchHit[] {
  const out: SearchHit[] = [];
  const seen = new Set<string>();
  for (const r of findAll(data, "videoRenderer")) {
    const v = obj(r);
    const id = typeof v.videoId === "string" ? v.videoId : undefined;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const owner = obj((obj(v.ownerText).runs as unknown[] | undefined)?.[0]);
    const length = text(v.lengthText);
    const published = text(v.publishedTimeText);
    out.push({
      id,
      title: text(v.title) ?? id,
      channelId: obj(obj(owner.navigationEndpoint).browseEndpoint).browseId as string | undefined,
      channelName: typeof owner.text === "string" ? owner.text : undefined,
      durationSeconds: length ? parseClock(length) : undefined,
      ageYears: published ? ageInYears(published) : undefined,
    });
  }
  // Newer layouts list results as lockups, like the uploads page.
  for (const raw of findAll(data, "lockupViewModel")) {
    const [v] = parseUploads({ lockupViewModel: raw });
    if (!v || seen.has(v.id)) continue;
    seen.add(v.id);
    const browseId = findAll(raw, "browseId").find((b): b is string => typeof b === "string" && b.startsWith("UC"));
    const age = JSON.stringify(raw).match(/\d+\s+(?:second|minute|hour|day|week|month|year)s?\s+ago/i)?.[0];
    out.push({ id: v.id, title: v.title, channelId: browseId, durationSeconds: v.durationSeconds, ageYears: age ? ageInYears(age) : undefined });
  }
  return out;
}

export function pickCompetitors(hits: SearchHit[], opts: SearchOptions = {}): SearchHit[] {
  const { max = 5, excludeChannelId, minSeconds = 240, maxAgeYears = 3 } = opts;
  return hits
    .filter((h) => !excludeChannelId || h.channelId !== excludeChannelId)
    .filter((h) => h.durationSeconds === undefined || h.durationSeconds >= minSeconds)
    .filter((h) => h.ageYears === undefined || h.ageYears <= maxAgeYears)
    .slice(0, max);
}

/** One public search page read. A refusal throws Refused; the caller stops and says so. */
export async function searchPage(fetcher: PageFetcher, query: string, opts: SearchOptions = {}): Promise<SearchHit[]> {
  const html = await getPage(fetcher, `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=en`);
  const data = jsonAfter(html, "var ytInitialData = ");
  if (!data) throw new Refused("the search page had no results data.");
  return pickCompetitors(parseSearch(data), opts);
}

/** ISO 8601 durations as the Data API gives them ("PT14M20S") to seconds. */
export function isoSeconds(iso: string): number | undefined {
  const m = iso.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return undefined;
  return Number(m[1] ?? 0) * 86400 + Number(m[2] ?? 0) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0);
}

/**
 * search.list with a key, then videos.list for the lengths, so the API path keeps the same videos as the
 * page path (long-form of any length, not only search.list's 4 to 20 minute bucket).
 */
export async function searchApi(fetcher: PageFetcher, key: string, query: string, opts: SearchOptions = {}, now = Date.now()): Promise<SearchHit[]> {
  const after = new Date(now - (opts.maxAgeYears ?? 3) * 365.25 * 86_400_000).toISOString();
  const api = async (url: string) => {
    const res = await fetcher(url);
    if (!res.ok) throw new Refused(`the YouTube Data API answered HTTP ${res.status}.`);
    return obj(JSON.parse(await res.text()));
  };
  const body = await api(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=15&q=${encodeURIComponent(query)}&publishedAfter=${encodeURIComponent(after)}&key=${encodeURIComponent(key)}`);
  const hits: SearchHit[] = ((body.items as unknown[]) ?? [])
    .map((it) => {
      const i = obj(it);
      const sn = obj(i.snippet);
      return { id: String(obj(i.id).videoId ?? ""), title: String(sn.title ?? ""), channelId: sn.channelId as string | undefined, channelName: sn.channelTitle as string | undefined, ageYears: 0 };
    })
    .filter((h) => h.id);
  if (hits.length) {
    const details = await api(`https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${hits.map((h) => h.id).join(",")}&key=${encodeURIComponent(key)}`);
    const secs = new Map(((details.items as unknown[]) ?? []).map((it) => [String(obj(it).id), isoSeconds(String(obj(obj(it).contentDetails).duration ?? ""))]));
    for (const h of hits) h.durationSeconds = secs.get(h.id);
  }
  return pickCompetitors(hits, opts);
}
