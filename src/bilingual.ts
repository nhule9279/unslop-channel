import { LANGS, type Lang } from "./i18n.ts";

/**
 * One HTML report that holds every language (#98, spec decision 2). Each language is rendered on its own from
 * the same result, and a switch made of radio inputs shows one copy and hides the others. The switch is CSS
 * only: no script, no request, and the file stays self-contained. `lang` only decides which copy is shown first.
 */

const NAME: Record<Lang, string> = { en: "English", vi: "Tiếng Việt" };

/** Hides every copy but the checked one, and marks the checked button. Built from LANGS so a new language needs no CSS. */
export const SWITCH_CSS =
  `.lang-r{position:absolute;opacity:0;width:1px;height:1px;pointer-events:none}
.langbar{display:flex;justify-content:flex-end;gap:6px;max-width:1180px;margin:0 auto;padding:10px max(4vw,16px) 0;font:600 13px/1 system-ui,sans-serif}
.langbar label{cursor:pointer;padding:6px 11px;border:1px solid currentColor;border-radius:999px;opacity:.55}
.lang-r:focus-visible~.lang .langbar{outline:2px solid #3a7bff;outline-offset:2px}
` +
  LANGS.map((l) => `#lang-${l}:checked~.lang:not(.lang-${l}){display:none}\n#lang-${l}:checked~.lang-${l} label[for=lang-${l}]{opacity:1;box-shadow:inset 0 0 0 1px currentColor}`).join("\n") +
  "\n";

const radios = (lang: Lang) => LANGS.map((l) => `<input class="lang-r" type="radio" name="lang" id="lang-${l}" aria-label="${NAME[l]}"${l === lang ? " checked" : ""}>`).join("");
const langbar = () => `<div class="langbar" role="group" aria-label="Language / Ngôn ngữ">${LANGS.map((l) => `<label for="lang-${l}" lang="${l}">${l.toUpperCase()}</label>`).join("")}</div>`;

/**
 * Gives one language's copy its own ids, so two copies can sit in one page, and points its script at them.
 * English keeps its ids, so a script or test that looks for "copyfix" still finds the English copy.
 */
export function ownIds(html: string, lang: Lang): string {
  const scoped = html.replace(/document\.querySelectorAll\("\[data-fix\]"\)/g, `document.querySelectorAll(".lang-${lang} [data-fix]")`);
  if (lang === "en") return scoped;
  const p = `${lang}-`;
  return scoped
    .replace(/\bid="/g, `id="${p}`)
    .replace(/\bfor="/g, `for="${p}`)
    .replace(/href="#/g, `href="#${p}`)
    .replace(/document\.getElementById\(id\)/g, `document.getElementById("${p}"+id)`)
    .replace(/document\.getElementById\("data"\)/g, `document.getElementById("${p}data")`);
}

const bodyOf = (doc: string) => doc.slice(doc.indexOf(">", doc.indexOf("<body")) + 1, doc.lastIndexOf("</body>"));

/** A whole page in every language. Head, title and the html lang attribute come from the language shown first. */
export function bilingualPage(render: (lang: Lang) => string, lang: Lang): string {
  const docs = new Map(LANGS.map((l) => [l, render(l)] as const));
  const first = docs.get(lang)!;
  const headEnd = first.indexOf("</head>");
  const styleEnd = first.lastIndexOf("</style>", headEnd);
  const head = `${first.slice(0, styleEnd)}${SWITCH_CSS}${first.slice(styleEnd, headEnd)}</head>`;
  const bodyTag = first.match(/<body[^>]*>/)![0];
  const copies = LANGS.map((l) => `<div class="lang lang-${l}" lang="${l}">${langbar()}${ownIds(bodyOf(docs.get(l)!), l)}</div>`).join("\n");
  return `${head}\n${bodyTag}\n${radios(lang)}\n${copies}\n</body></html>\n`;
}

/** The inline view (MCP Apps) in every language, with the same switch. */
export function bilingualFragment(render: (lang: Lang) => string, lang: Lang): string {
  return `${radios(lang)}${LANGS.map((l) => `<div class="lang lang-${l}" lang="${l}">${langbar()}${ownIds(render(l), l)}</div>`).join("")}`;
}
