import type { JudgmentItem, JudgmentVerdict } from "./types.ts";

/**
 * Judgment items are questions code cannot answer. The engine lists them, the
 * host agent (ideally a fresh reviewer that did not make the video) answers
 * them against docs/rubric.md, and the report labels them as judgment.
 */
export const CHANNEL_JUDGMENTS: Omit<JudgmentItem, "trigger" | "verdict">[] = [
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
    title: "Is it built on a repeated shock formula?",
    policyArea: "Inauthentic content: unsatisfying or off-putting",
    question: "Do titles, thumbnails and plots repeat the same distress scenario with no real story arc or payoff?",
  },
  {
    id: "persona-authenticity",
    title: "Is the presenter who they claim to be?",
    policyArea: "Inauthentic content: AI personas on sensitive topics",
    question: "If any video speaks with professional authority on health, legal, financial or political topics, is the presenter a real, named and credentialed person?",
  },
  {
    id: "ai-disclosure",
    title: "Is realistic synthetic content disclosed?",
    policyArea: "Altered or synthetic content disclosure",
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
      policyArea: "Inauthentic content: generic or repetitive",
      question: "If this video were posted on another channel in the same niche, would anyone notice? If not, it fails.",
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
      policyArea: "Inauthentic content: unsatisfying or off-putting",
      question: "Is the main question stated in the opening, and does the ending answer that same question?",
    },
    {
      id: "script-rewritten",
      title: "Is the research rewritten?",
      policyArea: "Reused content",
      question: "Is the script built from the sources in the writer's own structure and words, rather than a source read back with light edits?",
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
      policyArea: "Altered or synthetic content disclosure",
      question: "Look at the frames again: did a generated face or voice of a real person slip in?",
    },
    {
      id: "cut-own-voice-and-look",
      title: "Does it look and sound like this channel?",
      policyArea: "Inauthentic content: generic or repetitive",
      question: "Does the narration use the channel's own directed voice and the visuals its own style, or default stock choices any channel could have?",
    },
  ],
};

export function attachVerdicts(items: Omit<JudgmentItem, "verdict">[], verdicts: JudgmentVerdict[] = []): JudgmentItem[] {
  const known = new Set(items.map((i) => i.id));
  for (const v of verdicts) {
    if (!known.has(v.id)) throw new Error(`Unknown judgment id "${v.id}". Valid ids: ${[...known].join(", ")}`);
    if (!["pass", "review", "fail"].includes(v.verdict)) throw new Error(`Judgment "${v.id}" needs verdict pass, review or fail.`);
  }
  return items.map((i) => {
    const verdict = verdicts.find((v) => v.id === i.id);
    return verdict ? { ...i, verdict } : { ...i };
  });
}
