import type { ChannelReport, DraftReport, Evidence, Fix, GateReport, JudgmentItem } from "./types.ts";

import { CALIBRATION_LABEL } from "./config.ts";
import { bilingualPage } from "./bilingual.ts";
import { renderChannelHtml } from "./report-html.ts";
import { adCategoryText, adLevelText, adWhereText, answeredBy, answerWord, changedMetrics, clock, draftHeadlineText, renderDraftHtml } from "./report-draft-html.ts";
import { fixFirstLine, fixLabel, levelText, resultHeadline, verdictText } from "./verdict-text.ts";
import { LANGS, inLang, reportLang, translator, type Lang, type MsgKey, type Translator } from "./i18n.ts";

/** Colours a result cell by its verdict word, in whichever language the table was written. */
const CELL_CLASS = new Map(LANGS.flatMap((l) => {
  const { t } = translator(l);
  return [[t("verdict.noFlags"), "pass"], [t("verdict.needsFixing"), "warn"], [t("severity.low"), "warn"], [t("severity.high"), "block"]] as [string, string][];
}));

export { verdictText };
const KIND_KEY: Record<string, MsgKey> = { measured: "kind.measured", "hard-rule": "kind.hardRule", judgment: "kind.judgment" };
const kindText = (kind: string, t: Translator["t"]) => (KIND_KEY[kind] ? t(KIND_KEY[kind]!) : kind);
const CALIBRATION_KEY: Record<string, MsgKey> = { backed: "calib.backed", early: "calib.early", "policy-rule": "calib.policyRule", "not-yet": "calib.notYet", "being-calibrated": "calib.beingCalibrated" };
export const calibrationText = (label: string, t: Translator["t"] = translator().t) => (CALIBRATION_KEY[label] ? t(CALIBRATION_KEY[label]!) : label);

const videoLink = (ref: string) => (/^[\w-]{11}$/.test(ref) ? `https://youtu.be/${ref}` : null);

function evidenceLine(e: Evidence): string {
  const link = videoLink(e.ref);
  return `${link ? `[${e.label}](${link})` : e.label}${e.detail ? ` (${e.detail})` : ""}`;
}

function fixesMd(fixes: Fix[], t: Translator["t"] = translator().t): string[] {
  if (!fixes.length) return [t("report.nothingToFix")];
  const out: string[] = [];
  for (const f of fixes) {
    out.push(`${f.rank}. **${f.title}** (${fixLabel(f, t)}, ${kindText(f.kind, t)}): ${f.fix}`);
    for (const e of f.evidence) out.push(`   - ${evidenceLine(e)}`);
  }
  return out;
}

function judgmentsMd(items: JudgmentItem[], t: Translator["t"] = translator().t): string[] {
  const out = [`| ${t("dmd.col.question")} | ${t("gate.col.verdict")} | ${t("dmd.col.note")} |`, "|---|---|---|"];
  for (const j of items)
    out.push(`| ${j.title}${j.trigger ? ` ${t("gate.flaggedByEngine")}` : ""} | ${j.verdict ? t(j.verdict.verdict === "pass" ? "verdict.noFlags" : "verdict.needsFixing") : t("gate.notAnswered")} | ${j.verdict ? `${j.verdict.note}${j.verdict.assessor ? ` (${j.verdict.assessor})` : ""}` : j.question} |`);
  return out;
}

/** The "Fix first: <finding>" line under a channel result that needs fixing. */
function flaggedFirst(r: ChannelReport, lang: Lang = "en"): string | undefined {
  return r.overall.level === "review" || r.overall.level === "fail" ? fixFirstLine(r.topFixes, translator(lang).t) : undefined;
}

export function channelReportMarkdown(report: ChannelReport, lang: Lang = reportLang(report)): string {
  const r = inLang(report, lang);
  const { t } = translator(lang);
  const lines = [
    `# ${t("report.channelHeading", { title: r.channel.title })}`,
    "",
    `**${resultHeadline(r.overall.verdict, r.counts, t)}** · ${r.summary.rulesMeasured ? `${t("report.rulesFlagged", { k: r.summary.rulesFlagged, n: r.summary.rulesMeasured })} · ` : ""}${t("report.counts", { videos: r.videosAnalyzed, transcripts: r.transcriptsAnalyzed, source: r.dataSource })}`,
    ...(flaggedFirst(r, lang) ? ["", flaggedFirst(r, lang)!] : []),
    ...(r.partial ? ["", `> **${t("report.partialLabel")}** ${t("report.partialText", { reasons: r.partialReasons!.join(" ") })}`] : []),
    "",
    r.overall.summary,
    "",
    `## ${t("report.fixFirst")}`,
    "",
    ...fixesMd(r.topFixes, t),
    "",
    `## ${t("report.everyRule")}`,
    "",
    `| ${t("report.col.rule")} | ${t("report.col.result")} | ${t("report.col.calibration")} | ${t("report.col.found")} |`,
    "|---|---|---|---|",
    ...r.signals.map((s) => `| ${s.title} | ${levelText(s.level, t)} | ${s.calibration ? calibrationText(s.calibration, t) : "-"} | ${s.summary} |`),
    "",
    `## ${t("report.limits")}`,
    "",
    ...r.limits.map((l) => `- ${l}`),
    "",
    `<sub>${t("report.footer", { version: r.version })}</sub>`,
  ];
  return lines.join("\n") + "\n";
}

