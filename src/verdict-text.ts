import { translator, type MsgKey, type Translator } from "./i18n.ts";
import { verdictOf, type Fix, type SeverityCounts } from "./types.ts";

/**
 * The result words in the reader's language (#107): the overall result (No flags, Needs fixing,
 * Not enough data), the severity of each finding (High risk, Low risk) and the headline that joins them.
 */

type T = Translator["t"];
const EN: T = translator().t;

const VERDICT_KEY: Record<string, MsgKey> = {
  "No flags": "verdict.noFlags",
  "Needs fixing": "verdict.needsFixing",
  "Not enough data": "verdict.notEnoughData",
  "High risk": "severity.high",
  "Low risk": "severity.low",
  Info: "verdict.info",
  "Not measured": "verdict.notMeasured",
  "Not checked": "verdict.notChecked",
  // The words before #107, still in draft history files written on this machine by an earlier version.
  "Fix first": "verdict.needsFixing",
  Stop: "verdict.needsFixing",
};

/** A verdict value (always English in the data) in the reader's language. */
export const verdictText = (v: string, t: T = EN) => (VERDICT_KEY[v] ? t(VERDICT_KEY[v]!) : v);

/** A level or gate status as the wording of one finding. */
export const levelText = (level: string, t: T = EN) => verdictText(verdictOf(level as never), t);

/** "1 high risk, 2 low risk", leaving out a kind with none. Empty when nothing fired. */
export function countsText(c: SeverityCounts | undefined, t: T = EN): string {
  if (!c) return "";
  if (c.high && c.low) return t("result.counts", { high: c.high, low: c.low });
  if (c.high) return t("result.countsHigh", { high: c.high });
  if (c.low) return t("result.countsLow", { low: c.low });
  return "";
}

/** The result with its counts: "Needs fixing · 1 high risk, 2 low risk", or the result alone. */
export function resultHeadline(verdict: string, counts: SeverityCounts | undefined, t: T = EN): string {
  const c = countsText(counts, t);
  return c ? `${verdictText(verdict, t)} · ${c}` : verdictText(verdict, t);
}

/** "Fix first: <finding>", naming the first fix (high risk before low risk). Undefined when there is none. */
export const fixFirstLine = (fixes: Fix[], t: T = EN): string | undefined => (fixes[0] ? t("result.fixFirstLine", { finding: fixes[0].title }) : undefined);

/** How a fix is labelled: its severity, or Needs fixing for a reviewer's judgment, which never carries one. */
export const fixLabel = (f: Fix, t: T = EN): string => (f.severity ? t(f.severity === "high" ? "severity.high" : "severity.low") : f.kind === "judgment" ? t("verdict.needsFixing") : levelText(f.level, t));
