import type { Config } from "../config.ts";
import type { Evidence, CheckResult, Video } from "../types.ts";
import { round } from "../text.ts";

import { tr, type MsgKey } from "../i18n.ts";

export const SENSITIVE_PERSONA_ID = "sensitive-persona";

export const SENSITIVE_TOPICS: Record<string, RegExp> = {
  health: /\b(diagnos\w+|symptoms?|treatment|cure[sd]?|medication|dosage|cancer|diabetes|depression|anxiety disorder|adhd|weight loss|supplements?|blood pressure|therapy)\b/i,
  legal: /\b(lawsuit|legal advice|sue|custody|immigration law|visa application|contract law|your rights|attorney|court case)\b/i,
  finance: /\b(invest(ing|ment|ments)?|stocks?|crypto\w*|bitcoin|retirement|401k|mortgage|credit score|passive income|trading|forex|tax(es)? advice)\b/i,
  politics: /\b(election|vote|voting|candidate|ballot|president|parliament|congress|senator|political party)\b/i,
};

/**
 * First-person or titled claims of professional authority.
 * "As a doctor" counts only where it opens a sentence or a clause ("As a doctor, I...", "But as a doctor, I...").
 * Inside a sentence it usually tells someone's job in a story ("trained as a nurse", "acting as a therapist",
 * "as your doctor directed"), which made most of this rule's flags on monetized channels in calibration (#72).
 */
export const EXPERT_CLAIM =
  /(?:(?<=^|[.!?;:,"“(—–-]\s*|\b(?:but|and|so|now|well|look|honestly|frankly|because)\s)\bas (a|an|your) (doctor|physician|nurse|surgeon|therapist|psychologist|psychiatrist|dietitian|nutritionist|lawyer|attorney|financial advis[oe]r|accountant|cpa|pharmacist)\b|\bi(?:'| a)m (a|an) (doctor|physician|nurse|surgeon|therapist|psychologist|psychiatrist|dietitian|nutritionist|lawyer|attorney|financial advis[oe]r|accountant|cpa|pharmacist)|\bin my (practice|clinic|law firm)|\bmy (patients|clients)|\b(?:^|\s)dr\.? [A-Z][a-z]+ (explains|reveals|answers|reacts))\b/im;

export function sensitiveTopicsIn(text: string): string[] {
  return Object.entries(SENSITIVE_TOPICS)
    .filter(([, re]) => re.test(text))
    .map(([k]) => k);
}

/**
 * Hard rule: an AI presenter must not pose as a professional on health, legal,
 * financial or political topics. The engine can only see the wording; whether
 * the presenter is a real, credentialed person is a judgment item.
 */
export function checkPersona(videos: Video[], config: Config): CheckResult {
  const { t } = tr(config);
  const base = {
    id: SENSITIVE_PERSONA_ID,
    title: t("persona.title"),
    policyArea: t("policy.sensitivePersona"),
    kind: "hard-rule" as const,
  };
  if (config.channel.hostIsCredentialedHuman) {
    return { ...base, level: "info", strength: null, summary: t("persona.skippedHost"), evidence: [], metrics: {} };
  }
  const evidence: Evidence[] = [];
  let hits = 0;
  let sensitive = 0;
  for (const v of videos) {
    const text = `${v.title}\n${v.description ?? ""}\n${v.transcript ?? ""}`;
    const topics = sensitiveTopicsIn(text);
    if (topics.length) sensitive++;
    const claim = text.match(EXPERT_CLAIM);
    if (topics.length && claim) {
      hits++;
      if (evidence.length < 5) evidence.push({ ref: v.id, label: v.title, detail: t("persona.detail", { topics: topics.map((k) => t(`persona.topic.${k}` as MsgKey)).join(", "), wording: claim[0].trim() }) });
    }
  }
  const share = videos.length ? hits / videos.length : 0;
  const level = hits === 0 ? "pass" : share >= config.thresholds.sensitivePersona.failShare ? "fail" : "review";
  return {
    ...base,
    level,
    strength: level === "pass" ? 100 : level === "review" ? 50 : 20,
    summary:
      hits === 0
        ? t("persona.none")
        : t("persona.hits", { n: hits }),
    fix: hits === 0 ? undefined : t("persona.fix"),
    evidence,
    metrics: { videosOnSensitiveTopics: sensitive, videosWithExpertClaim: hits, share: round(share) },
  };
}