export function gateReportMarkdown(report: GateReport, lang: Lang = reportLang(report)): string {
  const r = inLang(report, lang);
  const { t } = translator(lang);
  const lines = [
    `# ${t("gate.heading", { stage: r.stage, draft: r.draft })}`,
    "",
    `**${resultHeadline(r.verdict, r.counts, t)}**${r.result === "pass" ? ` · ${t("gate.noneFired")}` : ""}`,
    ...(r.result !== "pass" && fixFirstLine(r.topFixes, t) ? ["", fixFirstLine(r.topFixes, t)!] : []),
    "",
    `## ${t("report.fixFirst")}`,
    "",
    ...fixesMd(r.topFixes, t),
    "",
    `## ${t("gate.checks")}`,
    "",
    `| ${t("dh.col.check")} | ${t("report.col.result")} | ${t("gate.col.type")} | ${t("report.col.found")} |`,
    "|---|---|---|---|",
    ...r.checks.map((c) => `| ${c.title} | ${levelText(c.status, t)} | ${kindText(c.kind, t)} | ${c.message} |`),
    "",
    `## ${t("gate.judgments")}`,
    "",
    ...judgmentsMd(r.judgments, t),
    "",
    `## ${t("report.limits")}`,
    "",
    ...r.limits.map((l) => `- ${l}`),
    "",
    `<sub>${t("report.footer", { version: r.version })}</sub>`,
  ];
  return lines.join("\n") + "\n";
}

const STAGE_NAME_KEY: Record<string, MsgKey> = { pitch: "stage.idea", script: "stage.script", cut: "stage.cut" };
const TITLE_FROM_KEY: Record<string, MsgKey> = { flag: "titleFrom.flag", pitch: "titleFrom.pitch", script: "titleFrom.script", "file name": "titleFrom.fileName", "video page": "titleFrom.videoPage" };

/** Ad suitability on this one video (#90 item 4): its own section, never part of the verdict. */
function adsMd(ads: DraftReport["ads"], t: Translator["t"]): string[] {
  if (!ads) return [];
  return [
    `## ${t("ads.headingMd")}`,
    "",
    `${t("ads.heading")}: **${adLevelText(ads.level, t)}**${ads.reason ? ` (${ads.reason})` : ""}.`,
    "",
    ...ads.lines.map((l) => `- ${adWhereText(l.where, t)}, ${adCategoryText(l.category, t)}: "${l.text}"`),
    ...(ads.lines.length ? [""] : []),
    ads.note,
    "",
  ];
}

/** The first line of a draft check: which check ran and why. */
export const draftHeadline = (r: DraftReport, lang: Lang = reportLang(r)) => translator(lang).t("draft.headline", { reason: r.detected.reason });

/** At most n words of a passage, for quoting a shared passage without reprinting the script. */
const firstWords = (text: string, n: number) => {
  const w = text.trim().split(/\s+/);
  return w.length > n ? `${w.slice(0, n).join(" ")}…` : w.join(" ");
};

