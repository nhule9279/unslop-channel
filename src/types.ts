/** Shared types. Every check is a pure function: data in, result and evidence out. */

export type Kind = "measured" | "hard-rule" | "judgment";
export type Level = "pass" | "review" | "fail" | "info" | "skipped";

/**
 * The wording shown to people (#107). The overall result answers "is there anything to fix?":
 * "No flags", "Needs fixing" or "Not enough data". Each finding that fired says how serious it is:
 * "High risk" or "Low risk". "No flags" means none of the checked rules fired; it is never called
 * a pass, because it is not a guarantee of anything. "Low risk" still needs fixing: it says how much
 * evidence and calibration back the finding, never that it can be ignored.
 */
export type Verdict = "No flags" | "Needs fixing" | "Not enough data" | "High risk" | "Low risk" | "Info" | "Not measured" | "Not checked";

/** How serious a finding that fired is. Only calibrated rules checked by code are high risk. */
export type Severity = "high" | "low";

/** How many findings of each severity fired, for the headline ("Needs fixing · 1 high risk, 2 low risk"). */
export interface SeverityCounts {
  high: number;
  low: number;
}

/** The severity of one finding, or nothing when it did not fire. */
export function severityOf(x: Level | GateStatus): Severity | undefined {
  if (x === "fail" || x === "block") return "high";
  if (x === "review" || x === "warn") return "low";
  return undefined;
}

/** The wording of one finding: High risk, Low risk, or what happened when it did not fire. */
export function verdictOf(x: Level | GateStatus): Verdict {
  if (x === "pass") return "No flags";
  if (x === "review" || x === "warn") return "Low risk";
  if (x === "fail" || x === "block") return "High risk";
  return x === "info" ? "Info" : "Not measured";
}

/** The wording of an overall result: No flags, Needs fixing, or Not enough data when nothing could be judged. */
export function resultOf(x: Level | GateStatus): Verdict {
  if (x === "pass" || x === "info") return "No flags";
  if (x === "skipped") return "Not enough data";
  return "Needs fixing";
}

export interface Evidence {
  /** Video id, file name, or other pointer a person can open. */
  ref: string;
  label: string;
  detail?: string;
}

export interface SignalResult {
  id: string;
  title: string;
  policyArea: string;
  kind: Kind;
  level: Level;
  /** Display wording for level. Filled in when the report is assembled. */
  verdict?: Verdict;
  /** Set when the rule fired: high for fail, low for review. Filled in when the report is assembled. */
  severity?: Severity;
  summary: string;
  fix?: string;
  evidence: Evidence[];
  metrics: Record<string, number | string | boolean>;
  /** How far the last calibration run backs this rule. Set when the report is assembled. */
  calibration?: CalibrationLabel;
  /** Why the rule was not measured, set by the check that skipped (#148). Absent on measured rules. */
  skipReason?: SkipReason;
  /** Set when Shorts and long videos were checked apart: which format this finding is about (#46). */
  format?: "shorts" | "long";
}

/** Why a rule could not be measured. The creator views pick a plain sentence from it. */
export type SkipReason = "few-videos" | "no-transcripts" | "short-transcripts" | "no-frames" | "no-thumbnails" | "no-comments" | "comments-off";

/**
 * How far calibration on matched demonetized and monetized channels backs a rule.
 * "backed": flags demonetized channels clearly more often; "early": points the right way, too few flags to be sure;
 * "policy-rule": a hard rule from the policy text, not a statistical signal; "not-yet": did not separate, or not measured yet;
 * "being-calibrated": reported only, not part of any result.
 */
export type CalibrationLabel = "backed" | "early" | "policy-rule" | "not-yet" | "being-calibrated";

/**
 * What a check returns inside the engine. strength (0-100, higher means further from a flag) sets the level
 * and orders the fixes. It is never shown or serialised: on matched channels the number did not predict monetization.
 */
export interface CheckResult extends SignalResult {
  strength: number | null;
}

export interface Video {
  id: string;
  title: string;
  publishedAt?: string;
  description?: string;
  durationSeconds?: number;
  views?: number;
  /** Narration text, supplied by the channel owner or an adapter. */
  transcript?: string;
  /** The transcript as timed lines, when the captions carried times. */
  transcriptCues?: { t: number; text: string }[];
  /** Where the transcript came from: the user's file, this machine's cache, a public caption track, or the video page read in a browser. */
  transcriptSource?: "file" | "cache" | "captions" | "browser";
  /** Why there is no transcript, when one was looked for. */
  transcriptStatus?: "no-captions" | "could-not-fetch";
  /** Whether YouTube lists captions for the video: none, open to a plain request, or served only to a browser. */
  captions?: "none" | "open" | "locked";
  /** 64-bit perceptual hash of the thumbnail, as 16 hex characters. Filled in when a channel is fetched. */
  thumbnailHash?: string;
  /**
   * Small preview frames of the video, in time order, each reduced to a 64-bit perceptual hash.
   * A frame that is one flat colour (a fade, a black card) is kept as "" so that the timing stays right.
   */
  frames?: { intervalSeconds: number; hashes: string[] };
  /** The YouTube category the creator picked for the video, by name, for example "Education". */
  category?: string;
  /** Text of public viewer comments, most relevant first. No author names are kept. */
  comments?: string[];
  /** The video page says comments are turned off for this video. */
  commentsOff?: boolean;
}

