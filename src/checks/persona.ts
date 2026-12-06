import type { Config } from "../config.ts";
import type { Evidence, SignalResult, Video } from "../types.ts";
import { round } from "../text.ts";

export const SENSITIVE_PERSONA_ID = "sensitive-persona";

export const SENSITIVE_TOPICS: Record<string, RegExp> = {
  health: /\b(diagnos\w+|symptoms?|treatment|cure[sd]?|medication|dosage|cancer|diabetes|depression|anxiety disorder|adhd|weight loss|supplements?|blood pressure|therapy)\b/i,
  legal: /\b(lawsuit|legal advice|sue|custody|immigration law|visa application|contract law|your rights|attorney|court case)\b/i,
  finance: /\b(invest(ing|ment|ments)?|stocks?|crypto\w*|bitcoin|retirement|401k|mortgage|credit score|passive income|trading|forex|tax(es)? advice)\b/i,
  politics: /\b(election|vote|voting|candidate|ballot|president|parliament|congress|senator|political party)\b/i,
};

/** First-person or titled claims of professional authority. */
export const EXPERT_CLAIM =
  /\b(as (a|an|your) (doctor|physician|nurse|surgeon|therapist|psychologist|psychiatrist|dietitian|nutritionist|lawyer|attorney|financial advis[oe]r|accountant|cpa|pharmacist)|i(?:'| a)m (a|an) (doctor|physician|nurse|surgeon|therapist|psychologist|psychiatrist|dietitian|nutritionist|lawyer|attorney|financial advis[oe]r|accountant|cpa|pharmacist)|in my (practice|clinic|law firm)|my (patients|clients)|(?:^|\s)dr\.? [A-Z][a-z]+ (explains|reveals|answers|reacts))\b/im;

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
export function checkPersona(videos: Video[], config: Config): SignalResult {
  const base = {
    id: SENSITIVE_PERSONA_ID,
    title: "Expert persona on sensitive topics",
    policyArea: "Inauthentic content: AI personas on sensitive topics",
    kind: "hard-rule" as const,
  };
  if (config.channel.hostIsCredentialedHuman) {
    return { ...base, level: "info", score: null, summary: "Skipped: the channel config says a real, credentialed person hosts this channel.", evidence: [], metrics: {} };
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
      if (evidence.length < 5) evidence.push({ ref: v.id, label: v.title, detail: `${topics.join(", ")} topic with the wording "${claim[0].trim()}"` });
    }
  }
  const share = videos.length ? hits / videos.length : 0;
  const level = hits === 0 ? "pass" : share >= config.thresholds.sensitivePersona.failShare ? "fail" : "review";
  return {
    ...base,
    level,
    score: level === "pass" ? 100 : level === "review" ? 50 : 20,
    summary:
      hits === 0
        ? "No video pairs a sensitive topic with a claim of professional authority."
        : `${hits} video(s) pair a health, legal, financial or political topic with a claim of professional authority.`,
    fix: hits === 0 ? undefined : "Remove the expert framing unless a real, named and credentialed person presents the video. Cite the professionals and sources instead of speaking as one.",
    evidence,
    metrics: { videosOnSensitiveTopics: sensitive, videosWithExpertClaim: hits, share: round(share) },
  };
}