export function draftReportMarkdown(report: DraftReport, lang: Lang = reportLang(report)): string {
  const r = inLang(report, lang);
  const { t } = translator(lang);
  const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
  const h = r.history;
  const segs = r.segments ?? [];
  const marks = r.marks ?? [];
  const at = (seg: number) => clock(segs[seg]!.start, segs[seg]!.estimated);
  const atMatch = (x?: number, estimated?: boolean) => (x !== undefined ? ` ${t("draft.at", { time: clock(x, estimated) })}` : "");
  const fixLines: string[] = r.topFixes.length
    ? r.topFixes.flatMap((f) => {
        const where = f.where ? `${clock(f.where.at, f.where.estimated)} · ` : "";
        const m = f.where?.match;
        const match = m ? ` ${t("dmd.matches", { video: videoLink(m.ref) ? `[${m.label}](${videoLink(m.ref)})` : `"${m.label}"`, at: atMatch(m.at, m.estimated) })}` : "";
        return [`${f.rank}. **${where}${f.title}** (${fixLabel(f, t)}, ${kindText(f.kind, t)}): ${f.fix}${match}`, ...(m ? [] : f.evidence.map((e) => `   - ${evidenceLine(e)}`))];
      })
    : [t("dh.frag.nothing")];
  const shared = marks.filter((m) => m.kind === "shared");
  const notes: string[] = [];
  const figs = marks.filter((m) => m.kind === "figure");
  const figValues = [...new Set(figs.map((m) => (m.text ?? "").replace(/,/g, "").replace(/%$/, "")))];
  if (figs.length) notes.push(t("dmd.figures", { n: figValues.length, list: figValues.slice(0, 5).join(", ") }));
  const stock = marks.filter((m) => m.kind === "stock");
  if (stock.length) notes.push(t("dmd.stock", { n: stock.length, list: stock.slice(0, 3).map((m) => `${at(m.seg)} "${m.text}"`).join(", ") }));
  notes.push(...r.notes.map((n) => n.text));
  const when = (f: { at?: number; estimated?: boolean }) => (f.at !== undefined ? `${clock(f.at, f.estimated)} ` : "");
  const sheet = h
    ? [
        `## ${t("dmd.since", { headline: draftHeadlineText(r, lang) })}`,
        "",
        t("dmd.sinceLine", { run: h.run, date: h.firstRun.slice(0, 10), first: verdictText(h.firstVerdict, t), now: verdictText(r.verdict, t) }),
        "",
        ...changedMetrics(h, t).map(([l, b, a]) => `- ${l}: ~~${b}~~ → **${a}**`),
        ...h.fixed.map((f) => `- [x] ~~${when(f)}${f.title}~~ (${t("dmd.fixed")})`),
        ...h.open.map((f) => `- [ ] ${when(f)}${f.title} (${t("dmd.open")})`),
        ...h.new.map((f) => `- [ ] ${when(f)}${f.title} (${t("dmd.new")})`),
        "",
      ]
    : [];
  const m = r.measures;
  const lines = [
    `# ${t("dh.pageTitle", { title: r.inputs.title?.value ?? r.draft })}`,
    "",
    `${draftHeadline(r, lang)}.${r.inputs.title ? ` ${t("dmd.title", { title: r.inputs.title.value, from: TITLE_FROM_KEY[r.inputs.title.from] ? t(TITLE_FROM_KEY[r.inputs.title.from]!) : r.inputs.title.from })}` : ""}`,
    "",
    `**${resultHeadline(r.verdict, r.counts, t)}** · ${draftHeadlineText({ ...r, history: undefined }, lang)}${r.result === "pass" ? ` · ${t("dmd.noneFired")}` : r.result === "skipped" ? ` · ${t("dmd.nothingChecked")}` : ""}`,
    ...(m && m.sharedShare !== null ? ["", `${t("dmd.phrasing", { pct: Math.round((1 - m.sharedShare) * 100), n: m.compared })}${m.sharedShare && m.sharedWith ? `; ${t("dmd.sharedMost", { pct: Math.round(m.sharedShare * 100), label: m.sharedWith.label })}` : ""}.`] : []),
    "",
    ...sheet,
    ...r.stages.map((s) => `- ${t(STAGE_NAME_KEY[s.stage]!)}: ${s.verdict === "Not checked" ? t("dmd.notCheckedYet", { reason: String(s.reason) }) : verdictText(s.verdict, t)}`),
    "",
    `## ${t("report.fixFirst")}`,
    "",
    ...fixLines,
    "",
    ...(shared.length ? [`## ${t("dmd.sharedHeading")}`, "", ...shared.map((x) => `- ${at(x.seg)}: "${firstWords(segs[x.seg]!.text.slice(x.from, x.to), 20)}" ${t("dmd.alsoIn", { where: x.label ? `"${x.label}"` : t("dmd.anEarlier") })}${atMatch(x.at, x.atEstimated)}`), ""] : []),
    ...(r.strengths?.length ? [`## ${t("dh.yours")}`, "", ...r.strengths.map((s) => `- ${s.text}`), ""] : []),
    ...(notes.length ? [`## ${t("dh.notes")} ${t("dh.notesNever")}`, "", ...notes.map((n) => `- ${n}`), ""] : []),
    `## ${t("gate.checks")}`,
    "",
    `| ${t("dh.col.check")} | ${t("report.col.result")} | ${t("gate.col.type")} | ${t("report.col.found")} |`,
    "|---|---|---|---|",
    ...r.checks.map((c) => `| ${c.title} | ${c.verdict ? verdictText(c.verdict, t) : levelText(c.status, t)} | ${kindText(c.kind, t)} | ${cell(c.message)} |`),
    "",
    ...adsMd(r.ads, t),
    `## ${t("dmd.questions", { n: r.judgments.length })}`,
    "",
    `| ${t("dmd.col.question")} | ${t("dmd.col.answer")} | ${t("dmd.col.note")} |`,
    "|---|---|---|",
    ...r.judgments.map((j) => `| ${cell(j.title)} | ${j.verdict ? `${answerWord(j.verdict.verdict, t)} (${answeredBy(j, t)})` : t("judg.notAnswered")} | ${cell(j.verdict ? j.verdict.note : j.question)} |`),
    "",
    `## ${t("report.limits")}`,
    "",
    ...r.limits.map((l) => `- ${l}`),
    // Only when this page shows a time: fixes, shared passages and stock phrases carry one.
    ...(segs.some((s) => s.estimated) && (r.topFixes.some((f) => f.where) || shared.length || stock.length) ? [`- ${t("dmd.estimated")}`] : []),
    "",
    `<sub>${t("report.footer", { version: r.version })}</sub>`,
  ];
  // Sections left empty must not leave a double blank line behind.
  return (lines.join("\n") + "\n").replace(/\n{3,}/g, "\n\n");
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function inline(s: string): string {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/&lt;sub&gt;(.*?)&lt;\/sub&gt;/g, "<small>$1</small>");
}

