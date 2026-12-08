import type { JudgmentItem, JudgmentVerdict } from "./types.ts";
import { translator, type Lang } from "./i18n.ts";

/**
 * Judgment items are questions code cannot answer. The engine lists them, the
 * host agent (ideally a fresh reviewer that did not make the video) answers
 * them against docs/rubric.md, and the report labels them as judgment.
 */
/** Not part of the local channel check (#74): kept for the planned hosted version, where the service answers them. Not exported. */
export const CHANNEL_JUDGMENTS: Omit<JudgmentItem, "trigger" | "verdict">[] = [
  {
    id: "interchangeable-videos",
    title: "Reviewer's view: could you tell the videos apart?",
    policyArea: "Generic or Repetitive Content",
    question: "Put the newest videos, the most viewed videos and the ones with the most watch time side by side. With the titles hidden, does each have its own storyline, focus or concept, or do they feel interchangeable after watching several in a row?",
  },
  {
    id: "information-novelty",
    title: "Does each video add something?",
    policyArea: "Educational or creative value",
    question: "Pick the 3 newest videos. For each, name one fact, angle or argument that the top existing videos on the same topic do not have. Fail if a video only restates what is already everywhere.",
  },
  {
    id: "reused-content",
    title: "Is the material the channel's own?",
    policyArea: "Reused content",
    question: "Do the videos mostly read out or re-show someone else's material (articles, clips, compilations) without commentary, transformation or original narration?",
  },
  {
    id: "shock-formula",
    title: "Is it built on a repeated emotional formula?",
    policyArea: "Unsatisfying or Off-putting Content",
    question: "Do most recent videos hook on the same distress scenario (loss, humiliation, peril and rescue), copy an existing format or story so closely that they feel interchangeable with other channels, or use deceptive imagery of events that did not happen?",
  },
  {
    id: "title-promise",
    title: "Do the titles promise what the videos deliver?",
    policyArea: "Spam policy (misleading metadata); Unsatisfying or Off-putting Content",
    question: "Look for titles that promise something dramatic: a thing 'they want banned', 'made illegal', 'exposed', 'the truth they hide'. For each, does the video show evidence that the claim is true, or is the promise only there to get the click?",
  },
  {
    id: "persona-authenticity",
    title: "Is the presenter who they claim to be?",
    policyArea: "AI Personas Related to Sensitive Topics",
    question: "If any video speaks with professional authority on health, legal, financial or political topics, is the presenter a real, named and credentialed person?",
  },
  {
    id: "ai-disclosure",
    title: "Is realistic synthetic content disclosed?",
    policyArea: "Disclosing use of GenAI content",
    question: "Do any videos show realistic-looking generated people, places or events? If yes, is the altered-content disclosure turned on for them?",
  },
];

/** The gate judgment items in the given language. Policy area names stay in English: they are the names YouTube publishes. */
export function gateJudgments(lang: Lang = "en"): Record<string, Omit<JudgmentItem, "trigger" | "verdict">[]> {
  const { t } = translator(lang);
  return {
    pitch: [
      {
        id: "pitch-advantage-concrete",
        title: t("judgment.pitch-advantage-concrete.title"),
        policyArea: "Educational or creative value",
        question: t("judgment.pitch-advantage-concrete.question"),
      },
      {
        id: "pitch-swap-test",
        title: t("judgment.pitch-swap-test.title"),
        policyArea: "Generic or Repetitive Content",
        question: t("judgment.pitch-swap-test.question"),
      },
      {
        id: "pitch-no-deception",
        title: t("judgment.pitch-no-deception.title"),
        policyArea: "Unsatisfying or Off-putting Content; Reused content",
        question: t("judgment.pitch-no-deception.question"),
      },
    ],
    script: [
      {
        id: "script-facts-match-sources",
        title: t("judgment.script-facts-match-sources.title"),
        policyArea: "Educational or creative value",
        question: t("judgment.script-facts-match-sources.question"),
      },
      {
        id: "script-promise-payoff",
        title: t("judgment.script-promise-payoff.title"),
        policyArea: "Unsatisfying or Off-putting Content",
        question: t("judgment.script-promise-payoff.question"),
      },
      {
        id: "script-rewritten",
        title: t("judgment.script-rewritten.title"),
        policyArea: "Reused content",
        question: t("judgment.script-rewritten.question"),
      },
      {
        id: "script-packaging-delivers",
        title: t("judgment.script-packaging-delivers.title"),
        policyArea: "Spam policy (malicious clickbait)",
        question: t("judgment.script-packaging-delivers.question"),
      },
    ],
    cut: [
      {
        id: "cut-picture-matches-narration",
        title: t("judgment.cut-picture-matches-narration.title"),
        policyArea: "Educational or creative value",
        question: t("judgment.cut-picture-matches-narration.question"),
      },
      {
        id: "cut-no-real-likeness",
        title: t("judgment.cut-no-real-likeness.title"),
        policyArea: "Disclosing use of GenAI content",
        question: t("judgment.cut-no-real-likeness.question"),
      },
      {
        id: "cut-own-voice-and-look",
        title: t("judgment.cut-own-voice-and-look.title"),
        policyArea: "Generic or Repetitive Content",
        question: t("judgment.cut-own-voice-and-look.question"),
      },
    ],
  };
}

/** English gate judgment items, kept for callers of the library. */
export const GATE_JUDGMENTS = gateJudgments("en");

export function attachVerdicts(items: Omit<JudgmentItem, "verdict">[], verdicts: JudgmentVerdict[] = [], validRefs?: Set<string>): JudgmentItem[] {
  const known = new Set(items.map((i) => i.id));
  for (const v of verdicts) {
    // Evidence that points at a video the engine never saw is rejected, so a reviewer cannot cite something made up.
    for (const e of v.evidence ?? []) if (validRefs && !validRefs.has(e.ref)) throw new Error(`Judgment "${v.id}" cites "${e.ref}", which is not one of the videos in this check.`);
    if (!known.has(v.id)) throw new Error(`Unknown judgment id "${v.id}". Valid ids: ${[...known].join(", ")}`);
    if (!["pass", "review", "fail"].includes(v.verdict)) throw new Error(`Judgment "${v.id}" needs verdict pass, review or fail.`);
  }
  return items.map((i) => {
    const verdict = verdicts.find((v) => v.id === i.id);
    return verdict ? { ...i, verdict } : { ...i };
  });
}
