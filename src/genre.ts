import type { CheckResult, Video } from "./types.ts";
import { translator, type Lang } from "./i18n.ts";

/** What kind of channel this is, as far as sources are concerned. */
export type Genre = "factual" | "story" | "music";
export const GENRES: readonly Genre[] = ["factual", "story", "music"];

export interface GenreResult {
  genre: Genre | "unknown";
  /** How it was decided: the creator's YouTube categories, words in the videos, the user's setting, or nothing clear. */
  by: "category" | "text" | "setting" | "none";
  reason: string;
}

/** YouTube categories, as the creator picked them, and the genre each one points to. Categories not listed give no vote. */
const CATEGORY_GENRE: Record<string, Genre> = {
  Education: "factual",
  "Science & Technology": "factual",
  "News & Politics": "factual",
  "Film & Animation": "story",
  Entertainment: "story",
  Comedy: "story",
  Gaming: "story",
  Music: "music",
};

/** Category ids of the YouTube Data API, by name. */
export const CATEGORY_NAMES: Record<string, string> = {
  "1": "Film & Animation", "2": "Autos & Vehicles", "10": "Music", "15": "Pets & Animals", "17": "Sports", "19": "Travel & Events", "20": "Gaming",
  "22": "People & Blogs", "23": "Comedy", "24": "Entertainment", "25": "News & Politics", "26": "Howto & Style", "27": "Education", "28": "Science & Technology", "29": "Nonprofits & Activism",
};

/** Words that point to a genre, in titles, descriptions and transcripts. Open and fixed, so the same videos always give the same genre. */
const CUES: Record<Genre, RegExp> = {
  factual: /\b(explained|explainer|history of|documentary|facts? about|the science of|study|studies|evidence|research(ers)?|investigation|news|what happened|how .{1,30} works?)\b/gi,
  story: /\b(story|stories|tale|tales|fiction|fictional|bedtime|creepypasta|fable|fairy ?tale|once upon a time)\b/gi,
  music: /\b(official (audio|video)|lyrics?|instrumental|beats?|lo-?fi|remix|playlist|soundtrack|piano cover|ambient music|study music)\b/gi,
};

const majority = (votes: (Genre | undefined)[]): { genre: Genre; n: number; of: number } | undefined => {
  const cast = votes.filter((v): v is Genre => v !== undefined);
  const count = new Map<Genre, number>();
  for (const v of cast) count.set(v, (count.get(v) ?? 0) + 1);
  const [genre, n] = [...count.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
  return genre && n! >= 3 && n! > cast.length / 2 ? { genre, n: n!, of: votes.length } : undefined;
};

/** The genre of a channel from its sampled videos. Pure: the same videos and setting always give the same answer. */
export function detectGenre(videos: Video[], setting?: Genre, lang: Lang = "en"): GenreResult {
  const { t } = translator(lang);
  if (setting) return { genre: setting, by: "setting", reason: t("genre.bySetting") };
  const byCategory = majority(videos.map((v) => (v.category ? CATEGORY_GENRE[v.category] : undefined)));
  if (byCategory) {
    const names = [...new Set(videos.filter((v) => v.category && CATEGORY_GENRE[v.category] === byCategory.genre).map((v) => v.category!))];
    return { genre: byCategory.genre, by: "category", reason: t("genre.byCategory", { names: names.join(t("common.or")), k: byCategory.n, n: byCategory.of }) };
  }
  const words = new Map<string, number>();
  const textVotes = videos.map((v) => {
    const text = [v.title, v.description ?? "", (v.transcript ?? "").slice(0, 4000)].join("\n");
    const hits = GENRES.map((g) => {
      const found = text.match(CUES[g]) ?? [];
      return { g, n: found.length, found };
    }).sort((a, b) => b.n - a.n);
    if (!hits[0]!.n || hits[0]!.n === hits[1]!.n) return undefined;
    for (const w of new Set(hits[0]!.found.map((f) => f.toLowerCase()))) words.set(`${hits[0]!.g}:${w}`, (words.get(`${hits[0]!.g}:${w}`) ?? 0) + 1);
    return hits[0]!.g;
  });
  const byText = majority(textVotes);
  if (byText) {
    const top = [...words.entries()].filter(([k]) => k.startsWith(`${byText.genre}:`)).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => `"${k.split(":")[1]}"`);
    return { genre: byText.genre, by: "text", reason: t("genre.byText", { words: top.join(t("common.and")), k: byText.n, n: byText.of }) };
  }
  return { genre: "unknown", by: "none", reason: t("genre.none") };
}

/** A line in a description that credits outside footage or pictures. */
const CREDIT = /(\bcredits?\s*[:：]|\bcourtesy of\b|\blicen[sc]ed (from|under)\b|\b(footage|clips?|images?|photos?|pictures?|video)\s*(by|from|[:：]))/i;

/**
 * Shared footage on a channel that explains real events, or whose genre is not clear: the fix also asks
 * for credits, unless at least half of the sampled descriptions already carry a credit line.
 * The level and strength of the signal do not change.
 */
export function creditHint(signal: CheckResult, videos: Video[], genre: GenreResult["genre"], lang: Lang = "en"): CheckResult {
  if (!signal.fix || (genre !== "factual" && genre !== "unknown")) return signal;
  const credited = videos.filter((v) => CREDIT.test(v.description ?? "")).length;
  if (videos.length && credited >= videos.length / 2) return signal;
  return { ...signal, fix: `${signal.fix} ${translator(lang).t("genre.creditHint")}` };
}