export interface ChannelSnapshot {
  channel: { id: string; title: string; url?: string; about?: string };
  /** Where the data came from: "public-pages", "rss" (feed only), "youtube-data-api", or "file". */
  source: string;
  fetchedAt?: string;
  /** What the reader could not get, in plain words. Shown under the report's limits. */
  notes?: string[];
  /**
   * Reads YouTube refused or that failed in bulk (a block, a verification page, most transcripts lost),
   * in plain words. When set, the report is partial: a clean result is never given on it.
   */
  incomplete?: string[];
  videos: Video[];
}

/** A verdict the host agent (or a human reviewer) supplies for a judgment item. */
export interface JudgmentVerdict {
  id: string;
  verdict: "pass" | "review" | "fail";
  note: string;
  assessor?: string;
  evidence?: Evidence[];
}

export interface JudgmentItem {
  id: string;
  title: string;
  policyArea: string;
  question: string;
  /** Why the engine thinks this needs a look, if it found a trigger. */
  trigger?: string;
  verdict?: JudgmentVerdict;
}

export interface Fix {
  rank: number;
  signalId: string;
  title: string;
  kind: Kind;
  level: Level;
  /** Set for a rule checked by code that fired. A reviewer's judgment never carries a severity. */
  severity?: Severity;
  fix: string;
  evidence: Evidence[];
  /** In a draft check: where in the script the fix applies, and the earlier script it matches. */
  where?: { seg: number; at: number; estimated: boolean; match?: { ref: string; label: string; at?: number; estimated?: boolean } };
}

/** A stretch of the draft's script, with its time in the video. */
export interface Segment {
  /** Seconds from the start of the video. */
  start: number;
  end: number;
  text: string;
  /** True when the time is estimated from the word count, not read from captions. */
  estimated: boolean;
}

export type MarkKind = "shared" | "figure" | "stock" | "opening";

/** Where a finding sits in the script: a character range inside one segment. */
export interface Mark {
  seg: number;
  from: number;
  /** End exclusive. */
  to: number;
  kind: MarkKind;
  /** For a shared passage: the earlier script it is also in, and where. */
  ref?: string;
  label?: string;
  at?: number;
  atEstimated?: boolean;
  /** For a figure or a stock phrase: the text found. */
  text?: string;
}

export type StrengthId = "new-phrasing" | "new-opening" | "own-title" | "own-thumbnail";

export interface Strength {
  id: StrengthId;
  text: string;
}

/** What the draft's script measures, as the report shows it. Counts and shares, never a score. */
export interface ScriptMeasures {
  /** How many earlier scripts were compared. */
  compared: number;
  /** Share of the script's words in marked shared passages; null without earlier scripts. */
  sharedShare: number | null;
  sharedWith?: { ref: string; label: string };
  figures: { total: number; sourced: number };
  stockPhrases: number;
  /** True when the opening shares no phrasing with any earlier opening; null without earlier scripts. */
  newOpening: boolean | null;
}

/** The metrics a rerun compares, all counts or shares. */
export interface DraftMetrics {
  sharedShare?: number;
  titleSameTemplate?: number;
  thumbnailsAlike?: number;
  figuresSourced?: number;
  figuresTotal?: number;
  stockPhrases?: number;
}

export interface HistoryFix {
  id: string;
  title: string;
  at?: number;
  estimated?: boolean;
}

/** Since the first run of this draft's history. Present only from the second run on. */
export interface DraftHistory {
  run: number;
  firstRun: string;
  lastRun: string;
  before: DraftMetrics;
  after: DraftMetrics;
  /** Fixes from the last run that are gone now, still there, and new. */
  fixed: HistoryFix[];
  open: HistoryFix[];
  new: HistoryFix[];
  firstVerdict: Verdict;
}

