import { historyHeadline } from "./gate/history.ts";
import { REPORT_CSS } from "./report-html.ts";
import type { DraftHistory, DraftMetrics, DraftReport, Fix, JudgmentItem, Mark } from "./types.ts";

/**
 * The draft report as one self-contained HTML file (#92). First run: the annotated script, with
 * what is the creator's own, the fixes with their times, notes and the reviewer questions. On a
 * rerun the result sheet (before and after) comes first. No network request, no score.
 */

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

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** The plain headline, built from the verdict and the fixes. Never a promise. */
export function draftHeadlineText(r: DraftReport): string {
  if (r.history) return historyHeadline(r.history);
  if (r.result === "skipped") return "Nothing could be checked from what was given";
  const first = r.topFixes[0];
  if (r.result === "block") {
    const n = r.checks.filter((c) => c.status === "block").length;
    return `Stop: ${n === 1 ? "1 rule stops" : `${n} rules stop`} this draft`;
  }
  if (r.result === "warn") {
    const shared = new Set((r.marks ?? []).filter((m) => m.kind === "shared").map((m) => m.seg)).size;
    if (first?.signalId === "script.repetition" && shared) return `${plural(shared, "passage")} to rewrite`;
    const n = r.checks.filter((c) => c.fix && (c.status === "warn" || c.status === "block")).length;
    return `${plural(n, "thing")} to fix first`;
  }
  return r.segments ? "No flags in this script" : "No flags in what was checked";
}

/** Who answered a reviewer question, as the report labels it. */
export function answeredBy(j: JudgmentItem): string {
  if (!j.verdict) return "Not answered";
  const a = j.verdict.assessor?.trim();
  if (!a) return "Reviewer";
  return /agent/i.test(a) ? "Agent's judgment" : `Reviewer (${a})`;
}

/** The text of a segment with its marks as spans. Overlapping marks nest by splitting at every boundary. */
function markedText(text: string, marks: Mark[]): string {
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
    const title = sh ? `Also in "${sh.label}"${sh.at !== undefined ? ` at ${clock(sh.at, sh.atEstimated)}` : ""}` : on.some((m) => m.kind === "figure") ? "A figure or date with no source in the table" : on.some((m) => m.kind === "stock") ? "A stock phrase" : "An opening unlike the channel's earlier ones";
    out += `<span class="${cls}" title="${esc(title)}">${piece}</span>`;
  }
  return out;
}

function fixWhere(f: Fix): string {
  if (!f.where) return "";
  const m = f.where.match;
  const at = m?.at !== undefined ? ` at ${clock(m.at, m.estimated)}` : "";
  const url = m ? videoUrl(m.ref, m.at) : null;
  const match = m ? ` · matches ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">"${esc(m.label)}"${esc(at)}</a>` : `"${esc(m.label)}"${esc(at)}`}` : "";
  return `<a class="time" href="#s${f.where.seg}">${esc(clock(f.where.at, f.where.estimated))}</a>${match}`;
}

/** Fixes as a Markdown task list with times, for "Copy fix list". */
export function fixListMarkdown(r: DraftReport): string {
  return r.topFixes
    .map((f) => {
      const t = f.where ? `${clock(f.where.at, f.where.estimated)} ` : "";
      const m = f.where?.match ? ` (matches "${f.where.match.label}"${f.where.match.at !== undefined ? ` at ${clock(f.where.match.at, f.where.match.estimated)}` : ""})` : "";
      return `- [ ] ${t}${f.title}${m}: ${f.fix}`;
    })
    .join("\n");
}

const METRIC_LABEL: Record<keyof DraftMetrics, string> = {
  sharedShare: "Phrasing shared with earlier scripts",
  titleSameTemplate: "Titles on the same template",
  thumbnailsAlike: "Thumbnails alike",
  figuresSourced: "Figures with a source",
  figuresTotal: "",
  stockPhrases: "Stock phrases",
};

/** The before and after pairs a rerun shows, as label, before, after. Only metrics that changed. */
export function changedMetrics(h: DraftHistory): [string, string, string][] {
  const out: [string, string, string][] = [];
  for (const k of Object.keys(h.after) as (keyof DraftMetrics)[]) {
    if (k === "figuresTotal" || (k === "figuresSourced" && !("figuresSourced" in h.before))) continue;
    const b = h.before[k];
    const a = h.after[k];
    if (k === "sharedShare") out.push([METRIC_LABEL[k], pct(b ?? 0), pct(a ?? 0)]);
    else if (k === "figuresSourced") out.push([METRIC_LABEL[k], `${b ?? 0}/${h.before.figuresTotal ?? 0}`, `${a ?? 0}/${h.after.figuresTotal ?? 0}`]);
    else out.push([METRIC_LABEL[k], String(b ?? 0), String(a ?? 0)]);
  }
  return out;
}

const dateOf = (iso: string) => iso.slice(0, 10);

function sheetHtml(r: DraftReport, h: DraftHistory): string {
  const metrics = changedMetrics(h);
  const item = (f: { title: string; at?: number; estimated?: boolean }, cls: string) => `<li class="${cls}">${f.at !== undefined ? `<span class="time">${esc(clock(f.at, f.estimated))}</span> ` : ""}${esc(f.title)}</li>`;
  const left = h.open.length + h.new.length;
  return `<section class="sheet" aria-label="Since the first check">
