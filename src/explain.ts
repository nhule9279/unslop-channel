import type { Config } from "./config.ts";
import { DEFAULT_BANNED_PHRASES } from "./config.ts";

export interface Explanation {
  id: string;
  title: string;
  kind: string;
  policyArea: string;
  how: string;
  thresholds: Record<string, unknown>;
  knownFalsePositives: string;
}

/** How every signal is computed, with the thresholds currently in force. */
export function explanations(config: Config): Explanation[] {
  const t = config.thresholds;
  return [
    {
      id: "title-templating",
      title: "Title templating",
      kind: "measured",
      policyArea: "Inauthentic content: generic or repetitive",
      how: "Titles are lowercased and numbers become '#'. Two titles are a template pair when their longest common word sequence covers at least pairSimilarity of the longer title AND contains at least minSharedContentTokens content words (not function words). Pairs are grouped; the score comes from the share of recent titles in the largest group of 3 or more. On its own this signal never drops below REVIEW: it only becomes a FAIL when script repetition confirms it, and it is cleared when scripts are shown to differ.",
      thresholds: t.titleTemplate,
      knownFalsePositives: "A question series such as 'Why do we ...?' is not a template here, because the shared frame is only function words. A branded series prefix ('Deep Dive: ...') can still be flagged; supply transcripts to clear it.",
    },
    {
      id: "script-repetition",
      title: "Script repetition",
      kind: "measured",
      policyArea: "Inauthentic content: generic or repetitive",
      how: "Each transcript is tokenized; numbers become '#' and proper nouns become '@'. Shingles (word sequences of shingleSize) that sit in the first or last introOutroWords of at least half the scripts are dropped, because a shared intro and outro is allowed. Similarity is the Jaccard overlap of the remaining shingles. The score comes from the average, over all scripts, of each script's similarity to its closest sibling.",
      thresholds: t.scriptRepetition,
      knownFalsePositives: "Very short transcripts (under 50 words) are ignored. Recurring segments in the middle of videos (a sponsor read) raise similarity slightly.",
    },
    {
      id: "mass-production",
      title: "Mass-production patterns",
      kind: "measured",
      policyArea: "Inauthentic content: generic or repetitive",
      how: "Counts uploads published less than burstMinutes after the previous one, the most uploads in a single day, and descriptions with fewer than minUniqueChars characters that are not boilerplate shared with most other videos. Bursts drive the score; many uploads per day or boilerplate descriptions cap it at REVIEW. Uniform video length is reported but not scored.",
      thresholds: { ...t.massProduction, ...t.boilerplateDescriptions },
      knownFalsePositives: "A channel that uploads a back catalogue in one sitting will show bursts once.",
    },
    {
      id: "sensitive-persona",
      title: "Expert persona on sensitive topics",
      kind: "hard rule",
      policyArea: "Inauthentic content: AI personas on sensitive topics",
      how: "Flags a video when its title, description or transcript both touches a health, legal, financial or political topic and uses wording that claims professional authority ('as a doctor', 'my patients'). One hit is REVIEW; a share of failShare or more is FAIL. Set channel.hostIsCredentialedHuman to turn this off for a real expert.",
      thresholds: t.sensitivePersona,
      knownFalsePositives: "Quoting a professional ('as a doctor told us') can match. The persona-authenticity judgment item settles it.",
    },
    {
      id: "human-signals",
      title: "Signs of real human work",
      kind: "measured (bonus, never scored down)",
      policyArea: "Bonus across all areas",
      how: "Share of descriptions with a Sources/References section or a link to a site that is not a social or shop platform; descriptions carrying a correction; whether the About page has text.",
      thresholds: {},
      knownFalsePositives: "Affiliate links on unusual domains count as sources.",
    },
    {
      id: "gate.pitch",
      title: "Video gate, pitch stage",
      kind: "measured + judgment",
      policyArea: "Educational or creative value",
      how: "Reads pitch.yaml. Blocks when there is no idea statement, when the title or idea is framed as a list or recap, when no competitor link is listed, or when no advantage (new-angle, stronger-content, better-craft, newer-information) is named. Warns when the idea is longer than one sentence, the advantage is vague, or the swap test is unanswered.",
      thresholds: {},
      knownFalsePositives: "A list format can be original. If it is, reword the pitch around its argument.",
    },
    {
      id: "gate.script",
      title: "Video gate, script stage",
      kind: "measured + hard rule + judgment",
      policyArea: "Educational or creative value; reused content",
      how: "Reads script.md and the source table. Blocks when there are fewer than script.minSources sourced facts, when fewer than half have links, when every source is an encyclopedia page, when a blockShare of the narration is copied word for word (runs of runWords words) from source quotes, when the narration poses as a professional, or when the script repeats an earlier one. Warns on figures missing from the source table, sources not read in full, stock phrases and pacing limits.",
      thresholds: { verbatim: t.verbatim, scriptRepetition: t.scriptRepetition, script: config.script, defaultStockPhrases: DEFAULT_BANNED_PHRASES },
      knownFalsePositives: "Figures written as words are not matched. Dates below 10 are ignored.",
    },
    {
      id: "gate.cut",
      title: "Video gate, cut stage",
      kind: "measured + hard rule + judgment",
      policyArea: "Reused content; synthetic content disclosure",
      how: "Reads manifest.yaml. Blocks when stock plus third-party footage reaches blockShare of the running time, when third-party material has no license, when a real person's likeness is generated, or when realistic synthetic content is not disclosed. Warns on a stock AI voice, an off-style look, and missing manifest fields.",
      thresholds: t.reuse,
      knownFalsePositives: "The manifest is self-reported. The cut-stage judgment items ask a reviewer to check the frames.",
    },
  ];
}
