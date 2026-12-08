/**
 * The result as the side panel shows it: a colored verdict block, one row per rule, then the fixes.
 * Same words and data as the HTML report, built from the report JSON the panel stores.
 */
import { verdictLine } from "../src/report-html.ts";
import { calibrationText } from "../src/report.ts";
import { fixFirstLine, fixLabel, levelText } from "../src/verdict-text.ts";
import type { ChannelReport, Evidence, Level } from "../src/types.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Dot and chip color of one rule: coral for high risk, amber for low risk, mint for no flags, grey otherwise. */
export function levelClass(level: Level): "h" | "l" | "ok" | "n" {
  if (level === "fail") return "h";
  if (level === "review") return "l";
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

/** The result view: verdict block, rules, fixes. All text is escaped. */
export function resultHtml(r: ChannelReport): string {
  const s = r.summary;
  const level = r.overall.level;
  const [result, counts] = verdictLine(r).split(" · ");
  const first = level === "review" || level === "fail" ? fixFirstLine(r.topFixes) : undefined;
  const partial = r.partial && r.partialReasons?.length ? `<p class="partial"><b>Partial read.</b> ${esc(r.partialReasons.join(" "))}</p>` : "";
  // "No flags on 5 measured rules" already says the count; the big number is for a result with flags.
  const big = s.rulesMeasured && s.rulesFlagged
    ? `<div class="big"><b>${s.rulesFlagged}</b><span>of ${s.rulesMeasured} measured rules flagged${counts ? `<br>${esc(counts)}` : ""}</span></div>`
    : "";
  const band = `<div class="verdict" data-v="${verdictField(level)}"><div class="kicker">${esc(r.channel.title)}</div><h2>${esc(result ?? "")}</h2>${big}${partial}${first ? `<p class="first">${esc(first)}</p>` : ""}</div>`;

  // Flagged rules first (high risk, then low risk), then no flags, then the rest, each in report order.
  const rank = { h: 0, l: 1, ok: 2, n: 3 };
  const rows = [...r.signals]
    .sort((a, b) => rank[levelClass(a.level)] - rank[levelClass(b.level)])
    .map((x) => `<li class="rule ${levelClass(x.level)}" title="${esc(x.summary)}"><span class="dot" aria-hidden="true"></span><span class="name">${esc(x.title)}${x.calibration ? `<small>${esc(calibrationText(x.calibration))}</small>` : ""}</span><span class="chip">${esc(levelText(x.level))}</span></li>`)
    .join("");
  const rules = `<h3 class="sec">Rules</h3><ul class="rules">${rows}</ul>`;

  const fixes = r.topFixes.length
    ? `<h3 class="sec">Fix these first</h3><ol class="fixes">${r.topFixes
        .map(
          (f) =>
            `<li class="fix ${levelClass(f.level)}"><div class="fix-hd"><b>${esc(f.title)}</b><span class="chip">${esc(fixLabel(f))}</span></div><p>${esc(f.fix)}</p>${
              f.evidence.length ? `<ul class="ev">${f.evidence.slice(0, 3).map(evidenceItem).join("")}</ul>` : ""
            }</li>`,
        )
        .join("")}</ol>`
    : "";

  const read = `<p class="read">${s.read.videosChecked} videos, ${s.read.transcripts} transcripts read. Not a prediction: only YouTube decides monetization.</p>`;
  return `${band}<div class="result-body">${rules}${fixes}${read}</div>`;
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
