/**
 * Report language (#98, spec design/specs/2026-12-08-report-language.md).
 *
 * Every word a person reads in a report comes from a catalog here, looked up by key. Language changes
 * the words only: checks measure the same things and return the same levels in every language.
 * Error messages are not here; they stay English (CONTRIBUTING ground rules).
 *
 * Template syntax: `{name}` inserts a parameter. `{n|one form|other form}` picks a form by the number n,
 * and `#` inside a form is replaced by n, so "{n|# video|# videos}" gives "1 video" or "3 videos".
 */

export type Lang = "en" | "vi";
export const LANGS: readonly Lang[] = ["en", "vi"];

export type Params = Record<string, string | number>;

import { en } from "./messages/en.ts";
import { vi } from "./messages/vi.ts";

export { en, vi };

export type MsgKey = keyof typeof en;
export type Catalog = Record<MsgKey, string>;

const CATALOGS: Record<Lang, Partial<Catalog>> = { en, vi };

/** Reads a language setting from a flag, a config file or an MCP argument. The error stays English. */
export function parseLang(value: unknown): Lang {
  if (value === undefined || value === null || value === "") return "en";
  const v = String(value).trim().toLowerCase();
  if ((LANGS as readonly string[]).includes(v)) return v as Lang;
  throw new Error(`Unknown report language "${String(value)}". Supported: ${LANGS.join(", ")}.`);
}

/** Named parameters a template uses, in order of first appearance. */
export function paramsOf(template: string): string[] {
  const names: string[] = [];
  for (const m of template.matchAll(/\{(\w+)(?:\|[^}]*)?\}/g)) if (!names.includes(m[1]!)) names.push(m[1]!);
  return names;
}

export function format(template: string, params: Params = {}, lang: Lang = "en"): string {
  return template.replace(/\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g, (whole, name: string, one?: string, other?: string) => {
    if (!(name in params)) return whole;
    const value = params[name]!;
    if (one === undefined) return typeof value === "number" ? number(value, lang) : value;
    const n = Number(value);
    return (n === 1 ? one : other!).replace(/#/g, number(n, lang));
  });
}

/** A whole number or decimal in the reader's format: 1,200.5 in English, 1.200,5 in Vietnamese. */
export function number(n: number, lang: Lang = "en", digits?: number): string {
  const s = digits === undefined ? String(n) : n.toFixed(digits);
  const [int, frac] = s.split(".");
  const sign = int!.startsWith("-") ? "-" : "";
  const grouped = int!.replace("-", "").replace(/\B(?=(\d{3})+(?!\d))/g, lang === "vi" ? "." : ",");
  return sign + grouped + (frac ? (lang === "vi" ? "," : ".") + frac : "");
}

/** A share (0 to 1) as a percentage: 0.035 is "3.5%" in English and "3,5%" in Vietnamese. */
export function percent(share: number, lang: Lang = "en", digits = 0): string {
  const value = Number((share * 100).toFixed(digits));
  return `${number(value, lang, digits || undefined)}%`;
}

/** An ISO date (YYYY-MM-DD...) as the reader writes it: 2026-12-07 in English, 07/12/2026 in Vietnamese. */
export function date(iso: string, lang: Lang = "en"): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return lang === "vi" ? `${m[3]}/${m[2]}/${m[1]}` : `${m[1]}-${m[2]}-${m[3]}`;
}

export interface Translator {
  lang: Lang;
  t(key: MsgKey, params?: Params): string;
  number(n: number, digits?: number): string;
  percent(share: number, digits?: number): string;
  date(iso: string): string;
}

/** Looks up text in one language. A key missing in that language falls back to English, never to an empty string. */
export function translator(lang: Lang = "en"): Translator {
  const catalog = CATALOGS[lang];
  return {
    lang,
    t: (key, params) => format(catalog[key] ?? en[key], params, lang),
    number: (n, digits) => number(n, lang, digits),
    percent: (share, digits) => percent(share, lang, digits),
    date: (iso) => date(iso, lang),
  };
}

/** Words a report must not use in any language, because the tool cannot promise monetization (CONTRIBUTING). */
export const PROMISE_WORDS: Record<Lang, RegExp> = {
  en: /(?<!\bnot an? )\bguarantee[sd]?\b|\b(safe to monetize|will be monetized|approved for monetization)\b/i,
  vi: /(an tâm|đảm bảo|chắc chắn|an toàn tuyệt đối|cam kết)/i,
};

/** The translator for a report's language, read from the config every check already receives. */
export const tr = (config?: { lang?: Lang }): Translator => translator(config?.lang ?? "en");

/** A sentence not yet put into words: rendered in the report's language when the report is built. */
export interface Msg {
  key: MsgKey;
  params?: Params;
}
/** Text that is either already in words or a message to render with `t`. */
export const say = (t: Translator, text: string | Msg): string => (typeof text === "string" ? text : t.t(text.key, text.params));

/**
 * The language a report was built in, and how to build the same report in another language. Kept beside the
 * report, not in it, so the JSON stays the same in every language. Renderers use the language as their default;
 * the HTML report and the MCP view use `inLang` to hold every language, built again from the same measured input
 * (spec, section 2). Checks are pure, so a second build reads nothing and gives the same result in other words.
 */
interface Tag {
  lang: Lang;
  build?: (lang: Lang) => object;
  built?: Map<Lang, object>;
}
const REPORT_LANG = new WeakMap<object, Tag>();
export function withLang<T extends object>(report: T, lang: Lang | undefined, build?: (lang: Lang) => T): T {
  REPORT_LANG.set(report, { lang: lang ?? "en", build });
  return report;
}
export const reportLang = (report: object): Lang => REPORT_LANG.get(report)?.lang ?? "en";

/** The same report in another language. A report that cannot be built again (no builder) is returned as it is. */
export function inLang<T extends object>(report: T, lang: Lang): T {
  const tag = REPORT_LANG.get(report);
  if (!tag || tag.lang === lang || !tag.build) return report;
  tag.built ??= new Map();
  if (!tag.built.has(lang)) tag.built.set(lang, tag.build(lang));
  return tag.built.get(lang) as T;
}

/** Tags a report made from another one (history added, a field changed) so it can still be built in every language. */
export function derive<T extends object, U extends object>(from: T, to: U, again: (from: T) => U): U {
  if ((to as object) === from) return to;
  return withLang(to, reportLang(from), (lang) => again(inLang(from, lang)));
}
