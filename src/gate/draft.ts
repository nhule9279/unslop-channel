import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { parse as parseYaml } from "yaml";
import { bannedPhrases, type Config } from "../config.ts";
import type { Doc } from "../checks/scripts.ts";
import { docxToText } from "../ingest/docx.ts";
import { captionsToCues, captionsToText, readTextDir, type Cue } from "../ingest/files.ts";
import { GATE_JUDGMENTS, attachVerdicts } from "../judgments.ts";
import { domainOf, words } from "../text.ts";
import { verdictOf } from "../types.ts";
import type { Declarations, DraftReport, DraftStage, Fix, GateCheck, GateStatus, JudgmentVerdict, Stage } from "../types.ts";
import { VERSION } from "../version.ts";
import { annotate, segmentsFromCues, segmentsFromText, strengthsOf, type Annotation } from "./annotate.ts";
import { gateCut, type CutManifest } from "./cut.ts";
import { adSuitability, competitorCheck, sameTemplateCheck, titleChecks, type Competitor } from "./content.ts";
import { draftNotes } from "./notes.ts";
import { gatePitch, type Pitch } from "./pitch.ts";
import { figuresIn, gateScript, parseScript } from "./script.ts";
import { loadSources, type SourceRow } from "./sources.ts";

/** Script files a draft check reads. Google Docs works when downloaded as .docx. */
export const SCRIPT_EXT = [".md", ".markdown", ".txt", ".docx", ".srt", ".vtt"];

export interface ScriptFile {
  name: string;
  /** Text in the Markdown subset parseScript reads: "# " title, "## " sections, or plain text. */
  text: string;
  /** Captions carry no title line and no headings. */
  captions: boolean;
  /** Caption times, when the captions had them. */
  cues?: Cue[];
}

export function readScriptFile(path: string): ScriptFile {
  const ext = extname(path).toLowerCase();
  if (!SCRIPT_EXT.includes(ext)) throw new Error(`Cannot read ${basename(path)} as a script. Use ${SCRIPT_EXT.join(", ")}.`);
  if (ext === ".docx") return { name: basename(path), text: docxToText(readFileSync(path)), captions: false };
  const raw = readFileSync(path, "utf8").replace(/^﻿/, "");
  if (ext === ".srt" || ext === ".vtt") {
    const cues = captionsToCues(raw);
    return { name: basename(path), text: captionsToText(raw), captions: true, ...(cues.length ? { cues } : {}) };
  }
  return { name: basename(path), text: raw.replace(/\r\n?/g, "\n"), captions: false };
}

const SOURCE_HEADING = /^#{1,3}\s*(sources|references|bibliography|further reading|nguồn|nguồn tham khảo|tài liệu tham khảo)\s*:?\s*$/i;
const URL_RE = /https?:\/\/[^\s)<>\]"']+/g;

