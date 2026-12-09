/**
 * Shared pieces of the creator views (#148): the side panel and the HTML report.
 * One status chip per rule, a trust sentence only where calibration does not back a flag,
 * plain reasons for rules that were not checked, and the comparison with the last check.
 * Markdown and JSON do not use this: they keep the calibration label for agents and the CLI.
 */
import type { Translator, MsgKey } from "./i18n.ts";
import type { ChannelReport, Level, SignalResult } from "./types.ts";

type T = Translator["t"];

const CHIP_ICON: Record<Level, string> = { fail: "🛑", review: "⚠️", info: "ℹ️", pass: "✅", skipped: "⏸" };

/** The status chip: the label and a short action, e.g. "Low risk · Worth fixing". */
export function chipText(level: Level, t: T, icon = false): string {
  const text = t(`chip.${level}` as MsgKey);
  return icon ? `${CHIP_ICON[level]} ${text}` : text;
}

/** The one trust sentence a row may carry, or "" (spec 3). */
export function trustNote(s: Pick<SignalResult, "level" | "calibration">, t: T): string {
  if (s.level === "skipped" || s.level === "pass") return "";
  if (s.calibration === "being-calibrated") return t("trust.testing");
  if (s.level === "review" && (s.calibration === "early" || s.calibration === "not-yet")) return t("trust.new");
  return "";
}

/** A CLI hint such as "Pass them with --transcripts." or "(--deep)": useless in the panel. */
const CLI_HINT = /\s*[^.]*--[a-z][\w-]*[^.]*\.?/g;

/** "What we saw" for a row: the plain reason when not checked, else the summary and the trust sentence. */
export function whatWeSaw(s: Pick<SignalResult, "level" | "calibration" | "summary" | "skipReason">, t: T): string {
  if (s.level === "skipped") return s.skipReason ? t(`skip.${s.skipReason}` as MsgKey) : s.summary.replace(CLI_HINT, "").trim();
  // The calibration sentence the core adds to a capped rule says the same as the trust sentence, in jargon.
  const cap = ` ${t("channel.uncalibratedCap", { low: t("severity.low"), high: t("severity.high") })}`;
  const summary = s.summary.replace(cap, "");
  const note = trustNote(s, t);
  return note ? `${summary} ${note}` : summary;
}

/** Reasons a new read can change: the panel offers Check again only for these. Few videos or comments turned off stay as they are. */
export function canRetry(s: Pick<SignalResult, "level" | "skipReason">): boolean {
  return s.level === "skipped" && s.skipReason !== "few-videos" && s.skipReason !== "comments-off" && s.skipReason !== "short-transcripts";
}

const ORDER: Record<Level, number> = { fail: 0, review: 1, info: 2, pass: 3, skipped: 4 };

/** Rows in reading order: high risk, low risk, info, no flags, not checked; report order within each. */
export function creatorOrder<S extends Pick<SignalResult, "level">>(signals: S[]): S[] {
  return signals.map((s, i) => [s, i] as const).sort((a, b) => ORDER[a[0].level] - ORDER[b[0].level] || a[1] - b[1]).map(([s]) => s);
}

/** Rules checked and all rules, for "Checked 6 of 9 checks". */
export function checkedCount(r: Pick<ChannelReport, "signals">): { checked: number; total: number } {
  return { checked: r.signals.filter((s) => s.level !== "skipped").length, total: r.signals.length };
}

const fired = (r: Pick<ChannelReport, "signals">) => new Set(r.signals.filter((s) => s.level === "review" || s.level === "fail").map((s) => s.id));

/** What changed since an earlier check of the same channel, counted on rules that fired. Undefined for another channel. */
export function sinceLast(prev: Pick<ChannelReport, "signals" | "channel"> | undefined, cur: Pick<ChannelReport, "signals" | "channel">): { fixed: number; open: number; new: number } | undefined {
  if (!prev || !prev.channel.id || prev.channel.id !== cur.channel.id) return undefined;
  const a = fired(prev), b = fired(cur);
  return { fixed: [...a].filter((id) => !b.has(id)).length, open: [...a].filter((id) => b.has(id)).length, new: [...b].filter((id) => !a.has(id)).length };
}
