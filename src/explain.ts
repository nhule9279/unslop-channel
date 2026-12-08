import type { Config } from "./config.ts";
import { CALIBRATION, DEFAULT_BANNED_PHRASES } from "./config.ts";
import { tr, translator, type Lang, type MsgKey } from "./i18n.ts";
import { en } from "./messages/en.ts";
import type { CalibrationLabel } from "./types.ts";

const CALIBRATION_KEY: Record<CalibrationLabel, MsgKey> = { backed: "calib.backed", early: "calib.early", "policy-rule": "calib.policyRule", "not-yet": "calib.notYet", "being-calibrated": "calib.beingCalibrated" };

export interface Explanation {
  id: string;
  title: string;
  kind: string;
  policyArea: string;
  how: string;
  thresholds: Record<string, unknown>;
  knownFalsePositives: string;
  /** What in YouTube's published material this signal rests on. */
  basis: string;
  /** How far the last calibration run backs this rule, in words. */
  calibration?: string;
}

/** How every signal is computed, with the thresholds currently in force. */
/** Finds an explanation by signal id. A single gate check such as "script.figures" resolves to its stage. */
export function findExplanations(config: Config, id?: string): Explanation[] {
  const all = explanations(config);
  if (!id) return all;
  const stage = id.match(/^(?:gate\.)?(pitch|script|cut)(?:\.|$)/)?.[1];
  const picked = all.filter((e) => e.id === id || (stage !== undefined && e.id === `gate.${stage}`));
  if (!picked.length) throw new Error(`Unknown signal "${id}". Known: ${all.map((e) => e.id).join(", ")}. A gate check such as "script.figures" is explained under its stage.`);
  return picked;
}

export function explanations(config: Config): Explanation[] {
  const { t } = tr(config);
  // The note's key is calibNote.<signal id>; a signal without one keeps the English note from the config.
  const note = (id: string) => (`calibNote.${id}` in en ? t(`calibNote.${id}` as MsgKey) : CALIBRATION[id]!.note);
  return baseExplanations(config).map((e) => (CALIBRATION[e.id] ? { ...e, calibration: `${t(CALIBRATION_KEY[CALIBRATION[e.id]!.label])}. ${note(e.id)}` } : e));
}

