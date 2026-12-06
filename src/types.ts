/** Shared types. Every check is a pure function: data in, score and evidence out. */

export type Kind = "measured" | "hard-rule" | "judgment";
export type Level = "pass" | "review" | "fail" | "info" | "skipped";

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
  /** 0-100, higher means closer alignment with policy. null when not scored. */
  score: number | null;
  summary: string;
  fix?: string;
  evidence: Evidence[];
  metrics: Record<string, number | string | boolean>;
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
}

export interface ChannelSnapshot {
  channel: { id: string; title: string; url?: string; about?: string };
  /** Where the data came from: "rss", "youtube-data-api", or "file". */
  source: string;
  fetchedAt?: string;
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
  fix: string;
  evidence: Evidence[];
}

export interface ChannelReport {
  tool: "unslop-channel";
  version: string;
  type: "channel-check";
  channel: ChannelSnapshot["channel"];
  dataSource: string;
  videosAnalyzed: number;
  transcriptsAnalyzed: number;
  overall: { score: number | null; level: Level; worstSignal: string | null; summary: string };
  signals: SignalResult[];
  judgments: JudgmentItem[];
  topFixes: Fix[];
  limits: string[];
}

export type Stage = "pitch" | "script" | "cut";
export type GateStatus = "pass" | "warn" | "block" | "info" | "skipped";

export interface GateCheck {
  id: string;
  title: string;
  kind: Kind;
  status: GateStatus;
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
  checks: GateCheck[];
  judgments: JudgmentItem[];
  topFixes: Fix[];
  limits: string[];
}
