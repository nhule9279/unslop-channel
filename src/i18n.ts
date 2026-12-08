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

/**
 * English, the source catalog. Keys are grouped by where the text appears.
 * Fixed terms (verdicts, rule names) get one agreed translation each; see the glossary in `vi`.
 */
export const en = {
  "verdict.noFlags": "No flags",
  "verdict.fixFirst": "Fix first",
  "verdict.stop": "Stop",
  "verdict.info": "Info",
  "verdict.notMeasured": "Not measured",
  "verdict.notChecked": "Not checked",
} as const satisfies Record<string, string>;

export type MsgKey = keyof typeof en;
export type Catalog = Record<MsgKey, string>;

/**
 * Vietnamese. Glossary, agreed with the maintainer on 2026-12-08:
 * No flags = Chưa thấy lỗi, Fix first = Cần sửa, Stop = Dừng lại.
 * YouTube's own policy names keep the English term in brackets the first time they appear.
 * The full catalog lands in step 3 of the plan; until then a missing entry falls back to English.
 */
export const vi: Partial<Catalog> = {
  "verdict.noFlags": "Chưa thấy lỗi",
  "verdict.fixFirst": "Cần sửa",
  "verdict.stop": "Dừng lại",
};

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
  en: /\b(guarantee[sd]?|safe to monetize|will be monetized|approved for monetization)\b/i,
  vi: /(an tâm|đảm bảo|chắc chắn|an toàn tuyệt đối|cam kết)/i,
};
