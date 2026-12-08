import type { DraftHistory, DraftMetrics, DraftReport, HistoryFix, Verdict } from "../types.ts";
import { translator, type Lang } from "../i18n.ts";

/**
 * The local history of a draft's checks, for the before and after on a rerun (#92). Pure: the
 * caller reads and writes the file. Each run keeps its date, verdict, metrics, fixes and note ids;
 * never the script text.
 */

export const HISTORY_VERSION = 1;
export const MAX_RUNS = 20;

export interface HistoryRun {
  /** Which check of this draft it was: 1 for the first. Counts runs beyond the 20 kept. */
  n: number;
  at: string;
  verdict: Verdict;
  metrics: DraftMetrics;
  fixes: HistoryFix[];
  notes: string[];
}

export interface HistoryFile {
  version: number;
  runs: HistoryRun[];
}

/** The metrics a rerun compares, read from the report. Missing ones were not measured. */
export function metricsOf(r: DraftReport): DraftMetrics {
  const m: DraftMetrics = {};
  const metric = (id: string, key: string) => {
    const v = r.checks.find((c) => c.id === id && c.status !== "skipped")?.metrics?.[key];
    return typeof v === "number" ? v : undefined;
  };
  if (r.measures?.sharedShare !== null && r.measures?.sharedShare !== undefined) m.sharedShare = Math.round(r.measures.sharedShare * 1000) / 1000;
  const title = metric("pitch.title-template", "sameTemplate");
  if (title !== undefined) m.titleSameTemplate = title;
  const thumbs = metric("cut.thumbnail", "alike");
  if (thumbs !== undefined) m.thumbnailsAlike = thumbs;
  if (r.measures?.figures.total) {
    m.figuresSourced = r.measures.figures.sourced;
    m.figuresTotal = r.measures.figures.total;
  }
  if (r.measures) m.stockPhrases = r.measures.stockPhrases;
  return m;
}

/** Every fix in the report, not only the top three, with its time when it points at the script. */
export function fixesOf(r: DraftReport): HistoryFix[] {
  return r.checks
    .filter((c) => c.fix && (c.status === "block" || c.status === "warn"))
    .map((c) => {
      const where = r.topFixes.find((f) => f.signalId === c.id)?.where;
      return { id: c.id, title: c.title, ...(where ? { at: where.at, estimated: where.estimated } : {}) };
    });
}

export function runOf(r: DraftReport, at: Date, n = 1): HistoryRun {
  return { n, at: at.toISOString(), verdict: r.verdict, metrics: metricsOf(r), fixes: fixesOf(r), notes: r.notes.map((n) => n.id) };
}

/** A history file as read from the cache; anything unreadable or from another version is no history. */
export function parseHistory(raw: string | undefined): HistoryRun[] {
  if (!raw) return [];
  try {
    const f = JSON.parse(raw) as HistoryFile;
    return f.version === HISTORY_VERSION && Array.isArray(f.runs) ? f.runs : [];
  } catch {
    return [];
  }
}

/**
 * This run added to the earlier ones. On a rerun the report gets its before and after: metrics
 * that changed since the first run, and fixes compared with the last run.
 */
export function withHistory(report: DraftReport, earlier: HistoryRun[], now: Date): { report: DraftReport; file: HistoryFile } {
  const last_ = earlier[earlier.length - 1];
  const run = runOf(report, now, (last_?.n ?? earlier.length) + 1);
  const runs = [...earlier, run].slice(-MAX_RUNS);
  const file = { version: HISTORY_VERSION, runs };
  if (!earlier.length) return { report, file };
  const first = earlier[0]!;
  const last = earlier[earlier.length - 1]!;
  const before: DraftMetrics = {};
  const after: DraftMetrics = {};
  for (const k of Object.keys({ ...first.metrics, ...run.metrics }) as (keyof DraftMetrics)[]) {
    if (first.metrics[k] === undefined || run.metrics[k] === undefined || first.metrics[k] === run.metrics[k]) continue;
    before[k] = first.metrics[k];
    after[k] = run.metrics[k];
  }
  // Figures are read as "sourced of total": keep both sides when either changed.
  if ("figuresSourced" in before || "figuresTotal" in before) {
    before.figuresSourced = first.metrics.figuresSourced;
    before.figuresTotal = first.metrics.figuresTotal;
    after.figuresSourced = run.metrics.figuresSourced;
    after.figuresTotal = run.metrics.figuresTotal;
  }
  const now_ = new Set(run.fixes.map((f) => f.id));
  const was = new Set(last.fixes.map((f) => f.id));
  const history: DraftHistory = {
    run: run.n,
    firstRun: first.at,
    lastRun: last.at,
    before,
    after,
    fixed: last.fixes.filter((f) => !now_.has(f.id)),
    open: run.fixes.filter((f) => was.has(f.id)),
    new: run.fixes.filter((f) => !was.has(f.id)),
    firstVerdict: first.verdict,
  };
  return { report: { ...report, history }, file };
}

/** "Nothing left to fix" or "1 of 3 fixes left". Never a promise about the video. */
export function historyHeadline(h: DraftHistory, lang: Lang = "en"): string {
  const { t } = translator(lang);
  const left = h.open.length + h.new.length;
  if (!left) return t("history.none");
  const all = left + h.fixed.length;
  return t("history.left", { left, all });
}
