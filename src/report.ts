import type { ChannelReport, DraftReport, Evidence, Fix, GateReport, JudgmentItem } from "./types.ts";

import { CALIBRATION_LABEL } from "./config.ts";
import { renderChannelHtml } from "./report-html.ts";
import { answeredBy, changedMetrics, clock, draftHeadlineText, renderDraftHtml } from "./report-draft-html.ts";
import { verdictOf } from "./types.ts";
import { LANGS, translator, type Lang, type MsgKey, type Translator } from "./i18n.ts";

/** Colours a result cell by its verdict word, in whichever language the table was written. */
const CELL_CLASS = new Map(LANGS.flatMap((l) => {
  const { t } = translator(l);
  return [[t("verdict.noFlags"), "pass"], [t("verdict.fixFirst"), "warn"], [t("verdict.stop"), "block"]] as [string, string][];
}));

const VERDICT_KEY: Record<string, MsgKey> = { "No flags": "verdict.noFlags", "Fix first": "verdict.fixFirst", Stop: "verdict.stop", Info: "verdict.info", "Not measured": "verdict.notMeasured", "Not checked": "verdict.notChecked" };
/** A verdict value (always English in the data) in the reader's language. */
export const verdictText = (v: string, t: Translator["t"] = translator().t) => (VERDICT_KEY[v] ? t(VERDICT_KEY[v]!) : v);
const LEVEL_LABEL = new Proxy({} as Record<string, string>, { get: (_t, k: string) => verdictOf(k as never) });
const levelText = (level: string, t: Translator["t"]) => verdictText(verdictOf(level as never), t);
const KIND_LABEL: Record<string, string> = { measured: "measured", "hard-rule": "hard rule", judgment: "judgment" };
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
    out.push(`${f.rank}. **${f.title}** (${levelText(f.level, t)}, ${kindText(f.kind, t)}): ${f.fix}`);
    for (const e of f.evidence) out.push(`   - ${evidenceLine(e)}`);
  }
  return out;
}

function judgmentsMd(items: JudgmentItem[]): string[] {
  const out = ["| Question | Verdict | Note |", "|---|---|---|"];
  for (const j of items)
    out.push(`| ${j.title}${j.trigger ? " (flagged by the engine)" : ""} | ${j.verdict ? (j.verdict.verdict === "pass" ? "No flags" : "Fix first") : "not answered"} | ${j.verdict ? `${j.verdict.note}${j.verdict.assessor ? ` (${j.verdict.assessor})` : ""}` : j.question} |`);
  return out;
}

