import type { JudgmentItem, JudgmentVerdict } from "./types.ts";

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

export const GATE_JUDGMENTS: Record<string, Omit<JudgmentItem, "trigger" | "verdict">[]> = {
  pitch: [
    {
      id: "pitch-advantage-concrete",
      title: "Is the advantage concrete?",
      policyArea: "Educational or creative value",
      question: "Open the competitor links. Is the named advantage (new angle, stronger content, better craft, or newer information) real and specific, or just a claim that this one will be better?",
    },
    {
      id: "pitch-swap-test",
      title: "Swap test",
      policyArea: "Generic or Repetitive Content",
      question: "If this video were posted on another channel in the same niche, would anyone notice? If not, it fails.",
    },
    {
      id: "pitch-no-deception",
      title: "Not a fabricated event, and not someone else's work retold",
      policyArea: "Unsatisfying or Off-putting Content; Reused content",
      question: "Does the idea stage a fake real-world event as if it happened (a celebrity death, a disaster)? Does it rest mainly on someone else's story, film or clips without commentary or a storyline of your own?",
    },
  ],
  script: [
    {
      id: "script-facts-match-sources",
      title: "Do the facts match the sources?",
      policyArea: "Educational or creative value",
      question: "For every number, year, name and conclusion in the script: is it in the source table, and does the script claim more than the source does? Open the sources you can. Mark the rest \"could not open\" instead of assuming they are right.",
    },
    {
      id: "script-promise-payoff",
      title: "Does the video deliver what it promises?",
      policyArea: "Unsatisfying or Off-putting Content",
      question: "Is the main question stated in the opening, and does the ending answer that same question?",
    },
    {
      id: "script-rewritten",
      title: "Is the research rewritten?",
      policyArea: "Reused content",
      question: "Is the script built from the sources in the writer's own structure and words, rather than a source read back with light edits?",
    },
    {
      id: "script-packaging-delivers",
      title: "Does the video deliver what the title and thumbnail promise?",
      policyArea: "Spam policy (malicious clickbait)",
      question: "Is every person, event and promise in the planned title and thumbnail actually in the script?",
    },
  ],
  cut: [
    {
      id: "cut-picture-matches-narration",
      title: "Does the picture say what the narration says?",
      policyArea: "Educational or creative value",
      question: "Sample at least one frame per second. Do on-screen numbers, labels and charts appear in the source table, and does each image show what the narration is saying at that moment?",
    },
    {
      id: "cut-no-real-likeness",
      title: "No generated likeness of a real person",
      policyArea: "Disclosing use of GenAI content",
      question: "Look at the frames again: did a generated face or voice of a real person slip in?",
    },
    {
      id: "cut-own-voice-and-look",
      title: "Does it look and sound like this channel?",
      policyArea: "Generic or Repetitive Content",
      question: "Does the narration use the channel's own directed voice and the visuals its own style, or default stock choices any channel could have?",
    },
  ],
};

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