/** Links in the script become source rows: the claim is the line that holds the link. Status and quote stay unknown. */
export function sourcesFromLinks(text: string): SourceRow[] {
  const rows: SourceRow[] = [];
  const seen = new Set<string>();
  for (const line of text.split("\n")) {
    for (const m of line.matchAll(URL_RE)) {
      const url = m[0].replace(/[.,;:]+$/, "");
      if (seen.has(url)) continue;
      seen.add(url);
      const claim = line.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(URL_RE, "").replace(/^[\s\-*#>\d.]+/, "").replace(/[\s:(-]+$/, "").trim();
      rows.push({ claim, source: domainOf(url) ?? url, url, tier: "", status: "unverified", quote: "" });
    }
  }
  return rows;
}

/** The spoken text only: links and a trailing source list are not narration. */
function withoutLinks(text: string): string {
  const out: string[] = [];
  let skipping = false;
  for (const line of text.split("\n")) {
    if (/^#{1,3}\s/.test(line)) skipping = SOURCE_HEADING.test(line.trim());
    if (skipping) continue;
    out.push(line.replace(/\[([^\]]*)\]\(https?:[^)]*\)/g, "$1").replace(URL_RE, "").replace(/\(\s*\)/g, ""));
  }
  return out.join("\n");
}

export type TitleFrom = NonNullable<DraftReport["inputs"]["title"]>["from"];

/** The title: a flag, the pitch, the script's first heading or short first line, else the file or folder name. */
export function inferTitle(script: ScriptFile | undefined, fallbackName: string, flag?: string, pitchTitle?: string): { value: string; from: TitleFrom; firstLineUsed: boolean } {
  if (flag?.trim()) return { value: flag.trim(), from: "flag", firstLineUsed: false };
  if (pitchTitle?.trim()) return { value: pitchTitle.trim(), from: "pitch", firstLineUsed: false };
  if (script && !script.captions) {
    const heading = script.text.match(/^# (.+)$/m)?.[1]?.trim();
    if (heading) return { value: heading, from: "script", firstLineUsed: false };
    const first = script.text.split("\n").find((l) => l.trim())?.trim() ?? "";
    if (first && !/^#/.test(first) && words(first).length <= 15 && !/[.!;,]$/.test(first)) return { value: first, from: "script", firstLineUsed: true };
  }
  return { value: fallbackName.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim(), from: "file name", firstLineUsed: false };
}

export interface DraftInput {
  /** File or folder name, or the link, shown as the draft's name. */
  name: string;
  /** Why this ran as a draft check, for the first line. */
  reason: string;
  script?: ScriptFile;
  title?: string;
  idea?: string;
  vs?: string[];
  pitch?: Pitch;
  /** The source table, when there is one. */
  sources?: SourceRow[];
  manifest?: CutManifest;
  declared?: Declarations;
  previous?: Doc[];
  link?: string;
  /** A title the caller already knows, such as the video page's, used when no --title is given. */
  knownTitle?: { value: string; from: TitleFrom };
  /** The video page's description, for ad suitability. */
  description?: string;
  /** The channel the draft was compared with, for the report. */
  channelName?: string;
  /** Lengths of the channel's recent videos in seconds, reported next to the draft's length. */
  channelSeconds?: number[];
  /** Why there is no script, when the caller knows (a linked video without readable captions). */
  noScriptReason?: string;
  /** Checks from comparing a linked video with its channel; the id prefix names the stage. */
  extraChecks?: GateCheck[];
  /** Competing videos on the same topic, with their transcripts when readable (#90 item 2). */
  competitors?: Competitor[];
  /** What the competitor search and reads could not do, for the limits. */
  competitorLimits?: string[];
}

const VALUES: { [K in keyof Declarations]-?: readonly string[] } = {
  voice: ["human", "ai", "cloned"],
  presenter: ["none", "self", "ai-avatar", "real-person"],
  footage: ["none", "stock", "third-party"],
  aiLabel: ["on", "off"],
};

/** Checks declarations from a flag, draft.yaml or the config. Unknown values are an error, not a guess. */
export function validateDeclarations(d: Record<string, unknown> | undefined, where: string): Declarations {
  const out: Declarations = {};
  for (const [k, v] of Object.entries(d ?? {})) {
    if (v === undefined || v === null || v === "") continue;
    const allowed = VALUES[k as keyof Declarations];
    if (!allowed) continue;
    const value = typeof v === "boolean" && k === "aiLabel" ? (v ? "on" : "off") : String(v);
    if (!allowed.includes(value)) throw new Error(`${where}: ${k} must be ${allowed.join(", ")}; got "${value}".`);
    (out as Record<string, string>)[k] = value;
  }
  return out;
}

/** A manifest with the user's declarations laid over it, as the cut rules read it. */
function declaredManifest(file: CutManifest | undefined, d: Declarations): CutManifest {
  const m: CutManifest = { ...(file ?? {}) };
  if (d.voice) m.voice = { ...(file?.voice ?? {}), kind: d.voice === "cloned" ? "cloned-real-person" : d.voice === "ai" ? (file?.voice?.kind === "directed-ai" || file?.voice?.kind === "stock-ai" ? file.voice.kind : "ai") : "human" };
  if (d.presenter) m.presenter = d.presenter === "none" ? { kind: "none" } : d.presenter === "self" ? { kind: "human" } : d.presenter === "real-person" ? { ...(file?.presenter ?? {}), kind: "ai-avatar", likenessOf: "real-person" } : { ...(file?.presenter ?? {}), kind: "ai-avatar" };
  if (d.aiLabel) m.aiDisclosureEnabled = d.aiLabel === "on";
  return m;
}

const STATUS_ORDER: Record<GateStatus, number> = { block: 0, warn: 1, info: 2, pass: 3, skipped: 4 };
const notChecked = (c: GateCheck, message: string): GateCheck => ({ ...c, status: "skipped", message, fix: undefined, evidence: [] });

/** Run the pitch stage on what was given. Returns null when nothing about the idea was given. */
function pitchChecks(input: DraftInput, title: string, config: Config): GateCheck[] | null {
  const p: Pitch = { ...(input.pitch ?? {}) };
  if (input.idea?.trim()) p.idea = input.idea.trim();
  if (input.vs?.length) p.competitors = [...(p.competitors ?? []), ...input.vs.map((url) => ({ url }))];
  if (!input.pitch && !p.idea && !p.competitors?.length) return null;
  p.workingTitle = p.workingTitle ?? title;
  return gatePitch(p, config).map((c) => {
    if (c.id === "pitch.idea" && !p.idea?.trim()) return notChecked(c, "No idea was given. Pass --idea with the video's question in one sentence to check it.");
    if (c.id === "pitch.competitors" && !(p.competitors ?? []).some((x) => /^https?:\/\//.test(x.url ?? ""))) return notChecked(c, "No competing videos were given. Pass --vs <link> for each of the 1-3 closest videos.");
    if (c.id === "pitch.advantage" && !p.advantage?.statement?.trim() && !p.advantage?.type) return notChecked(c, "No advantage over the competing videos was given (pitch.yaml or draft.yaml).");
    if (c.id === "pitch.swap-test" && !p.swapTest?.trim()) return notChecked(c, "The swap test was not answered (pitch.yaml or draft.yaml).");
    return c;
  });
}

function scriptChecks(input: DraftInput, narrationText: string, inferred: SourceRow[] | null, config: Config): GateCheck[] {
  const sources = input.sources ?? (inferred && inferred.length ? inferred : null);
  const checks = gateScript({ markdown: narrationText, sources, previous: input.previous }, config);
  const fromLinks = !input.sources && sources !== null;
  return checks.map((c) => {
      if (c.id === "script.narration" && c.status === "block") return notChecked(c, "The script has no text to check.");
      if (c.id === "script.sources" && sources === null) return notChecked(c, "No source table and no links in the script. Sources are not required; see the note.");
      if (!fromLinks) return c;
      if (c.id === "script.sources") return { ...c, status: "info" as const, message: `${sources!.length} link(s) found in the script; they are used as the source list.`, fix: undefined, evidence: [] };
      if (c.id === "script.sources.verified") return notChecked(c, "The sources come from links in the script, so whether each was read in full is not known.");
      if (c.id === "script.verbatim") return notChecked(c, "The sources come from links in the script, with no quotes to compare against.");
      if (c.id === "script.figures") return notChecked(c, "The sources come from links in the script, so figures are not matched against a source table.");
      // Links found in a script are not a source list someone chose to keep, so only "every link is an encyclopedia page" is worth saying.
      if (c.id === "script.sources.depth" && c.status === "warn") return { ...c, status: "pass" as const, message: `The links come from ${c.metrics?.domains ?? 1} site(s).`, fix: undefined };
      // Inferred input never stops a draft: only measured rules and hard rules on stated facts do.
      if (c.id.startsWith("script.sources") && c.status === "block") return { ...c, status: "warn" as const };
      return c;
    });
}

function cutChecks(input: DraftInput, d: Declarations, config: Config): GateCheck[] | null {
  const file = input.manifest;
  if (!file && !d.voice && !d.presenter && !d.footage && !d.aiLabel) return null;
  const m = declaredManifest(file, d);
  const segments = (file?.segments ?? []).some((s) => (s.seconds ?? 0) > 0);
  const voiceKnown = ["human", "directed-ai", "stock-ai", "cloned-real-person"].includes(m.voice?.kind ?? "");
  return gateCut(m, config)
    .map((c) => {
      if ((c.id === "cut.reuse" || c.id === "cut.rights") && !segments) return notChecked(c, "The footage and its length were not listed, so reuse and rights were not measured.");
      if (c.id === "cut.likeness" && m.realPersonLikeness === undefined) return notChecked(c, "Whether a real person's likeness appears was not stated.");
      if (c.id === "cut.disclosure" && m.realisticSyntheticContent === undefined) return notChecked(c, "Whether the video shows realistic synthetic content was not stated; see the note.");
      if (c.id === "cut.avatar" && !m.presenter?.likenessOf) return notChecked(c, "Whose face the AI avatar shows was not stated; see the note.");
      if (c.id === "cut.voice" && !voiceKnown) return notChecked(c, "Whether the voice is directed for this channel was not stated.");
      if (c.id === "cut.look" && m.look?.followsChannelStyle === undefined) return notChecked(c, "Whether the cut follows the channel's style guide was not stated.");
      return c;
    })
    .filter((c) => c.id !== "cut.approvals" || file);
}

function worst(checks: GateCheck[]): "pass" | "warn" | "block" | "skipped" {
  const ran = checks.filter((c) => c.status !== "skipped");
  if (!ran.length) return "skipped";
  return ran.some((c) => c.status === "block") ? "block" : ran.some((c) => c.status === "warn") ? "warn" : "pass";
}

const verdictText = (s: GateStatus) => (s === "skipped" ? ("Not checked" as const) : verdictOf(s));

/** One report for a draft: every stage that has enough input runs; the rest are Not checked. Pure. */
export function checkDraft(input: DraftInput, config: Config, verdicts: JudgmentVerdict[] = []): DraftReport {
  const declared: Declarations = { ...config.draft, ...(input.declared ?? {}) };
  const script = input.script;
  const t = !input.title?.trim() && input.knownTitle ? { ...input.knownTitle, firstLineUsed: false } : inferTitle(script, input.name, input.title, input.pitch?.workingTitle);
  const title = { value: t.value, from: t.from };

  let body = script?.text ?? "";
  if (t.firstLineUsed) body = body.replace(/^\s*[^\n]*\n?/, "");
  const inferred = script && !input.sources ? sourcesFromLinks(body) : null;
  const narration = withoutLinks(body);

  const stageChecks: Record<Stage, GateCheck[] | null> = {
    pitch: pitchChecks(input, title.value, config),
    script: script ? scriptChecks(input, narration, inferred, config) : null,
    cut: cutChecks(input, declared, config),
  };
  // The draft against the channel's recent videos, and its title against its script (#90).
  let promise: string | undefined;
  if (stageChecks.script && script) {
    const outline = input.previous?.length ? sameTemplateCheck(narration, input.previous, config) : null;
    if (outline) stageChecks.script.push(outline);
    const copy = competitorCheck(narration, input.competitors ?? [], config);
    if (copy) stageChecks.script.push(copy);
    const t2 = titleChecks(title.value, body);
    stageChecks.script.push(...t2.checks);
    promise = t2.promise;
    const lengthCheck = stageChecks.script.find((c) => c.id === "script.length");
    const secs = (input.channelSeconds ?? []).filter((x) => x > 0);
    if (lengthCheck && secs.length >= 3) {
      const mmss = (x: number) => `${Math.floor(x / 60)}:${String(Math.round(x % 60)).padStart(2, "0")}`;
      lengthCheck.message += ` The channel's last ${secs.length} videos run ${mmss(Math.min(...secs))} to ${mmss(Math.max(...secs))}.`;
    }
  }
  if (input.previous !== undefined && !input.previous.length && script && !input.link)
    stageChecks.script?.push({ id: "script.outline", title: "Not the channel's outline with the subject swapped", kind: "measured", status: "skipped", message: "No earlier scripts or channel transcripts were found to compare with.", evidence: [] });
  if (input.previous === undefined && script && !input.link)
    stageChecks.script?.push({ id: "script.outline", title: "Not the channel's outline with the subject swapped", kind: "measured", status: "skipped", message: "No channel to compare with. Pass --channel @handle, set channel.handle in unslop.config.yaml, or pass --previous with earlier scripts.", evidence: [] });
  // Comparisons of a linked video with its channel join the stage they belong to.
  for (const c of input.extraChecks ?? []) {
    const stage = c.id.split(".")[0] as Stage;
    stageChecks[stage] = [...(stageChecks[stage] ?? []), c];
  }
  const reasons: Record<Stage, string> = {
    pitch: "no idea or competing videos given (--idea, --vs or pitch.yaml)",
    script: input.noScriptReason ?? (input.link ? "the video has no captions that could be read" : "no script file found (.md, .txt, .docx, .srt or .vtt)"),
    cut: "no video yet; nothing about the voice, presenter or footage was stated",
  };
  const stages: DraftStage[] = (["pitch", "script", "cut"] as Stage[]).map((stage) => {
    const c = stageChecks[stage];
    if (!c) return { stage, verdict: "Not checked", reason: reasons[stage] };
    const w = worst(c);
    return w === "skipped" ? { stage, verdict: "Not checked", reason: "every check at this stage needs input that was not given" } : { stage, verdict: verdictText(w) };
  });
  const checks = (["pitch", "script", "cut"] as Stage[]).flatMap((s) => stageChecks[s] ?? []).map((c) => ({ ...c, verdict: verdictText(c.status) }));

  const judgments = attachVerdicts([...GATE_JUDGMENTS.pitch!, ...GATE_JUDGMENTS.script!, ...GATE_JUDGMENTS.cut!].map((j) => (j.id === "script-packaging-delivers" && promise ? { ...j, trigger: promise } : j)), verdicts);
  // Answers to the reviewer questions are shown beside the result and never change it: only code-checked rules set it.
  const result: DraftReport["result"] = worst(checks);
  const annotation = script ? annotateScript(script, narration, input.sources ?? inferred, input.previous, config) : undefined;

  const m = input.manifest;
  const notes = draftNotes({
    voice: !!declared.voice || !!m?.voice?.kind,
    // A manifest without a presenter says there is no AI avatar, as the cut rules read it.
    presenter: !!declared.presenter || !!m,
    footage: !!declared.footage || !!m?.segments?.length,
    disclosure: !!declared.aiLabel || m?.realisticSyntheticContent !== undefined,
    noSources: !!script && !input.sources && !(inferred && inferred.length),
    figures: figuresIn(narration).length,
  });
  if (input.link) notes.push({ id: "note.thumbnail", text: "The thumbnail's text and meaning are not measured: code does not read pictures. A reviewer should check that it promises only what the video shows." });
  const ads = script || input.link ? adSuitability({ title: title.value, description: input.description, script: script ? narration : undefined, factual: config.channel.genre === "factual" || !!input.sources || !!inferred?.length }) : undefined;

  const fixes: Omit<Fix, "rank">[] = checks
    .filter((c) => c.fix && (c.status === "block" || c.status === "warn"))
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status])
    .map((c) => {
      const where = annotation ? whereIs(c.id, annotation) : undefined;
      return { signalId: c.id, title: c.title, kind: c.kind, level: c.status === "block" ? ("fail" as const) : ("review" as const), fix: c.fix!, evidence: c.evidence.slice(0, 3), ...(where ? { where } : {}) };
    });

  const limits = ['"No flags" means none of the rules checked here fired. It is not a guarantee about monetization; only YouTube decides that.', "Notes are what the tool could not determine. They never change the result."];
  const pending = judgments.filter((j) => !j.verdict).length;
  if (pending) limits.push(`${pending} judgment item(s) need a second pair of eyes: someone who did not make this draft.`);
  if (input.channelName) limits.push(`The draft was compared with the published videos of ${input.channelName}.`);
  limits.push(...(input.competitorLimits ?? []));
  if (input.link) limits.push("The linked video was read from its public page on this machine. Only a hash of its thumbnail is kept, never the picture.");

  return {
    tool: "unslop-channel",
    version: VERSION,
    type: "video-draft",
    draft: input.name,
    detected: { check: "draft", reason: input.reason },
    inputs: { script: script?.name ?? null, video: null, link: input.link ?? null, title, sources: input.sources ? "table" : inferred?.length ? "links in the script" : "none", declared },
    result,
    verdict: verdictText(result),
    stages,
    checks,
    notes,
    ...(ads ? { ads } : {}),
    judgments,
    topFixes: fixes.slice(0, 3).map((f, i) => ({ rank: i + 1, ...f })),
    limits,
    ...(annotation
      ? {
          segments: annotation.segments,
          marks: annotation.marks,
          measures: { compared: annotation.compared, sharedShare: annotation.sharedShare, ...(annotation.sharedWith ? { sharedWith: annotation.sharedWith } : {}), figures: annotation.figures, stockPhrases: annotation.stockPhrases, newOpening: annotation.newOpening },
          strengths: strengthsOf(annotation, checks),
        }
      : {}),
  };
}

/** The script in segments with times, and where the findings sit. Captions keep their times; a written script gets estimated ones. */
function annotateScript(script: ScriptFile, narration: string, sources: SourceRow[] | null, previous: Doc[] | undefined, config: Config): Annotation {
  const segments = script.cues?.length
    ? segmentsFromCues(script.cues)
    : segmentsFromText(script.captions ? script.text : parseScript(narration, config.script.narrationLabel).map((s) => s.narration).filter(Boolean).join("\n\n"));
  return annotate(segments, { previous, sources, stockPhrases: bannedPhrases(config), cfg: config.thresholds.scriptRepetition });
}

const MARK_FOR: Record<string, Annotation["marks"][number]["kind"]> = { "script.repetition": "shared", "script.stock-phrases": "stock", "script.figures": "figure" };

/** The first place in the script a fix applies to, for the fixes that point at a passage. */
function whereIs(checkId: string, a: Annotation): Fix["where"] {
  const kind = MARK_FOR[checkId];
  const m = kind && a.marks.find((x) => x.kind === kind);
  if (!m) return undefined;
  const seg = a.segments[m.seg]!;
  return { seg: m.seg, at: seg.start, estimated: seg.estimated, ...(m.ref ? { match: { ref: m.ref, label: m.label ?? m.ref, ...(m.at !== undefined ? { at: m.at, estimated: !!m.atEstimated } : {}) } } : {}) };
}

function findFile(dir: string, names: string[]): string | undefined {
  for (const n of names) if (existsSync(join(dir, n))) return join(dir, n);
  return undefined;
}

function readData<T>(path: string): T {
  const raw = readFileSync(path, "utf8");
  return (path.endsWith(".json") ? JSON.parse(raw) : parseYaml(raw)) as T;
}

/** The script in a folder: script.* first, else the only script-like file, else the newest-named one. */
function findScript(dir: string): string | undefined {
  const files = readdirSync(dir).filter((f) => SCRIPT_EXT.includes(extname(f).toLowerCase()) && !/^(readme|notes?)\./i.test(f) && !f.startsWith("."));
  const named = files.filter((f) => /^script\b/i.test(f)).sort();
  if (named.length) return join(dir, named[0]!);
  const any = files.filter((f) => /script/i.test(f)).sort();
  if (any.length) return join(dir, any[any.length - 1]!);
  return files.length ? join(dir, files.sort()[0]!) : undefined;
}

export interface DraftFileOptions {
  title?: string;
  idea?: string;
  vs?: string[];
  declared?: Declarations;
  previousDir?: string;
  reason?: string;
}

/**
 * Everything a draft check reads from a local folder or file. Optional files (pitch.yaml,
 * sources.csv, manifest.yaml, draft.yaml) are used when present; none is required.
 */
export function loadDraftFiles(target: string, opts: DraftFileOptions = {}): DraftInput {
  if (!existsSync(target)) throw new Error(`Not found: ${target}`);
  const isDir = statSync(target).isDirectory();
  const dir = isDir ? target : join(target, "..");
  const scriptPath = isDir ? findScript(target) : target;
  const pitchPath = isDir ? findFile(dir, ["pitch.yaml", "pitch.yml", "pitch.json"]) : undefined;
  const sourcesPath = isDir ? findFile(dir, ["sources.csv", "sources.json"]) : undefined;
  const manifestPath = isDir ? findFile(dir, ["manifest.yaml", "manifest.yml", "manifest.json"]) : undefined;
  const draftPath = isDir ? findFile(dir, ["draft.yaml", "draft.yml", "draft.json"]) : undefined;
  const draftFile = draftPath ? (readData<Record<string, unknown>>(draftPath) ?? {}) : {};
  const fileDecl = validateDeclarations(draftFile, basename(draftPath ?? "draft.yaml"));
  const name = basename(target.replace(/[\\/]+$/, "")) || target;
  const pitch = pitchPath ? readData<Pitch>(pitchPath) : undefined;
  const fromDraft: Pitch = {
    ...(typeof draftFile.advantage === "object" && draftFile.advantage ? { advantage: draftFile.advantage as Pitch["advantage"] } : {}),
    ...(typeof draftFile.swapTest === "string" ? { swapTest: draftFile.swapTest } : {}),
  };
  const vsFromFile = Array.isArray(draftFile.vs) ? draftFile.vs.map(String) : typeof draftFile.vs === "string" ? [draftFile.vs] : [];
  return {
    name,
    reason: opts.reason ?? `${target} is ${isDir ? "a folder" : "a file"}`,
    script: scriptPath ? readScriptFile(scriptPath) : undefined,
    title: opts.title ?? (typeof draftFile.title === "string" ? draftFile.title : undefined),
    idea: opts.idea ?? (typeof draftFile.idea === "string" ? draftFile.idea : undefined),
    vs: [...vsFromFile, ...(opts.vs ?? [])],
    pitch: pitch || Object.keys(fromDraft).length ? { ...fromDraft, ...(pitch ?? {}) } : undefined,
    sources: sourcesPath ? loadSources(sourcesPath) : undefined,
    manifest: manifestPath ? readData<CutManifest>(manifestPath) : undefined,
    declared: { ...fileDecl, ...(opts.declared ?? {}) },
    previous: opts.previousDir ? [...readTextDir(opts.previousDir)].map(([n, text]) => ({ ref: n, label: n, text })) : undefined,
  };
}
