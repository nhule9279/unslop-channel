/**
 * Download the report in the same two formats as the CLI (`--format md` and `--format json`).
 * An anchor click saves the file. The extension does not ask for the downloads permission.
 */

export const LAST_REPORT_KEY = "lastReport";

export interface StoredReport {
  ref: string;
  markdown: string;
  json: string;
  /** The panel's result view by language (en, vi). Missing in reports saved by an earlier version. */
  views?: Record<string, string>;
  /** The full HTML report, the same file as `--format html`. Missing in reports saved by an earlier version. */
  html?: string;
  /** When the check ran, YYYY-MM-DD: the date in "Since your last check on ..." (#148). */
  checkedAt?: string;
}

export interface ReportFile {
  filename: string;
  mime: string;
  body: string;
}

export function reportFile(ref: string, format: "md" | "json" | "html", body: string): ReportFile {
  const safe = ref.replace(/[^A-Za-z0-9._-]+/g, "").replace(/^_+|_+$/g, "") || "channel";
  switch (format) {
    case "md":
      return { filename: `unslop-${safe}.md`, mime: "text/markdown;charset=utf-8", body };
    case "json":
      return { filename: `unslop-${safe}.json`, mime: "application/json;charset=utf-8", body };
    case "html":
      return { filename: `unslop-${safe}.html`, mime: "text/html;charset=utf-8", body };
    default: {
      const unreachable: never = format;
      return unreachable;
    }
  }
}

export function lastReportFromStorage(all: Record<string, unknown>): StoredReport | undefined {
  const value = all[LAST_REPORT_KEY];
  if (!value || typeof value !== "object") return undefined;
  const report = value as Partial<StoredReport>;
  if (typeof report.ref !== "string" || typeof report.markdown !== "string" || typeof report.json !== "string") return undefined;
  if (!report.ref || !report.markdown || !report.json) return undefined;
  const stored: StoredReport = { ref: report.ref, markdown: report.markdown, json: report.json };
  const views = report.views;
  if (views && typeof views === "object" && Object.values(views).every((v) => typeof v === "string")) stored.views = { ...views };
  if (typeof report.html === "string" && report.html) stored.html = report.html;
  if (typeof report.checkedAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(report.checkedAt)) stored.checkedAt = report.checkedAt;
  return stored;
}

export function downloadText(file: ReportFile): void {
  const blob = new Blob([file.body], { type: file.mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.filename;
  a.rel = "noopener";
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
