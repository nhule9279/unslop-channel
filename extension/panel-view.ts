/**
 * The result as the side panel shows it: a colored verdict block, one row per rule, then the fixes.
 * Same words and data as the HTML report. Built once per language when the check ends, so the EN | VI
 * switch can show either; a report stored by an earlier version is rebuilt from its JSON in English.
 */
import { verdictLine } from "../src/report-html.ts";
import { canRetry, checkedCount, chipText, creatorOrder, trustNote, whatWeSaw } from "../src/creator-view.ts";
import { fixFirstLine } from "../src/verdict-text.ts";
import { inLang, LANGS, translator, type Lang } from "../src/i18n.ts";
import type { ChannelReport, Evidence, Level } from "../src/types.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Dot and chip color of one rule: coral for high risk, amber for low risk, blue for info, mint for no flags, grey otherwise. */
export function levelClass(level: Level): "h" | "l" | "i" | "ok" | "n" {
  if (level === "fail") return "h";
  if (level === "review") return "l";
  if (level === "info") return "i";
  if (level === "pass") return "ok";
  return "n";
}

/** The color of the verdict block, matching the report's field (`data-v`). */
export function verdictField(level: Level): "pass" | "review" | "fail" | "skipped" {
  if (level === "pass" || level === "info") return "pass";
  if (level === "review" || level === "fail") return level;
  return "skipped";
}

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

function evidenceItem(e: Evidence): string {
  const label = `${esc(e.label)}${e.detail ? ` <small>${esc(e.detail)}</small>` : ""}`;
  return VIDEO_ID.test(e.ref)
    ? `<li><a href="https://youtu.be/${e.ref}" target="_blank" rel="noopener">${label}</a></li>`
    : `<li>${label}</li>`;
}

/** The report JSON as the panel stored it, or undefined when it is not a channel report. */
export function parseChannelReport(json: string): ChannelReport | undefined {
  try {
    const value = JSON.parse(json) as Partial<ChannelReport>;
    if (value?.type !== "channel-check" || !Array.isArray(value.signals) || !value.overall || !value.summary) return undefined;
    return value as ChannelReport;
  } catch {
    return undefined;
  }
}

const NAME: Record<Lang, string> = { en: "English", vi: "Tiếng Việt" };

/** The EN | VI switch. Buttons carry data-lang; the panel listens for clicks on them. */
export function langSwitch(current: Lang): string {
  return `<div class="langs" role="group" aria-label="Language / Ngôn ngữ">${LANGS.map(
    (l) => `<button type="button" data-lang="${l}" lang="${l}" title="${NAME[l]}" aria-pressed="${l === current}">${l.toUpperCase()}</button>`,
  ).join("")}</div>`;
}

/** What changed since the last check of the same channel, and when that check ran (YYYY-MM-DD). */
export interface SinceLast {
  date: string;
  fixed: number;
  open: number;
  new: number;
}

/** The result view in every language, from the live report (which can be built again in another language). */
export function resultViews(report: ChannelReport, since?: SinceLast): Record<Lang, string> {
  return Object.fromEntries(LANGS.map((l) => [l, resultHtml(inLang(report, l), l, since)])) as Record<Lang, string>;
}

/** The result view: verdict block, rules, fixes. All text is escaped. */
export function resultHtml(r: ChannelReport, lang: Lang = "en", since?: SinceLast): string {
  const { t } = translator(lang);
  const s = r.summary;
  const level = r.overall.level;
  const [result, counts] = verdictLine(r, t).split(" · ");
  const first = level === "review" || level === "fail" ? fixFirstLine(r.topFixes, t) : undefined;
  const partial = r.partial && r.partialReasons?.length ? `<p class="partial"><b>${esc(t("report.partialLabel"))}</b> ${esc(r.partialReasons.join(" "))}</p>` : "";
  // "No flags on 5 measured rules" already says the count; the big number is for a result with flags.
  const big = s.rulesMeasured && s.rulesFlagged
    ? `<div class="big"><b>${s.rulesFlagged}</b><span>${esc(t("html.card.ofRules", { n: s.rulesMeasured }))}${counts ? `<br>${esc(counts)}` : ""}</span></div>`
    : "";
  const { checked, total } = checkedCount(r);
  const checkedLine = `<p class="checked"><a href="#every">${esc(t("creator.checkedOf", { n: checked, m: total }))}</a></p>`;
  const sinceLine = since ? `<p class="since">${esc(t("panel.sinceLast", { date: since.date, fixed: since.fixed, open: since.open, new: since.new }))}</p>` : "";
  const band = `<div class="verdict" data-v="${verdictField(level)}" lang="${lang}"><div class="top"><div class="kicker">${esc(r.channel.title)}</div>${langSwitch(lang)}</div><h2>${esc(result ?? "")}</h2>${big}${partial}${first ? `<p class="first">${esc(first)}</p>` : ""}${checkedLine}${sinceLine}</div>`;

  const signal = (id: string) => r.signals.find((x) => x.id === id);
  const fixes = r.topFixes.length
    ? `<h3 class="sec">${esc(t("report.fixFirst"))}</h3><ol class="fixes">${r.topFixes
        .map((f) => {
          const x = signal(f.signalId);
          const note = x ? trustNote(x, t) : "";
          return `<li class="fix ${levelClass(f.level)}"><div class="fix-hd"><b>${esc(f.title)}</b><span class="chip">${esc(chipText(f.level, t))}</span></div><p>${esc(f.fix)}</p>${note ? `<p class="trust">${esc(note)}</p>` : ""}${
            f.evidence.length ? `<ul class="ev">${f.evidence.slice(0, 3).map(evidenceItem).join("")}</ul>` : ""
          }</li>`;
        })
        .join("")}</ol>`
    : "";

  // Every check, open: high risk, low risk, info, no flags, then not checked (#148).
  const rows = creatorOrder(r.signals)
    .map((x) => {
      const saw = whatWeSaw(x, t);
      const again = canRetry(x) ? `<button type="button" class="again" data-check-again>${esc(t("panel.checkAgain"))}</button>` : "";
      return `<li class="rule ${levelClass(x.level)}"><div class="rule-hd"><span class="dot" aria-hidden="true"></span><span class="name">${esc(x.title)}</span><span class="chip">${esc(chipText(x.level, t))}</span></div>${saw ? `<p class="saw">${esc(saw)}</p>` : ""}${again}</li>`;
    })
    .join("");
  const rules = `<h3 class="sec" id="every">${esc(t("report.everyRule"))}</h3><ul class="rules">${rows}</ul>`;

  const read = `<p class="read">${esc(t("panel.read", { videos: s.read.videosChecked, transcripts: s.read.transcripts }))} ${esc(t("panel.notPrediction"))}</p>`;
  return `${band}<div class="result-body" lang="${lang}">${fixes}${rules}${read}</div>`;
}

/** Which step a progress message belongs to, and the "3 of 12" in it when there is one. */
export function progressStep(message: string): { step: "data" | "transcripts" | "analyzing"; done?: number; total?: number } {
  if (/^Analyzing/i.test(message)) return { step: "analyzing" };
  if (/transcript/i.test(message)) {
    const m = /(\d+) of (\d+)/.exec(message);
    return m ? { step: "transcripts", done: Number(m[1]), total: Number(m[2]) } : { step: "transcripts" };
  }
  return { step: "data" };
}
