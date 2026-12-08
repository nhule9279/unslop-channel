import { historyHeadline } from "./gate/history.ts";
import { bilingualFragment, bilingualPage } from "./bilingual.ts";
import { inLang, reportLang, translator, type Lang, type MsgKey, type Translator } from "./i18n.ts";
import { REPORT_CSS } from "./report-html.ts";
import type { DraftHistory, DraftMetrics, DraftReport, Fix, JudgmentItem, Mark } from "./types.ts";
import { fixFirstLine, resultHeadline, verdictText } from "./verdict-text.ts";

/**
 * The draft report as one self-contained HTML file (#92). First run: the annotated script, with
 * what is the creator's own, the fixes with their times, notes and the reviewer questions. On a
 * rerun the result sheet (before and after) comes first. No network request, no score.
 */

type T = Translator["t"];
const EN: T = translator().t;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const videoUrl = (ref: string, at?: number) => (/^[\w-]{11}$/.test(ref) ? `https://www.youtube.com/watch?v=${ref}${at ? `&t=${Math.floor(at)}s` : ""}` : null);
const LEVEL: Record<string, string> = { pass: "p", warn: "f", block: "s", skipped: "i" };
const BODY: Record<string, string> = { pass: "pass", warn: "review", block: "fail", skipped: "skipped" };