<div class="sheethead"><div class="ch">Check ${h.run} · first checked <span class="nw">${esc(dateOf(h.firstRun))}</span> · last <span class="nw">${esc(dateOf(h.lastRun))}</span></div>
<h1>${esc(historyHeadline(h))}</h1>
<p>${h.fixed.length ? `${plural(h.fixed.length, "fix", "fixes")} from last time ${h.fixed.length === 1 ? "is" : "are"} gone. ` : ""}${left ? `${plural(left, "fix", "fixes")} still to do.` : "None of the rules checked fires now."} The first check said ${esc(h.firstVerdict)}; this one says ${esc(r.verdict)}.</p>
<div class="stamp"><b>${esc(r.verdict.toUpperCase())}</b><span>Only the rules checked here · not a guarantee from YouTube</span></div></div>
${metrics.length ? `<div class="ba">${metrics.map(([l, b, a]) => `<div><span>${esc(l)}</span><p><s>${esc(b)}</s> → <b>${esc(a)}</b></p></div>`).join("")}</div>` : ""}
${h.fixed.length || h.open.length || h.new.length ? `<div class="lists">${h.fixed.length ? `<div><h3>Fixed since last time</h3><ul class="done">${h.fixed.map((f) => item(f, "x")).join("")}</ul></div>` : ""}${h.open.length ? `<div><h3>Still open</h3><ul>${h.open.map((f) => item(f, "o")).join("")}</ul></div>` : ""}${h.new.length ? `<div><h3>New this time</h3><ul>${h.new.map((f) => item(f, "n")).join("")}</ul></div>` : ""}</div>` : ""}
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
@media print{#copyfix,#print{display:none}.side{position:static;max-height:none}}
`;

function sideHtml(r: DraftReport): string {
  const out: string[] = [];
  if (r.strengths?.length) out.push(`<div class="card yours"><h3>What is yours</h3><ul>${r.strengths.map((s) => `<li>${esc(s.text)}</li>`).join("")}</ul></div>`);
  for (const f of r.topFixes)
    out.push(`<div class="card fixc ${LEVEL[f.level === "fail" ? "block" : "warn"]}"><h3>${f.where ? `${fixWhere(f)} · ` : ""}${esc(f.title)}</h3><p>${esc(f.fix)}</p>${f.evidence.length && !f.where?.match ? `<ul>${f.evidence.map((e) => `<li>${videoUrl(e.ref) ? `<a href="${esc(videoUrl(e.ref)!)}" target="_blank" rel="noopener">${esc(e.label)}</a>` : esc(e.label)}${e.detail ? ` <small>(${esc(e.detail)})</small>` : ""}</li>`).join("")}</ul>` : ""}</div>`);
  const notes: string[] = [];
  const shared = (r.marks ?? []).filter((m) => m.kind === "shared");
  if (shared.length && !r.topFixes.some((f) => f.signalId === "script.repetition"))
    notes.push(`${plural(shared.length, "passage")} also in earlier scripts, under the repetition rule's limit: ${shared.slice(0, 3).map((m) => `<a class="time" href="#s${m.seg}">${esc(clock(r.segments![m.seg]!.start, r.segments![m.seg]!.estimated))}</a> "${esc(m.label ?? "")}"`).join(", ")}.`);
  const figs = (r.marks ?? []).filter((m) => m.kind === "figure");
  const figValues = [...new Set(figs.map((m) => (m.text ?? "").replace(/,/g, "").replace(/%$/, "")))];
  if (figs.length) notes.push(`${plural(figValues.length, "figure or date", "figures or dates")} with no source in the table: ${esc(figValues.slice(0, 5).join(" · "))}. Not required.`);
  const stock = (r.marks ?? []).filter((m) => m.kind === "stock");
  if (stock.length) notes.push(`${plural(stock.length, "stock phrase")}: ${stock.slice(0, 3).map((m) => `<a class="time" href="#s${m.seg}">${esc(clock(r.segments![m.seg]!.start, r.segments![m.seg]!.estimated))}</a> "${esc(m.text ?? "")}"`).join(", ")}. A note only.`);
  // The fixed notes (voice, presenter, footage, disclosure, sources) are folded: they are the same for every draft that states nothing.
  const fixed = r.notes.length ? `<details class="more"><summary>${plural(r.notes.length, "thing")} the tool could not tell</summary><ul>${r.notes.map((n) => `<li>${esc(n.text)}</li>`).join("")}</ul></details>` : "";
  if (notes.length || fixed) out.push(`<div class="card notes"><h3>Notes <small>(they never change the result)</small></h3>${notes.length ? `<ul>${notes.map((n) => `<li>${n}</li>`).join("")}</ul>` : ""}${fixed}</div>`);
  if (r.topFixes.length) out.push(`<p><button class="btn" id="copyfix" type="button" style="width:100%">Copy fix list</button> <span class="toast" id="fixtoast" role="status"></span></p>`);
  if (!r.topFixes.length && !r.strengths?.length && !notes.length) out.push(`<div class="card"><p>Nothing to add beside the script.</p></div>`);
  return out.join("\n");
}