export function channelReportMarkdown(r: ChannelReport, lang: Lang = "en"): string {
  const { t } = translator(lang);
  const lines = [
    `# ${t("report.channelHeading", { title: r.channel.title })}`,
    "",
    `**${verdictText(r.overall.verdict, t)}** · ${r.summary.rulesMeasured ? `${t("report.rulesFlagged", { k: r.summary.rulesFlagged, n: r.summary.rulesMeasured })} · ` : ""}${t("report.counts", { videos: r.videosAnalyzed, transcripts: r.transcriptsAnalyzed, source: r.dataSource })}`,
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

export function gateReportMarkdown(r: GateReport): string {
  const lines = [
    `# Unslop video gate: ${r.stage} stage, ${r.draft}`,
    "",
    `**${r.verdict}**${r.result === "pass" ? " · none of the rules checked at this stage fired" : ""}`,
    "",
    "## Fix these first",
    "",
    ...fixesMd(r.topFixes),
    "",
    "## Checks",
    "",
    "| Check | Result | Type | What was found |",
    "|---|---|---|---|",
    ...r.checks.map((c) => `| ${c.title} | ${LEVEL_LABEL[c.status]} | ${KIND_LABEL[c.kind]} | ${c.message} |`),
    "",
    "## Judgment items (for a reviewer who did not make this draft)",
    "",
    ...judgmentsMd(r.judgments),
    "",
    "## Limits",
    "",
    ...r.limits.map((l) => `- ${l}`),
    "",
    `<sub>unslop-channel ${r.version}. Not affiliated with YouTube.</sub>`,
  ];
  return lines.join("\n") + "\n";
}

const STAGE_NAME: Record<string, string> = { pitch: "Idea", script: "Script", cut: "Cut" };
const TITLE_FROM: Record<string, string> = { flag: "from --title", pitch: "from the pitch", script: "from the script; change with --title", "file name": "from the file name; change with --title", "video page": "from the video page" };

/** Ad suitability on this one video (#90 item 4): its own section, never part of the verdict. */
function adsMd(ads: DraftReport["ads"]): string[] {
  if (!ads) return [];
  return [
    "## Ads on this video (separate from the result above)",
    "",
    `Ads on this video: **${ads.level}**${ads.reason ? ` (${ads.reason})` : ""}.`,
    "",
    ...ads.lines.map((l) => `- ${l.where}, ${l.category}: "${l.text}"`),
    ...(ads.lines.length ? [""] : []),
    ads.note,
    "",
  ];
}

/** The first line of a draft check: which check ran and why. */
export const draftHeadline = (r: DraftReport) => `Draft check: ${r.detected.reason}`;

/** At most n words of a passage, for quoting a shared passage without reprinting the script. */
const firstWords = (text: string, n: number) => {
  const w = text.trim().split(/\s+/);
  return w.length > n ? `${w.slice(0, n).join(" ")}…` : w.join(" ");
};

export function draftReportMarkdown(r: DraftReport): string {
  const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
  const h = r.history;
  const segs = r.segments ?? [];
  const marks = r.marks ?? [];
  const at = (seg: number) => clock(segs[seg]!.start, segs[seg]!.estimated);
  const fixLines: string[] = r.topFixes.length
    ? r.topFixes.flatMap((f) => {
        const where = f.where ? `${clock(f.where.at, f.where.estimated)} · ` : "";
        const m = f.where?.match;
        const match = m ? ` Matches ${videoLink(m.ref) ? `[${m.label}](${videoLink(m.ref)})` : `"${m.label}"`}${m.at !== undefined ? ` at ${clock(m.at, m.estimated)}` : ""}.` : "";
        return [`${f.rank}. **${where}${f.title}** (${LEVEL_LABEL[f.level]}, ${KIND_LABEL[f.kind]}): ${f.fix}${match}`, ...(m ? [] : f.evidence.map((e) => `   - ${evidenceLine(e)}`))];
      })
    : ["Nothing needs fixing in what was checked."];
  const shared = marks.filter((m) => m.kind === "shared");
  const notes: string[] = [];
  const figs = marks.filter((m) => m.kind === "figure");
  const figValues = [...new Set(figs.map((m) => (m.text ?? "").replace(/,/g, "").replace(/%$/, "")))];
  if (figs.length) notes.push(`${figValues.length} figure(s) or date(s) with no source in the table: ${figValues.slice(0, 5).join(", ")}. Not required.`);
  const stock = marks.filter((m) => m.kind === "stock");
  if (stock.length) notes.push(`${stock.length} stock phrase(s): ${stock.slice(0, 3).map((m) => `${at(m.seg)} "${m.text}"`).join(", ")}.`);
  notes.push(...r.notes.map((n) => n.text));
  const sheet = h
    ? [
        `## Since check 1: ${draftHeadlineText(r)}`,
        "",
        `Check ${h.run}, first checked ${h.firstRun.slice(0, 10)}. The first check said ${h.firstVerdict}; this one says ${r.verdict}.`,
        "",
        ...changedMetrics(h).map(([l, b, a]) => `- ${l}: ~~${b}~~ → **${a}**`),
        ...h.fixed.map((f) => `- [x] ~~${f.at !== undefined ? `${clock(f.at, f.estimated)} ` : ""}${f.title}~~ (fixed)`),
        ...h.open.map((f) => `- [ ] ${f.at !== undefined ? `${clock(f.at, f.estimated)} ` : ""}${f.title} (still open)`),
        ...h.new.map((f) => `- [ ] ${f.at !== undefined ? `${clock(f.at, f.estimated)} ` : ""}${f.title} (new)`),
        "",
      ]
    : [];
  const m = r.measures;
  const lines = [
    `# Unslop draft check: ${r.inputs.title?.value ?? r.draft}`,
    "",
    `${draftHeadline(r)}.${r.inputs.title ? ` Title: "${r.inputs.title.value}" (${TITLE_FROM[r.inputs.title.from]}).` : ""}`,
    "",
    `**${r.verdict}** · ${draftHeadlineText({ ...r, history: undefined }).replace(/^Stop: /, "")}${r.result === "pass" ? " · none of the rules checked fired" : r.result === "skipped" ? " · nothing could be checked from what was given" : ""}`,
    ...(m && m.sharedShare !== null ? ["", `${Math.round((1 - m.sharedShare) * 100)}% of the phrasing is new to the channel (compared with ${m.compared} earlier script${m.compared === 1 ? "" : "s"})${m.sharedShare && m.sharedWith ? `; ${Math.round(m.sharedShare * 100)}% is shared, most with "${m.sharedWith.label}"` : ""}.`] : []),
    "",
    ...sheet,
    ...r.stages.map((s) => `- ${STAGE_NAME[s.stage]}: ${s.verdict === "Not checked" ? `Not checked yet (${s.reason})` : s.verdict}`),
    "",
    "## Fix these first",
    "",
    ...fixLines,
    "",
    ...(shared.length ? ["## Shared with earlier scripts", "", ...shared.map((x) => `- ${at(x.seg)}: "${firstWords(segs[x.seg]!.text.slice(x.from, x.to), 20)}" also in ${x.label ? `"${x.label}"` : "an earlier script"}${x.at !== undefined ? ` at ${clock(x.at, x.atEstimated)}` : ""}`), ""] : []),
    ...(r.strengths?.length ? ["## What is yours", "", ...r.strengths.map((s) => `- ${s.text}`), ""] : []),
    ...(notes.length ? ["## Notes (they never change the result)", "", ...notes.map((n) => `- ${n}`), ""] : []),
    "## Checks",
    "",
    "| Check | Result | Type | What was found |",
    "|---|---|---|---|",
    ...r.checks.map((c) => `| ${c.title} | ${c.verdict ?? LEVEL_LABEL[c.status]} | ${KIND_LABEL[c.kind]} | ${cell(c.message)} |`),
    "",
    ...adsMd(r.ads),
    `## ${r.judgments.length} questions for a reviewer (they never change the result)`,
    "",
    "| Question | Answer | Note |",
    "|---|---|---|",
    ...r.judgments.map((j) => `| ${cell(j.title)} | ${j.verdict ? `${j.verdict.verdict === "pass" ? "Yes" : j.verdict.verdict === "fail" ? "No" : "Unsure"} (${answeredBy(j)})` : "Not answered"} | ${cell(j.verdict ? j.verdict.note : j.question)} |`),
    "",
    "## Limits",
    "",
    ...r.limits.map((l) => `- ${l}`),
    // Only when this page shows a time: fixes, shared passages and stock phrases carry one.
    ...(segs.some((s) => s.estimated) && (r.topFixes.some((f) => f.where) || shared.length || stock.length) ? ["- Times marked ~ are estimated at 150 words a minute from the word count."] : []),
    "",
    `<sub>unslop-channel ${r.version}. Not affiliated with YouTube.</sub>`,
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
export function markdownToHtml(md: string, title: string): string {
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
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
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

export function render(report: ChannelReport | GateReport | DraftReport, format: "json" | "md" | "html"): string {
  if (format === "json") return JSON.stringify(report, null, 2) + "\n";
  if (report.type === "video-draft") {
    const md = draftReportMarkdown(report);
    return format === "md" ? md : renderDraftHtml(report);
  }
  const md = report.type === "channel-check" ? channelReportMarkdown(report) : gateReportMarkdown(report);
  if (format === "md") return md;
  if (report.type === "channel-check") return renderChannelHtml(report);
  return markdownToHtml(md, `Unslop video gate: ${report.draft}`);
}