/** 72 → "01:12", 3723 → "1:02:03". An estimated time gets a "~". */
export function clock(seconds: number, estimated = false): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${estimated ? "~" : ""}${h ? `${h}:` : ""}${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** A verdict value (English in the data) in the reader's language. */
export const verdictWord = verdictText;

/** The plain headline, built from the verdict and the fixes. Never a promise. */
export function draftHeadlineText(r: DraftReport, lang: Lang = reportLang(r)): string {
  const { t } = translator(lang);
  if (r.history) return historyHeadline(r.history, lang);
  if (r.result === "skipped") return t("draft.head.nothing");
  const first = r.topFixes[0];
  if (r.result === "block" || r.result === "warn") {
    const shared = new Set((r.marks ?? []).filter((m) => m.kind === "shared").map((m) => m.seg)).size;
    if (first?.signalId === "script.repetition" && shared) return t("draft.head.rewrite", { n: shared });
    const line = fixFirstLine(r.topFixes, t);
    if (line) return line;
    const n = r.checks.filter((c) => c.fix && (c.status === "warn" || c.status === "block")).length;
    return t("draft.head.fix", { n });
  }
  return t(r.segments ? "draft.head.noFlagsScript" : "draft.head.noFlagsChecked", { noFlags: t("verdict.noFlags") });
}

/** Who answered a reviewer question, as the report labels it. */
export function answeredBy(j: JudgmentItem, t: T = EN): string {
  if (!j.verdict) return t("judg.notAnswered");
  const a = j.verdict.assessor?.trim();
  if (!a) return t("judg.reviewer");
  return /agent/i.test(a) ? t("judg.agent") : t("judg.reviewerNamed", { who: a });
}

/** A reviewer's answer as the report shows it: Yes, No or Unsure. */
export const answerWord = (verdict: string, t: T = EN) => t(verdict === "pass" ? "judg.yes" : verdict === "fail" ? "judg.no" : "judg.unsure");

const AD_LEVEL_KEY: Record<string, MsgKey> = { "Likely full ads": "ads.level.full", "May be limited": "ads.level.mayLimited", "Likely limited": "ads.level.limited", "Not checked": "verdict.notChecked" };
const AD_WHERE_KEY: Record<string, MsgKey> = { title: "ads.where.title", description: "ads.where.description", opening: "ads.where.opening", script: "ads.where.script" };
const AD_CATEGORY_KEY: Record<string, MsgKey> = {
  "strong profanity": "ads.cat.strongProfanity",
  profanity: "ads.cat.profanity",
  "occasional profanity": "ads.cat.occasionalProfanity",
  violence: "ads.cat.violence",
  "adult content": "ads.cat.adult",
  "shocking content": "ads.cat.shocking",
  "harmful acts": "ads.cat.harmful",
  "hateful content": "ads.cat.hateful",
  "recreational drugs": "ads.cat.drugs",
  firearms: "ads.cat.firearms",
  "controversial issues": "ads.cat.controversial",
  "sensitive events": "ads.cat.sensitive",
  "enabling dishonest behaviour": "ads.cat.dishonest",
  tobacco: "ads.cat.tobacco",
};
/** Ad level, place and category (English in the data) in the reader's language. */
export const adLevelText = (v: string, t: T = EN) => (AD_LEVEL_KEY[v] ? t(AD_LEVEL_KEY[v]!) : v);
export const adWhereText = (v: string, t: T = EN) => (AD_WHERE_KEY[v] ? t(AD_WHERE_KEY[v]!) : v);
export const adCategoryText = (v: string, t: T = EN) => (AD_CATEGORY_KEY[v] ? t(AD_CATEGORY_KEY[v]!) : v);

/** " at 01:12" after a matched video, or nothing. */
const atText = (t: T, at?: number, estimated?: boolean) => (at !== undefined ? ` ${t("draft.at", { time: clock(at, estimated) })}` : "");

/** The text of a segment with its marks as spans. Overlapping marks nest by splitting at every boundary. */
function markedText(text: string, marks: Mark[], t: T): string {
  if (!marks.length) return esc(text);
  const cuts = [...new Set([0, text.length, ...marks.flatMap((m) => [m.from, m.to])])].filter((x) => x >= 0 && x <= text.length).sort((a, b) => a - b);
  let out = "";
  for (let i = 0; i + 1 < cuts.length; i++) {
    const a = cuts[i]!;
    const b = cuts[i + 1]!;
    const on = marks.filter((m) => m.from <= a && m.to >= b);
    const piece = esc(text.slice(a, b));
    if (!on.length) {
      out += piece;
      continue;
    }
    const cls = [...new Set(on.map((m) => ({ shared: "sh", figure: "fig", stock: "stk", opening: "op" })[m.kind]))].join(" ");
    const sh = on.find((m) => m.kind === "shared");
    const title = sh ? `${t("dh.mark.shared", { label: String(sh.label) })}${atText(t, sh.at, sh.atEstimated)}` : on.some((m) => m.kind === "figure") ? t("dh.mark.figure") : on.some((m) => m.kind === "stock") ? t("dh.mark.stock") : t("dh.mark.opening");
    out += `<span class="${cls}" title="${esc(title)}">${piece}</span>`;
  }
  return out;
}

function fixWhere(f: Fix, t: T): string {
  if (!f.where) return "";
  const m = f.where.match;
  const at = atText(t, m?.at, m?.estimated);
  const url = m ? videoUrl(m.ref, m.at) : null;
  const match = m ? ` · ${t("draft.matches")} ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">"${esc(m.label)}"${esc(at)}</a>` : `"${esc(m.label)}"${esc(at)}`}` : "";
  return `<a class="time" href="#s${f.where.seg}">${esc(clock(f.where.at, f.where.estimated))}</a>${match}`;
}

/** Fixes as a Markdown task list with times, for "Copy fix list". */
export function fixListMarkdown(r: DraftReport, lang: Lang = reportLang(r)): string {
  const { t } = translator(lang);
  return r.topFixes
    .map((f) => {
      const time = f.where ? `${clock(f.where.at, f.where.estimated)} ` : "";
      const m = f.where?.match ? ` (${t("draft.matches")} "${f.where.match.label}"${atText(t, f.where.match.at, f.where.match.estimated)})` : "";
      return `- [ ] ${time}${f.title}${m}: ${f.fix}`;
    })
    .join("\n");
}

const METRIC_KEY: Record<keyof DraftMetrics, MsgKey | ""> = {
  sharedShare: "metric.sharedShare",
  titleSameTemplate: "metric.titleSameTemplate",
  thumbnailsAlike: "metric.thumbnailsAlike",
  figuresSourced: "metric.figuresSourced",
  figuresTotal: "",
  stockPhrases: "metric.stockPhrases",
};

/** The before and after pairs a rerun shows, as label, before, after. Only metrics that changed. */
export function changedMetrics(h: DraftHistory, t: T = EN): [string, string, string][] {
  const out: [string, string, string][] = [];
  const label = (k: keyof DraftMetrics) => (METRIC_KEY[k] ? t(METRIC_KEY[k] as MsgKey) : "");
  for (const k of Object.keys(h.after) as (keyof DraftMetrics)[]) {
    if (k === "figuresTotal" || (k === "figuresSourced" && !("figuresSourced" in h.before))) continue;
    const b = h.before[k];
    const a = h.after[k];
    if (k === "sharedShare") out.push([label(k), pct(b ?? 0), pct(a ?? 0)]);
    else if (k === "figuresSourced") out.push([label(k), `${b ?? 0}/${h.before.figuresTotal ?? 0}`, `${a ?? 0}/${h.after.figuresTotal ?? 0}`]);
    else out.push([label(k), String(b ?? 0), String(a ?? 0)]);
  }
  return out;
}

const dateOf = (iso: string) => iso.slice(0, 10);

function sheetHtml(r: DraftReport, h: DraftHistory, lang: Lang): string {
  const { t } = translator(lang);
  const metrics = changedMetrics(h, t);
  const item = (f: { title: string; at?: number; estimated?: boolean }, cls: string) => `<li class="${cls}">${f.at !== undefined ? `<span class="time">${esc(clock(f.at, f.estimated))}</span> ` : ""}${esc(f.title)}</li>`;
  const left = h.open.length + h.new.length;
  return `<section class="sheet" aria-label="${t("dh.sheet.aria")}">
<div class="sheethead"><div class="ch">${t("dh.sheet.check", { n: h.run })} · ${t("dh.sheet.first")} <span class="nw">${esc(dateOf(h.firstRun))}</span> · ${t("dh.sheet.last")} <span class="nw">${esc(dateOf(h.lastRun))}</span></div>
<h1>${esc(historyHeadline(h, lang))}</h1>
<p>${h.fixed.length ? `${t("dh.sheet.gone", { n: h.fixed.length })} ` : ""}${left ? t("dh.sheet.toDo", { n: left }) : t("dh.sheet.noneFires")} ${t("dh.sheet.firstSaid", { first: esc(verdictWord(h.firstVerdict, t)), now: esc(verdictWord(r.verdict, t)) })}</p>
<div class="stamp"><b>${esc(verdictWord(r.verdict, t).toUpperCase())}</b><span>${t("dh.sheet.stamp")}</span></div></div>
${metrics.length ? `<div class="ba">${metrics.map(([l, b, a]) => `<div><span>${esc(l)}</span><p><s>${esc(b)}</s> → <b>${esc(a)}</b></p></div>`).join("")}</div>` : ""}
${h.fixed.length || h.open.length || h.new.length ? `<div class="lists">${h.fixed.length ? `<div><h3>${t("dh.sheet.fixed")}</h3><ul class="done">${h.fixed.map((f) => item(f, "x")).join("")}</ul></div>` : ""}${h.open.length ? `<div><h3>${t("dh.sheet.open")}</h3><ul>${h.open.map((f) => item(f, "o")).join("")}</ul></div>` : ""}${h.new.length ? `<div><h3>${t("dh.sheet.new")}</h3><ul>${h.new.map((f) => item(f, "n")).join("")}</ul></div>` : ""}</div>` : ""}
</section>`;
}

const DRAFT_CSS = `
.dwrap{max-width:1180px;margin:0 auto;padding:0 max(4vw,16px)}
.dhead{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:24px;align-items:end;padding-block:clamp(24px,4vw,44px) 18px;border-bottom:1px solid var(--line)}
.dhead .ch{color:var(--mut);font-size:15px}.nw{white-space:nowrap}.dhead h1{margin:8px 0 0}
.bar{font-size:15px}.bar .track{display:flex;height:12px;border-radius:6px;overflow:hidden;background:var(--soft);margin:8px 0 6px}
.bar .new{background:#5fd38a}.bar .old{background:#e0a106}.bar small{color:var(--mut);font-size:14px}
.legend{display:flex;flex-wrap:wrap;gap:8px 22px;padding:12px 0;border-bottom:1px solid var(--line);font-size:14px;color:var(--mut)}
.legend i{display:inline-block;width:22px;height:12px;margin-right:6px;vertical-align:-1px;border-radius:3px}
.lg-op{background:light-dark(#dcf5e6,#14381f)}.lg-sh{background:light-dark(#ffe39c,#4d3a05)}.lg-fig{border-bottom:2px dotted #3a7bff;border-radius:0!important;height:8px!important}.lg-stk{border-bottom:2px solid #c4321f;border-radius:0!important;height:8px!important}
.dgrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,22em);gap:clamp(20px,4vw,56px);padding-block:22px}
.seg{display:grid;grid-template-columns:4.2em minmax(0,1fr);gap:14px;margin:0 0 18px;scroll-margin-top:16px}
.seg .t{color:var(--mut);font-size:13px;font-variant-numeric:tabular-nums;padding-top:5px}
.seg p{margin:0;font:18px/1.75 Georgia,"Times New Roman",serif;overflow-wrap:anywhere}
.seg:target p{outline:2px solid #3a7bff;outline-offset:6px;border-radius:2px}
.sh{background:light-dark(#ffe39c,#4d3a05);box-shadow:inset 0 -2px #e0a106}.op{background:light-dark(#dcf5e6,#14381f)}
.fig{text-decoration:underline dotted #3a7bff 2px;text-underline-offset:4px}.stk{text-decoration:underline wavy #c4321f 1.5px;text-underline-offset:4px}
.side{display:grid;gap:14px;align-content:start}
.card{border:1px solid var(--line);border-left:4px solid var(--mut);border-radius:10px;padding:14px 16px;font-size:15px}
.card h3{margin:0 0 6px;font-size:16px}.card p,.card li{margin:4px 0}.card ul{margin:0;padding-left:18px}
.card.yours{border-left-color:#1a7f37}.card.fixc{border-left-color:#e0a106}.card.fixc.s{border-left-color:#c4321f}.card.notes{border-left-color:#3a7bff}
.card details.more{margin-top:8px;padding-top:8px}.card details.more summary{font-weight:500;font-size:14px;min-height:0}.card details.more li{color:var(--ink)}
.time{font-weight:600;font-variant-numeric:tabular-nums;color:inherit}
.qs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,24em),1fr));gap:12px}
.q{border:1px solid var(--line);border-radius:10px;padding:14px 16px}.q h3{margin:0 0 6px;font-size:16px;line-height:1.3}
.q em{font-style:normal;font-size:12px;font-weight:600;padding:2px 8px;border-radius:10px;background:var(--soft);white-space:nowrap;margin-left:6px}
.q em.p{background:light-dark(#d2f5df,#14381f)}.q em.f{background:light-dark(#ffeab8,#4d3a05)}
.q p{margin:0;color:var(--mut);font-size:15px}.q small{display:block;font-weight:600;color:var(--ink);font-size:13px;margin-bottom:2px}
.sheet{border:1px solid var(--line);border-radius:16px;overflow:hidden;margin-block:clamp(20px,3vw,36px)}
.sheethead{background:var(--field);color:var(--fieldink);padding:clamp(20px,3vw,36px);display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 24px;align-items:center}
.sheethead .ch{grid-column:1/-1;font-weight:600;font-size:15px}.sheethead h1{margin:0}.sheethead p{margin:0;max-width:52ch}
.stamp{grid-row:2/4;grid-column:2;border:3px solid currentColor;border-radius:12px;padding:12px 18px;transform:rotate(-3deg);text-align:center;max-width:15em}
.stamp b{display:block;font-size:26px;letter-spacing:.04em}.stamp span{font-size:13px}
.ba{display:grid;grid-template-columns:repeat(auto-fit,minmax(12em,1fr));border-bottom:1px solid var(--line)}
.ba div{padding:16px 20px;border-right:1px solid var(--line)}.ba span{font-size:14px;color:var(--mut)}.ba p{margin:4px 0 0;font-size:16px}.ba b{font-size:30px}.ba s{color:var(--mut)}
.lists{display:grid;grid-template-columns:repeat(auto-fit,minmax(16em,1fr));gap:8px 28px;padding:18px 20px}
.lists h3{font-size:16px;margin:0 0 6px}.lists ul{margin:0;padding-left:18px}.lists .x{text-decoration:line-through;color:var(--mut)}
@media(max-width:860px){.dhead,.dgrid{grid-template-columns:minmax(0,1fr)}.sheethead{grid-template-columns:minmax(0,1fr)}.stamp{grid-row:auto;grid-column:1;justify-self:start}}
@media(max-width:480px){.seg{grid-template-columns:minmax(0,1fr);gap:2px}.seg p{font-size:17px}}
@media print{[id$=copyfix],[id$=print],.langbar{display:none}.side{position:static;max-height:none}}
`;

function sideHtml(r: DraftReport, t: T): string {
  const out: string[] = [];
  if (r.strengths?.length) out.push(`<div class="card yours"><h3>${t("dh.yours")}</h3><ul>${r.strengths.map((s) => `<li>${esc(s.text)}</li>`).join("")}</ul></div>`);
  for (const f of r.topFixes)
    out.push(`<div class="card fixc ${LEVEL[f.level === "fail" ? "block" : "warn"]}"><h3>${f.where ? `${fixWhere(f, t)} · ` : ""}${esc(f.title)}</h3><p>${esc(f.fix)}</p>${f.evidence.length && !f.where?.match ? `<ul>${f.evidence.map((e) => `<li>${videoUrl(e.ref) ? `<a href="${esc(videoUrl(e.ref)!)}" target="_blank" rel="noopener">${esc(e.label)}</a>` : esc(e.label)}${e.detail ? ` <small>(${esc(e.detail)})</small>` : ""}</li>`).join("")}</ul>` : ""}</div>`);
  const notes: string[] = [];
  const shared = (r.marks ?? []).filter((m) => m.kind === "shared");
  if (shared.length && !r.topFixes.some((f) => f.signalId === "script.repetition"))
    notes.push(t("dh.note.shared", { n: shared.length, list: shared.slice(0, 3).map((m) => `<a class="time" href="#s${m.seg}">${esc(clock(r.segments![m.seg]!.start, r.segments![m.seg]!.estimated))}</a> "${esc(m.label ?? "")}"`).join(", ") }));
  const figs = (r.marks ?? []).filter((m) => m.kind === "figure");
  const figValues = [...new Set(figs.map((m) => (m.text ?? "").replace(/,/g, "").replace(/%$/, "")))];
  if (figs.length) notes.push(t("dh.note.figures", { n: figValues.length, list: esc(figValues.slice(0, 5).join(" · ")) }));
  const stock = (r.marks ?? []).filter((m) => m.kind === "stock");
  if (stock.length) notes.push(t("dh.note.stock", { n: stock.length, list: stock.slice(0, 3).map((m) => `<a class="time" href="#s${m.seg}">${esc(clock(r.segments![m.seg]!.start, r.segments![m.seg]!.estimated))}</a> "${esc(m.text ?? "")}"`).join(", ") }));
  // The fixed notes (voice, presenter, footage, disclosure, sources) are folded: they are the same for every draft that states nothing.
  const fixed = r.notes.length ? `<details class="more"><summary>${t("dh.note.couldNotTell", { n: r.notes.length })}</summary><ul>${r.notes.map((n) => `<li>${esc(n.text)}</li>`).join("")}</ul></details>` : "";
  if (notes.length || fixed) out.push(`<div class="card notes"><h3>${t("dh.notes")} <small>${t("dh.notesNever")}</small></h3>${notes.length ? `<ul>${notes.map((n) => `<li>${n}</li>`).join("")}</ul>` : ""}${fixed}</div>`);
  if (r.topFixes.length) out.push(`<p><button class="btn" id="copyfix" type="button" style="width:100%">${t("dh.copyFix")}</button> <span class="toast" id="fixtoast" role="status"></span></p>`);
  if (!r.topFixes.length && !r.strengths?.length && !notes.length) out.push(`<div class="card"><p>${t("dh.nothingBeside")}</p></div>`);
  return out.join("\n");
}

function questionsHtml(r: DraftReport, t: T): string {
  return `<div class="qs">${r.judgments
    .map((j) => {
      const v = j.verdict;
      const tag = v ? `<em class="${v.verdict === "pass" ? "p" : "f"}">${answerWord(v.verdict, t)}</em>` : `<em>${t("judg.notAnswered")}</em>`;
      return `<div class="q"><h3>${esc(j.title)}${tag}</h3>${v ? `<p><small>${esc(answeredBy(j, t))}</small>${esc(v.note)}</p>` : `<p>${esc(j.question)}</p>`}</div>`;
    })
    .join("")}</div>`;
}

const STAGE_KEY: Record<string, MsgKey> = { pitch: "stage.pitch", script: "stage.script", cut: "stage.cut" };

/** The full draft report, in every language with a switch; options.lang (default: the report's) is shown first. */
export function renderDraftHtml(r: DraftReport, options: { date?: string; lang?: Lang } = {}): string {
  return bilingualPage((lang) => draftPage(inLang(r, lang), { ...options, lang }), options.lang ?? reportLang(r));
}

function draftPage(r: DraftReport, options: { date?: string; lang: Lang }): string {
  const lang = options.lang;
  const { t } = translator(lang);
  const date = options.date ?? new Date().toISOString().slice(0, 10);
  const title = r.inputs.title?.value ?? r.draft;
  const m = r.measures;
  const compared = [m?.compared ? t("dh.comparedScripts", { n: m.compared }) : "", ...r.checks.filter((c) => (c.id === "pitch.title-template" || c.id === "cut.thumbnail") && c.status !== "skipped").map((c) => t(c.id === "cut.thumbnail" ? "dh.comparedThumbnails" : "dh.comparedTitles", { n: String(c.metrics?.compared) }))].filter(Boolean);
  const bar =
    m && m.sharedShare !== null
      ? `<div class="bar">${t("dh.bar.new", { pct: `<b>${pct(1 - m.sharedShare)}</b>` })}<div class="track" role="img" aria-label="${t("dh.bar.aria", { new: pct(1 - m.sharedShare), shared: pct(m.sharedShare) })}"><span class="new" style="width:${(1 - m.sharedShare) * 100}%"></span><span class="old" style="width:${m.sharedShare * 100}%"></span></div><small>${m.sharedShare ? (m.sharedWith ? t("dh.bar.sharedWith", { pct: pct(m.sharedShare), label: esc(m.sharedWith.label) }) : t("dh.bar.shared", { pct: pct(m.sharedShare) })) : t("dh.bar.none")}</small></div>`
      : "";
  const segs = r.segments ?? [];
  const script = segs.length
    ? segs.map((s, i) => `<div class="seg" id="s${i}"><span class="t">${esc(clock(s.start, s.estimated))}</span><p>${markedText(s.text, (r.marks ?? []).filter((x) => x.seg === i), t)}</p></div>`).join("\n")
    : `<div class="card"><p>${t("dh.noScript", { reason: esc(r.stages.find((s) => s.stage === "script")?.reason ?? t("dh.noneGiven")) })}</p></div>`;
  const stages = r.stages.map((s) => `<tr><td>${esc(STAGE_KEY[s.stage] ? t(STAGE_KEY[s.stage]!) : s.stage)}</td><td><span class="tag ${s.verdict === "Needs fixing" ? (r.checks.some((c) => c.id.startsWith(`${s.stage}.`) && c.severity === "high") ? "s" : "f") : s.verdict === "No flags" ? "p" : "i"}">${esc(verdictWord(s.verdict, t))}</span></td><td>${esc(s.reason ?? "")}</td></tr>`).join("");
  const checks = r.checks.map((c) => `<tr><td>${esc(c.title)}</td><td><span class="tag ${LEVEL[c.status] ?? "i"}">${esc(c.verdict ? verdictWord(c.verdict, t) : c.status)}</span></td><td>${esc(c.message)}</td></tr>`).join("");
  const anyEstimated = segs.some((s) => s.estimated);
  const limits = [...r.limits, ...(anyEstimated ? [t("dh.limit.estimated")] : []), t("dh.limit.marks")];
  const data = JSON.stringify({ fixes: fixListMarkdown(r, lang) }).replace(/</g, "\\u003c");
  const q = JSON.stringify;
  return `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t("dh.pageTitle", { title: esc(title) })}</title>
<style>
${REPORT_CSS}${DRAFT_CSS}</style></head>
<body data-v="${BODY[r.result]}">
<div class="dwrap">
${r.history ? sheetHtml(r, r.history, lang) : ""}
<header class="dhead"><div><div class="ch">${r.inputs.link ? t("dh.unlisted") : t("dh.draft")} · ${esc(title)} · ${t("dh.checked")} <span class="nw">${esc(date)}</span>${compared.length ? ` · ${t("dh.comparedWith", { list: esc(compared.join(", ")) })}` : ""}</div>
<h1><span class="chip ${LEVEL[r.result]}" style="font-size:15px;vertical-align:middle">${esc(resultHeadline(r.verdict, r.counts, t))}</span><br>${esc(draftHeadlineText(r.history ? { ...r, history: undefined } : r, lang))}</h1></div>${bar}</header>
${segs.length ? `<div class="legend" aria-label="${t("dh.legend")}"><span><i class="lg-op"></i>${t("dh.legend.opening")}</span><span><i class="lg-sh"></i>${t("dh.legend.shared")}</span><span><i class="lg-fig"></i>${t("dh.legend.figure")}</span><span><i class="lg-stk"></i>${t("dh.legend.stock")}</span></div>` : ""}
<div class="dgrid"><main aria-label="${t("dh.aria.script")}">${script}</main><aside class="side" aria-label="${t("dh.aria.beside")}">${sideHtml(r, t)}</aside></div>
${r.ads ? `<section class="band"><h2>${t("ads.heading")}</h2><p class="lead">${t("ads.lead")}</p><div class="card"><p><b>${esc(adLevelText(r.ads.level, t))}</b>${r.ads.reason ? ` (${esc(r.ads.reason)})` : ""}</p>${r.ads.lines.length ? `<ul>${r.ads.lines.map((l) => `<li>${esc(adWhereText(l.where, t))}, ${esc(adCategoryText(l.category, t))}: "${esc(l.text)}"</li>`).join("")}</ul>` : ""}<p class="note">${esc(r.ads.note)}</p></div></section>` : ""}
<section class="band"><h2>${t("dh.questions", { n: r.judgments.length })}</h2><p class="lead">${t("dh.questionsLead")}</p>${questionsHtml(r, t)}</section>
<section class="band"><details><summary>${t("dh.everyCheck")}</summary>
<div class="tbl"><table><thead><tr><th>${t("dh.col.stage")}</th><th>${t("report.col.result")}</th><th></th></tr></thead><tbody>${stages}</tbody></table></div>
<div class="tbl"><table><thead><tr><th>${t("dh.col.check")}</th><th>${t("report.col.result")}</th><th>${t("report.col.found")}</th></tr></thead><tbody>${checks}</tbody></table></div>
<ul>${limits.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></details>
<p><button class="btn ghost" id="print" type="button">${t("dh.print")}</button></p></section>
</div>
<footer><div class="dwrap">${t("html.footer", { version: esc(r.version) })}</div></footer>
<script type="application/json" id="data">${data}</script>
<script>
{
const D=JSON.parse(document.getElementById("data").textContent);
const $=id=>document.getElementById(id);
if($("copyfix"))$("copyfix").addEventListener("click",()=>{const el=$("fixtoast");if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(D.fixes).then(()=>{el.textContent=${q(t("html.js.copied"))}},()=>{el.textContent=${q(t("html.js.copyBlocked"))}});else el.textContent=${q(t("html.js.copyUnavailable"))}});
$("print").addEventListener("click",()=>window.print());
}
</script>
</body></html>
`;
}

/** The compact draft view shown inline in an agent (MCP Apps): header, what is yours, fixes with times, and on a rerun the before and after. */
/** The inline draft view, in every language with a switch. */
export function renderDraftFragment(r: DraftReport, lang: Lang = reportLang(r)): string {
  return bilingualFragment((l) => draftFragment(inLang(r, l), l), lang);
}

function draftFragment(r: DraftReport, lang: Lang): string {
  const { t } = translator(lang);
  const h = r.history;
  const ba = h ? changedMetrics(h, t) : [];
  const fixes = r.topFixes.length
    ? `<ol class="mfix">${r.topFixes.map((f) => `<li><b>${f.where ? `${esc(clock(f.where.at, f.where.estimated))} · ` : ""}${esc(f.title)}</b>${f.where?.match ? ` <small>${t("draft.matches")} "${esc(f.where.match.label)}"${esc(atText(t, f.where.match.at, f.where.match.estimated))}</small>` : ""}<p>${esc(f.fix)}</p></li>`).join("")}</ol>`
    : `<p class="mcalm">${t("dh.frag.nothing")} ${t("html.notGuarantee")}</p>`;
  return `<div class="mtop"><div class="field"><div class="ch">${esc(r.inputs.title?.value ?? r.draft)}${h ? `<small>${t("dh.sheet.check", { n: h.run })} · ${t("dh.sheet.first")} ${esc(dateOf(h.firstRun))}</small>` : ""}</div><h1>${esc(draftHeadlineText(r, lang))}</h1><div class="count"><span>${esc(resultHeadline(r.verdict, r.counts, t))} · ${r.measures && r.measures.sharedShare !== null ? t("dh.frag.new", { pct: pct(1 - r.measures.sharedShare) }) : t("dh.frag.measuredOnly")}</span></div></div>
<div class="rules">${ba.map(([l, b, a]) => `<div class="row"><div class="lab">${esc(l)}</div><span class="chip p"><s>${esc(b)}</s> → ${esc(a)}</span><span></span></div>`).join("")}${(r.strengths ?? []).map((s) => `<div class="row"><div class="lab">${esc(s.text)}</div><span class="chip p">${t("dh.frag.yours")}</span><span></span></div>`).join("")}</div></div>
<div class="mbody">${fixes}<div class="acts"><button class="btn" id="open" type="button">${t("html.openFull")}</button>${r.topFixes.length ? `<button class="btn ghost" id="copyfix" type="button">${t("dh.copyFix")}</button>` : ""}<span class="toast" id="toast" role="status"></span></div>
<p class="note">${t("html.fragmentNote")}</p></div>`;
}

/** One terminal line on a rerun: "Since check 1: phrasing shared with earlier scripts 41% → 3%; 2 of 2 fixes done." */
export function historyLine(h: DraftHistory, lang: Lang = "en"): string {
  const { t } = translator(lang);
  const metrics = changedMetrics(h, t).map(([l, b, a]) => `${l.toLowerCase()} ${b} → ${a}`);
  const all = h.fixed.length + h.open.length + h.new.length;
  const fixes = all ? t("history.done", { done: h.fixed.length, all }) : t("history.noFixes");
  return t("history.line", { date: dateOf(h.firstRun), list: [...metrics, fixes].join("; "), run: h.run });
}
