import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";
import { parse as parseYaml } from "yaml";
import type { Config } from "../config.ts";
import { DEFAULT_CONFIG } from "../config.ts";
import { readTextDir } from "../ingest/files.ts";
import { translator, withLang, type Lang } from "../i18n.ts";
import { gateJudgments, attachVerdicts } from "../judgments.ts";
import { countSeverity, resultOf, severityOf, verdictOf } from "../types.ts";
import type { Fix, GateCheck, GateReport, GateStatus, JudgmentVerdict, Stage } from "../types.ts";
import { VERSION } from "../version.ts";
import { gateCut, type CutManifest } from "./cut.ts";
import { gatePitch, type Pitch } from "./pitch.ts";
import { gateScript, type ScriptInput } from "./script.ts";
import { loadSources } from "./sources.ts";

export const STAGES: Stage[] = ["pitch", "script", "cut"];

const ORDER: Record<GateStatus, number> = { block: 0, warn: 1, info: 2, pass: 3, skipped: 4 };

/** Fix order: high risk first, then the rest (low risk, a reviewer's "No", a reviewer's "Unsure"). A judgment is never high risk. */
const rankOf = (f: { severity?: string; level: string }) => (f.severity === "high" ? 0 : f.severity === "low" ? 1 : f.level === "fail" ? 2 : 3);

/** Assemble a gate report from finished checks. Pure. */
export function buildGateReport(stage: Stage, draft: string, checks: GateCheck[], verdicts: JudgmentVerdict[] = [], lang: Lang = "en"): GateReport {
  const { t } = translator(lang);
  const judgments = attachVerdicts(gateJudgments(lang)[stage]!, verdicts);
  let result: GateReport["result"] = checks.some((c) => c.status === "block") ? "block" : checks.some((c) => c.status === "warn") ? "warn" : "pass";
  // A reviewer's judgment can turn a pass into a warning, never into a block: only code-checked rules block.
  if (result === "pass" && judgments.some((j) => j.verdict && j.verdict.verdict !== "pass")) result = "warn";
  const fixes: Omit<Fix, "rank">[] = [
    ...checks
      .filter((c) => c.fix && (c.status === "block" || c.status === "warn"))
      .sort((a, b) => ORDER[a.status] - ORDER[b.status])
      .map((c) => ({ signalId: c.id, title: c.title, kind: c.kind, level: c.status === "block" ? ("fail" as const) : ("review" as const), severity: severityOf(c.status), fix: c.fix!, evidence: c.evidence.slice(0, 3) })),
    ...judgments
      .filter((j) => j.verdict && j.verdict.verdict !== "pass")
      .map((j) => ({ signalId: j.id, title: j.title, kind: "judgment" as const, level: j.verdict!.verdict, fix: j.verdict!.note, evidence: j.verdict!.evidence ?? [] })),
  ].sort((a, b) => rankOf(a) - rankOf(b));
  const pending = judgments.filter((j) => !j.verdict).length;
  const limits = [t("gate.limit.noFlags", { noFlags: t("verdict.noFlags") })];
  if (pending) limits.push(t("gate.limit.pending", { n: pending }));
  const out = checks.map((c) => ({ ...c, verdict: verdictOf(c.status), ...(severityOf(c.status) ? { severity: severityOf(c.status) } : {}) }));
  return withLang({ tool: "unslop-channel", version: VERSION, type: "video-gate", stage, draft, result, verdict: resultOf(result), counts: countSeverity(out), checks: out, judgments, topFixes: fixes.slice(0, 3).map((f, i) => ({ rank: i + 1, ...f })), limits } satisfies GateReport, lang);
}

function findFile(dir: string, names: string[]): string | null {
  for (const n of names) if (existsSync(join(dir, n))) return join(dir, n);
  return null;
}

function readData<T>(path: string): T {
  const raw = readFileSync(path, "utf8");
  return (path.endsWith(".json") ? JSON.parse(raw) : parseYaml(raw)) as T;
}

export interface GateOptions {
  config?: Config;
  verdicts?: JudgmentVerdict[];
  /** Folder of earlier scripts from the same channel (script stage). */
  previousDir?: string;
}

/**
 * Run one stage of the gate on a draft folder:
 *   pitch  -> pitch.yaml | pitch.json
 *   script -> script.md + sources.csv | sources.json
 *   cut    -> manifest.yaml | manifest.json
 */
export function runGate(stage: Stage, dir: string, opts: GateOptions = {}): GateReport {
  const config = opts.config ?? DEFAULT_CONFIG;
  if (!existsSync(dir)) throw new Error(`Draft folder not found: ${dir}`);
  const need = (names: string[]) => {
    const p = findFile(dir, names);
    if (!p) throw new Error(`The ${stage} gate needs ${names.join(" or ")} in ${dir}. Run "unslop-channel init ${dir}" to create templates.`);
    return p;
  };
  let checks: GateCheck[];
  if (stage === "pitch") checks = gatePitch(readData<Pitch>(need(["pitch.yaml", "pitch.yml", "pitch.json"])), config);
  else if (stage === "script") {
    const scriptPath = findFile(dir, ["script.md"]) ?? readdirSync(dir).filter((f) => /script.*\.md$/i.test(f)).sort().map((f) => join(dir, f)).pop() ?? need(["script.md"]);
    const sourcesPath = findFile(dir, ["sources.csv", "sources.json"]);
    const input: ScriptInput = { markdown: readFileSync(scriptPath, "utf8"), sources: sourcesPath ? loadSources(sourcesPath) : null };
    if (opts.previousDir) input.previous = [...readTextDir(opts.previousDir)].map(([name, text]) => ({ ref: name, label: name, text }));
    checks = gateScript(input, config);
  } else if (stage === "cut") checks = gateCut(readData<CutManifest>(need(["manifest.yaml", "manifest.yml", "manifest.json"])), config);
  else throw new Error(`Unknown stage "${String(stage)}". Use pitch, script or cut.`);
  return withLang(buildGateReport(stage, basename(dir) || dir, checks, opts.verdicts, config.lang), config.lang, (lang) => runGate(stage, dir, { ...opts, config: { ...config, lang } }));
}
