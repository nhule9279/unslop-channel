import { readFileSync } from "node:fs";

export interface SourceRow {
  claim: string;
  source: string;
  url: string;
  tier: string;
  /** "full-text", "summary-only" or "unverified". */
  status: "full-text" | "summary-only" | "unverified";
  quote: string;
}

/** Minimal RFC 4180 CSV parser (quoted fields, doubled quotes, newlines in quotes). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((f) => f.trim())) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim())) rows.push(row);
  return rows;
}

const ALIASES: Record<keyof SourceRow, string[]> = {
  claim: ["claim", "fact", "statement", "line"],
  source: ["source", "publication", "title", "reference"],
  url: ["url", "link"],
  tier: ["tier", "grade", "rank"],
  status: ["status", "check", "check status", "checked", "verification"],
  quote: ["quote", "excerpt", "verbatim", "original text"],
};

function normalizeStatus(s: string): SourceRow["status"] {
  const x = s.toLowerCase();
  if (/full/.test(x)) return "full-text";
  if (/abstract|summary|snippet/.test(x)) return "summary-only";
  return "unverified";
}

function toRow(rec: Record<string, unknown>): SourceRow {
  const pick = (key: keyof SourceRow) => {
    for (const [k, v] of Object.entries(rec)) if (ALIASES[key].includes(k.trim().toLowerCase())) return String(v ?? "").trim();
    return "";
  };
  return { claim: pick("claim"), source: pick("source"), url: pick("url"), tier: pick("tier"), status: normalizeStatus(pick("status")), quote: pick("quote") };
}

/**
 * The source table: one row per fact used in the script.
 * Columns: claim, source, url, tier, status, quote. CSV or JSON array.
 */
export function parseSources(text: string, format: "csv" | "json"): SourceRow[] {
  let records: Record<string, unknown>[];
  if (format === "json") {
    const data: unknown = JSON.parse(text);
    if (!Array.isArray(data)) throw new Error("sources.json must be an array of rows.");
    records = data as Record<string, unknown>[];
  } else {
    const [header, ...rows] = parseCsv(text);
    if (!header) return [];
    records = rows.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
  }
  return records.map(toRow).filter((r) => r.claim || r.source || r.url);
}

export function loadSources(path: string): SourceRow[] {
  return parseSources(readFileSync(path, "utf8"), path.toLowerCase().endsWith(".json") ? "json" : "csv");
}