function questionsHtml(r: DraftReport): string {
  return `<div class="qs">${r.judgments
    .map((j) => {
      const v = j.verdict;
      const tag = v ? `<em class="${v.verdict === "pass" ? "p" : "f"}">${v.verdict === "pass" ? "Yes" : v.verdict === "fail" ? "No" : "Unsure"}</em>` : `<em>Not answered</em>`;
      return `<div class="q"><h3>${esc(j.title)}${tag}</h3>${v ? `<p><small>${esc(answeredBy(j))}</small>${esc(v.note)}</p>` : `<p>${esc(j.question)}</p>`}</div>`;
    })
    .join("")}</div>`;
}

export function renderDraftHtml(r: DraftReport, options: { date?: string } = {}): string {
  const date = options.date ?? new Date().toISOString().slice(0, 10);
  const title = r.inputs.title?.value ?? r.draft;
  const m = r.measures;
  const compared = [m?.compared ? `${plural(m.compared, "earlier script")} of the channel` : "", ...r.checks.filter((c) => (c.id === "pitch.title-template" || c.id === "cut.thumbnail") && c.status !== "skipped").map((c) => `${c.metrics?.compared} newest ${c.id === "cut.thumbnail" ? "thumbnails" : "titles"}`)].filter(Boolean);
  const bar =
    m && m.sharedShare !== null
      ? `<div class="bar"><b>${pct(1 - m.sharedShare)}</b> of the phrasing is new to the channel<div class="track" role="img" aria-label="${pct(1 - m.sharedShare)} new, ${pct(m.sharedShare)} shared"><span class="new" style="width:${(1 - m.sharedShare) * 100}%"></span><span class="old" style="width:${m.sharedShare * 100}%"></span></div><small>${m.sharedShare ? `${pct(m.sharedShare)} shared${m.sharedWith ? `, most with "${esc(m.sharedWith.label)}"` : ""}` : "No passage of 12 words or more is shared"}</small></div>`
      : "";
  const segs = r.segments ?? [];
  const script = segs.length
    ? segs.map((s, i) => `<div class="seg" id="s${i}"><span class="t">${esc(clock(s.start, s.estimated))}</span><p>${markedText(s.text, (r.marks ?? []).filter((x) => x.seg === i))}</p></div>`).join("\n")
    : `<div class="card"><p>No script was read: ${esc(r.stages.find((s) => s.stage === "script")?.reason ?? "none was given")}.</p></div>`;
  const stages = r.stages.map((s) => `<tr><td>${esc(s.stage[0]!.toUpperCase() + s.stage.slice(1))}</td><td><span class="tag ${s.verdict === "Stop" ? "s" : s.verdict === "Fix first" ? "f" : s.verdict === "No flags" ? "p" : "i"}">${esc(s.verdict)}</span></td><td>${esc(s.reason ?? "")}</td></tr>`).join("");
  const checks = r.checks.map((c) => `<tr><td>${esc(c.title)}</td><td><span class="tag ${LEVEL[c.status] ?? "i"}">${esc(c.verdict ?? c.status)}</span></td><td>${esc(c.message)}</td></tr>`).join("");
  const anyEstimated = segs.some((s) => s.estimated);
  const limits = [...r.limits, ...(anyEstimated ? ["Times marked ~ are estimated at 150 words a minute from the word count; captions give real times."] : []), "Marks show where measured findings sit. The tool writes no rewrite of its own and does not guess whether text was written by a model."];
  const data = JSON.stringify({ fixes: fixListMarkdown(r) }).replace(/</g, "\\u003c");
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Unslop draft check: ${esc(title)}</title>
<style>
${REPORT_CSS}${DRAFT_CSS}</style></head>
<body data-v="${BODY[r.result]}">
<div class="dwrap">
${r.history ? sheetHtml(r, r.history) : ""}
<header class="dhead"><div><div class="ch">${r.inputs.link ? "Unlisted draft" : "Draft"} · ${esc(title)} · checked <span class="nw">${esc(date)}</span>${compared.length ? ` · compared with ${esc(compared.join(", "))}` : ""}</div>
<h1><span class="chip ${LEVEL[r.result]}" style="font-size:15px;vertical-align:middle">${esc(r.verdict)}</span><br>${esc(draftHeadlineText(r.history ? { ...r, history: undefined } : r).replace(/^Stop: /, ""))}</h1></div>${bar}</header>
${segs.length ? `<div class="legend" aria-label="Legend"><span><i class="lg-op"></i>Opening new to the channel</span><span><i class="lg-sh"></i>Also in an earlier script</span><span><i class="lg-fig"></i>Figure or date with no source (a note)</span><span><i class="lg-stk"></i>Stock phrase (a note)</span></div>` : ""}
<div class="dgrid"><main aria-label="The script">${script}</main><aside class="side" aria-label="Beside the script">${sideHtml(r)}</aside></div>
${r.ads ? `<section class="band"><h2>Ads on this video</h2><p class="lead">Separate from the result above: it never changes the verdict or the fixes.</p><div class="card"><p><b>${esc(r.ads.level)}</b>${r.ads.reason ? ` (${esc(r.ads.reason)})` : ""}</p>${r.ads.lines.length ? `<ul>${r.ads.lines.map((l) => `<li>${esc(l.where)}, ${esc(l.category)}: "${esc(l.text)}"</li>`).join("")}</ul>` : ""}<p class="note">${esc(r.ads.note)}</p></div></section>` : ""}
<section class="band"><h2>${r.judgments.length} questions for a reviewer</h2><p class="lead">They never change the result. Through an agent, the agent answers them; in a terminal run they are left for someone who did not make this video.</p>${questionsHtml(r)}</section>
<section class="band"><details><summary>Every check, and its limits</summary>
<div class="tbl"><table><thead><tr><th>Stage</th><th>Result</th><th></th></tr></thead><tbody>${stages}</tbody></table></div>
<div class="tbl"><table><thead><tr><th>Check</th><th>Result</th><th>What was found</th></tr></thead><tbody>${checks}</tbody></table></div>
<ul>${limits.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></details>
<p><button class="btn ghost" id="print" type="button">Print or save as PDF</button></p></section>
</div>
<footer><div class="dwrap">unslop-channel ${esc(r.version)} · Not affiliated with YouTube · Made on this computer, nothing uploaded.</div></footer>
<script type="application/json" id="data">${data}</script>
<script>
{
const D=JSON.parse(document.getElementById("data").textContent);
const $=id=>document.getElementById(id);
if($("copyfix"))$("copyfix").addEventListener("click",()=>{const el=$("fixtoast");if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(D.fixes).then(()=>{el.textContent="Copied."},()=>{el.textContent="Copy was blocked. Select the text by hand."});else el.textContent="Copy is not available here."});
$("print").addEventListener("click",()=>window.print());
}
</script>
</body></html>
`;
}

/** The compact draft view shown inline in an agent (MCP Apps): header, what is yours, fixes with times, and on a rerun the before and after. */
export function renderDraftFragment(r: DraftReport): string {
  const h = r.history;
  const ba = h ? changedMetrics(h) : [];
  const fixes = r.topFixes.length
    ? `<ol class="mfix">${r.topFixes.map((f) => `<li><b>${f.where ? `${esc(clock(f.where.at, f.where.estimated))} · ` : ""}${esc(f.title)}</b>${f.where?.match ? ` <small>matches "${esc(f.where.match.label)}"${f.where.match.at !== undefined ? ` at ${esc(clock(f.where.match.at, f.where.match.estimated))}` : ""}</small>` : ""}<p>${esc(f.fix)}</p></li>`).join("")}</ol>`
    : `<p class="mcalm">Nothing needs fixing in what was checked. That is not a guarantee of monetization.</p>`;
  return `<div class="mtop"><div class="field"><div class="ch">${esc(r.inputs.title?.value ?? r.draft)}${h ? `<small>Check ${h.run} · first checked ${esc(dateOf(h.firstRun))}</small>` : ""}</div><h1>${esc(draftHeadlineText(r))}</h1><div class="count"><span>${esc(r.verdict)} · ${r.measures && r.measures.sharedShare !== null ? `${pct(1 - r.measures.sharedShare)} of the phrasing new to the channel` : "measured rules only"}</span></div></div>
<div class="rules">${ba.map(([l, b, a]) => `<div class="row"><div class="lab">${esc(l)}</div><span class="chip p"><s>${esc(b)}</s> → ${esc(a)}</span><span></span></div>`).join("")}${(r.strengths ?? []).map((s) => `<div class="row"><div class="lab">${esc(s.text)}</div><span class="chip p">Yours</span><span></span></div>`).join("")}</div></div>
<div class="mbody">${fixes}<div class="acts"><button class="btn" id="open" type="button">Open full report</button>${r.topFixes.length ? `<button class="btn ghost" id="copyfix" type="button">Copy fix list</button>` : ""}<span class="toast" id="toast" role="status"></span></div>
<p class="note">Runs on your computer. Not YouTube data. Not affiliated with YouTube.</p></div>`;
}

/** One terminal line on a rerun: "Since check 1: phrasing shared with earlier scripts 41% → 3%; 2 of 2 fixes done." */
export function historyLine(h: DraftHistory): string {
  const metrics = changedMetrics(h).map(([l, b, a]) => `${l.toLowerCase()} ${b} → ${a}`);
  const all = h.fixed.length + h.open.length + h.new.length;
  const fixes = all ? `${h.fixed.length} of ${all} fix${all === 1 ? "" : "es"} done` : "no fixes before or now";
  return `Since check 1 (${dateOf(h.firstRun)}): ${[...metrics, fixes].join("; ")}. This is check ${h.run}.`;
}