function baseExplanations(config: Config): Explanation[] {
  const t = config.thresholds;
  const L = tr(config).t;
  return [
    {
      id: "title-templating",
      title: L("explain.title-templating.title"),
      kind: L("explain.kind.measured"),
      policyArea: "Generic or Repetitive Content",
      how: L("explain.title-templating.how"),
      thresholds: t.titleTemplate,
      knownFalsePositives: L("explain.title-templating.fp"),
      basis: L("explain.title-templating.basis"),
    },
    {
      id: "thumbnail-similarity",
      title: L("explain.thumbnail-similarity.title"),
      kind: L("explain.kind.measured"),
      policyArea: "Generic or Repetitive Content",
      how: L("explain.thumbnail-similarity.how"),
      thresholds: t.thumbnailSimilarity,
      knownFalsePositives: L("explain.thumbnail-similarity.fp"),
      basis: L("explain.thumbnail-similarity.basis"),
    },
    {
      id: "visual-reuse",
      title: L("explain.visual-reuse.title"),
      kind: L("explain.kind.measured"),
      policyArea: "Reused Content; Generic or Repetitive Content",
      how: L("explain.visual-reuse.how"),
      thresholds: t.visualReuse,
      knownFalsePositives: L("explain.visual-reuse.fp"),
      basis: L("explain.visual-reuse.basis"),
    },
    {
      id: "still-frames",
      title: L("explain.still-frames.title"),
      kind: L("explain.kind.measured"),
      policyArea: "Generic or Repetitive Content",
      how: L("explain.still-frames.how"),
      thresholds: t.stillFrames,
      knownFalsePositives: L("explain.still-frames.fp"),
      basis: L("explain.still-frames.basis"),
    },
    {
      id: "viewer-complaints",
      title: L("explain.viewer-complaints.title"),
      kind: L("explain.kind.measured"),
      policyArea: "Several (what viewers say, not a policy test)",
      how: L("explain.viewer-complaints.how"),
      thresholds: t.viewerComplaints,
      knownFalsePositives: L("explain.viewer-complaints.fp"),
      basis: L("explain.viewer-complaints.basis"),
    },
    {
      id: "script-repetition",
      title: L("explain.script-repetition.title"),
      kind: L("explain.kind.measured"),
      policyArea: "Generic or Repetitive Content",
      how: L("explain.script-repetition.how"),
      thresholds: { ...t.scriptRepetition, transcriptSample: config.fetch.transcriptSample },
      knownFalsePositives: L("explain.script-repetition.fp"),
      basis: L("explain.script-repetition.basis"),
    },
    {
      id: "mass-production",
      title: L("explain.mass-production.title"),
      kind: L("explain.kind.measured"),
      policyArea: "Generic or Repetitive Content",
      how: L("explain.mass-production.how"),
      thresholds: { ...t.massProduction, ...t.boilerplateDescriptions },
      knownFalsePositives: L("explain.mass-production.fp"),
      basis: L("explain.mass-production.basis"),
    },
    {
      id: "sensitive-persona",
      title: L("explain.sensitive-persona.title"),
      kind: L("explain.kind.hardRule"),
      policyArea: "AI Personas Related to Sensitive Topics",
      how: L("explain.sensitive-persona.how"),
      thresholds: t.sensitivePersona,
      knownFalsePositives: L("explain.sensitive-persona.fp"),
      basis: L("explain.sensitive-persona.basis"),
    },
    {
      id: "human-signals",
      title: L("explain.human-signals.title"),
      kind: L("explain.kind.bonus"),
      policyArea: "Bonus across all areas",
      how: L("explain.human-signals.how"),
      thresholds: { factualNoteShare: t.sourceCiting.factualNoteShare },
      knownFalsePositives: L("explain.human-signals.fp"),
      basis: L("explain.human-signals.basis"),
    },
    {
      id: "gate.pitch",
      title: L("explain.gate.pitch.title"),
      kind: L("explain.kind.measuredJudgment"),
      policyArea: "Educational or creative value",
      how: L("explain.gate.pitch.how"),
      thresholds: {},
      knownFalsePositives: L("explain.gate.pitch.fp"),
      basis: L("explain.gate.pitch.basis"),
    },
    {
      id: "gate.script",
      title: L("explain.gate.script.title"),
      kind: L("explain.kind.measuredHardJudgment"),
      policyArea: "Educational or creative value; reused content",
      how: L("explain.gate.script.how"),
      thresholds: { verbatim: t.verbatim, scriptRepetition: t.scriptRepetition, outline: t.outline, competitorCopy: t.competitorCopy, script: config.script, defaultStockPhrases: DEFAULT_BANNED_PHRASES },
      knownFalsePositives: L("explain.gate.script.fp"),
      basis: L("explain.gate.script.basis"),
    },
    {
      id: "gate.cut",
      title: L("explain.gate.cut.title"),
      kind: L("explain.kind.measuredHardJudgment"),
      policyArea: "Reused content; synthetic content disclosure",
      how: L("explain.gate.cut.how"),
      thresholds: t.reuse,
      knownFalsePositives: L("explain.gate.cut.fp"),
      basis: L("explain.gate.cut.basis"),
    },
    {
      id: "ads",
      title: L("explain.ads.title"),
      kind: L("explain.kind.apart"),
      policyArea: "Advertiser-friendly content guidelines (not monetization policy)",
      how: L("explain.ads.how"),
      thresholds: {},
      knownFalsePositives: L("explain.ads.fp"),
      basis: L("explain.ads.basis"),
    },
  ];
}

/** One explanation as the terminal shows it, in the reader's language. Policy area names stay in English. */
export function explanationMarkdown(e: Explanation, lang: Lang = "en"): string {
  const { t } = translator(lang);
  return `## ${e.title} (${e.id})\n\n${t("explain.type")}: ${e.kind}\n${t("explain.policyArea")}: ${e.policyArea}\n\n${e.how}\n\n${t("explain.thresholds")}: ${JSON.stringify(e.thresholds)}\n\n${t("explain.fp")}: ${e.knownFalsePositives}\n\n${t("explain.basis")}: ${e.basis}\n`;
}