export interface ChannelReport {
  tool: "unslop-channel";
  version: string;
  type: "channel-check";
  /** Same as overall.verdict. Top-level so that both report types can be read the same way. */
  verdict: Verdict;
  /** How many measured rules fired, by severity. */
  counts: SeverityCounts;
  channel: ChannelSnapshot["channel"];
  dataSource: string;
  videosAnalyzed: number;
  transcriptsAnalyzed: number;
  overall: {
    verdict: Verdict;
    level: Level;
    worstSignal: string | null;
    summary: string;
    /** Why the result is "Not enough data": too few videos, a partial read, or no transcripts to compare (#123). */
    notEnough?: "few-videos" | "partial" | "no-scripts";
  };
  /** Compact result for agents: read this first. */
  summary: ChannelSummary;
  signals: SignalResult[];
  topFixes: Fix[];
  /** True when part of the reads did not complete. A partial report never says "No flags". */
  partial?: boolean;
  /** What was missing, in plain words, when partial. */
  partialReasons?: string[];
  /** The channel's genre as far as sources are concerned, and why. */
  genre?: { genre: "factual" | "story" | "music" | "unknown"; by: "category" | "text" | "setting" | "none"; reason: string };
  /** Set when Shorts and long videos were checked apart (#46): uploads of each format and how many of them were sampled. */
  formats?: Record<"shorts" | "long", { uploads: number; sampled: number }>;
  limits: string[];
}

export interface ChannelSummary {
  verdict: Verdict;
  counts: SeverityCounts;
  /** Set when part of the reads did not complete: say so first, and never present the result as "No flags". */
  partial?: string[];
  rulesMeasured: number;
  rulesFlagged: number;
  flagged: { rule: string; title: string; result: Verdict; severity: Severity; calibration?: CalibrationLabel; evidence: (Evidence & { url?: string })[] }[];
  /** The fixes as checklist lines, in order. */
  fixes: string[];
  read: { videosListed: number; videosChecked: number; transcripts: number; comments: number; apiKey: boolean };
}

export type Stage = "pitch" | "script" | "cut";
export type GateStatus = "pass" | "warn" | "block" | "info" | "skipped";

export interface GateCheck {
  id: string;
  title: string;
  kind: Kind;
  status: GateStatus;
  verdict?: Verdict;
  /** Set when the check fired: high for block, low for warn. */
  severity?: Severity;
  message: string;
  fix?: string;
  evidence: Evidence[];
  metrics?: Record<string, number | string | boolean>;
}

export interface GateReport {
  tool: "unslop-channel";
  version: string;
  type: "video-gate";
  stage: Stage;
  draft: string;
  result: "pass" | "warn" | "block";
  verdict: Verdict;
  /** How many checks fired, by severity. */
  counts: SeverityCounts;
  checks: GateCheck[];
  judgments: JudgmentItem[];
  topFixes: Fix[];
  limits: string[];
  /** The script as the report shows it: segments with times, and where each finding sits. */
  segments?: Segment[];
  marks?: Mark[];
  measures?: ScriptMeasures;
  /** What is the creator's own in this draft, measured. Only true items are listed. */
  strengths?: Strength[];
  /** Before and after, on a rerun of the same draft on this machine. */
  history?: DraftHistory;
}

/** What the user said about the draft, when they chose to. Never asked for. */
export interface Declarations {
  voice?: "human" | "ai" | "cloned";
  presenter?: "none" | "self" | "ai-avatar" | "real-person";
  footage?: "none" | "stock" | "third-party";
  aiLabel?: "on" | "off";
}

export interface DraftNote {
  id: string;
  text: string;
}

export interface DraftStage {
  stage: Stage;
  verdict: Verdict;
  /** Why the stage did not run, or what would let it run. */
  reason?: string;
}

/** One report for a video draft checked with `check <folder|file|link>`. */
export interface DraftReport {
  tool: "unslop-channel";
  version: string;
  type: "video-draft";
  draft: string;
  /** Which check ran and why, as printed on the first line. */
  detected: { check: "draft"; reason: string };
  inputs: {
    script: string | null;
    video: null;
    link: string | null;
    title: { value: string; from: "flag" | "script" | "file name" | "pitch" | "video page" } | null;
    sources: "table" | "links in the script" | "none";
    declared: Declarations;
  };
  result: "pass" | "warn" | "block" | "skipped";
  verdict: Verdict;
  /** How many checks fired, by severity. */
  counts: SeverityCounts;
  stages: DraftStage[];
  checks: GateCheck[];
  notes: DraftNote[];
  /** Ads on this video (advertiser-friendly guidelines). Never part of the verdict or the fixes. */
  ads?: { level: "Likely full ads" | "May be limited" | "Likely limited" | "Not checked"; reason?: string; lines: { where: string; category: string; text: string }[]; note: string };
  judgments: JudgmentItem[];
  topFixes: Fix[];
  limits: string[];
  /** The script as the report shows it: segments with times, and where each finding sits. */
  segments?: Segment[];
  marks?: Mark[];
  measures?: ScriptMeasures;
  /** What is the creator's own in this draft, measured. Only true items are listed. */
  strengths?: Strength[];
  /** Before and after, on a rerun of the same draft on this machine. */
  history?: DraftHistory;
}

/** Counts fired findings by severity. */
export function countSeverity(items: { severity?: Severity }[]): SeverityCounts {
  return { high: items.filter((x) => x.severity === "high").length, low: items.filter((x) => x.severity === "low").length };
}