/** Render the Markdown subset the reports use (headings, lists, tables) as one self-contained HTML page. */
export function markdownToHtml(md: string, title: string, lang: Lang = "en"): string {
  const out: string[] = [];
  let list: "ol" | "ul" | null = null;
  let table = false;
  const close = () => {
    if (list) out.push(`</${list}>`);
    if (table) out.push("</tbody></table>");
    list = null;
    table = false;
  };
  for (const line of md.split("\n")) {
    const h = line.match(/^(#{1,3}) (.*)$/);
    const li = line.match(/^(\d+)\. (.*)$/) ?? line.match(/^- (.*)$/);
    const sub = line.match(/^ {3}- (.*)$/);
    if (h) {
      close();
      out.push(`<h${h[1]!.length}>${inline(h[2]!)}</h${h[1]!.length}>`);
    } else if (sub) out.push(`<div class="ev">${inline(sub[1]!)}</div>`);
    else if (li) {
      const kind = /^\d/.test(line) ? "ol" : "ul";
      if (list !== kind) {
        close();
        out.push(`<${kind}>`);
        list = kind;
      }
      out.push(`<li>${inline(li[li.length - 1]!)}</li>`);
    } else if (line.startsWith("|")) {
      const cells = line.slice(1, -1).split("|").map((c) => c.trim());
      if (cells.every((c) => /^-+$/.test(c))) continue;
      if (!table) {
        close();
        out.push(`<table><thead><tr>${cells.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>`);
        table = true;
      } else out.push(`<tr>${cells.map((c) => `<td class="${CELL_CLASS.get(c) ?? ""}">${inline(c)}</td>`).join("")}</tr>`);
    } else if (line.trim()) {
      close();
      out.push(`<p>${inline(line)}</p>`);
    }
  }
  close();
  return `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<style>
body{font:16px/1.5 system-ui,sans-serif;max-width:860px;margin:2rem auto;padding:0 1rem;color:#1a1a1a;background:#fff}
h1{font-size:1.6rem}h2{font-size:1.15rem;margin-top:2rem;border-bottom:1px solid #ddd;padding-bottom:.25rem}
table{border-collapse:collapse;width:100%;font-size:.92rem}th,td{border:1px solid #ddd;padding:.4rem .55rem;text-align:left;vertical-align:top}th{background:#f5f5f5}
.pass{color:#1a7f37;font-weight:600}.review,.warn{color:#9a6700;font-weight:600}.fail,.block{color:#cf222e;font-weight:600}
.ev{margin:.15rem 0 .15rem 1.5rem;color:#555;font-size:.92rem}small{color:#666}
@media (prefers-color-scheme:dark){body{background:#111;color:#eee}th{background:#222}th,td,h2{border-color:#333}.ev,small{color:#aaa}a{color:#6cb6ff}}
</style></head><body>
${out.join("\n")}
</body></html>
`;
}

export function render(built: ChannelReport | GateReport | DraftReport, format: "json" | "md" | "html", lang: Lang = reportLang(built)): string {
  const report = inLang(built, lang);
  if (format === "json") return JSON.stringify(report, null, 2) + "\n";
  if (report.type === "video-draft") {
    const md = draftReportMarkdown(report, lang);
    return format === "md" ? md : renderDraftHtml(report, { lang });
  }
  const md = report.type === "channel-check" ? channelReportMarkdown(report, lang) : gateReportMarkdown(report, lang);
  if (format === "md") return md;
  if (report.type === "channel-check") return renderChannelHtml(report, { lang });
  const gate = report;
  return bilingualPage((l) => markdownToHtml(gateReportMarkdown(inLang(gate, l), l), translator(l).t("gate.pageTitle", { draft: gate.draft }), l), lang);
}
