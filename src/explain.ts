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
  /** What in YouTube's published material this signal rests on. */
  basis: string;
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
  const t = config.thresholds;
  return [
    {
      id: "title-templating",
      title: "Title templating",
      kind: "measured",
      policyArea: "Generic or Repetitive Content",
      how: "Titles are lowercased and numbers become '#'. Two titles are a template pair when their longest common word sequence covers at least pairSimilarity of the longer title AND contains at least minSharedContentTokens content words (not function words). Pairs are grouped; the score comes from the share of recent titles in the largest group of 3 or more. On its own this signal never drops below REVIEW: it only becomes a FAIL when script repetition confirms it, and it is cleared when scripts are shown to differ. A second pass finds the phrase of three to six words (at least two content words, the channel's own name ignored) repeated in the most titles, wherever it sits: a suffix, a segment after '|', or the same hashtags. The larger of the two groups is reported. When no single template reaches three videos, small templates of two or more videos are added together: if two or more of them cover reviewShare of the titles, that is a flag (never more than a flag). Titles that differ only by a number, such as Part 1 and Part 2, are a multi-part video and are left out. Two videos with exactly the same title are flagged whatever their share. In the channel result this signal standing alone is a note: it sets the verdict and the number only when script repetition is also flagged, or when titles and thumbnails are flagged together.",
      thresholds: t.titleTemplate,
      knownFalsePositives: "A question series such as 'Why do we ...?' is not a template here, because the shared frame is only function words. A branded series prefix ('Deep Dive: ...') can still be flagged; supply transcripts to clear it.",
      basis: "Weak. The policy page says reviewers may look at titles, thumbnails and descriptions, and that content should not look template-made, but no official example names title patterns. Creators who lost monetization often guess titles were the cause; YouTube has not confirmed it. That is why this signal is only a flag.",
    },
    {
      id: "thumbnail-similarity",
      title: "Look-alike thumbnails",
      kind: "measured",
      policyArea: "Generic or Repetitive Content",
      how: "When a channel is fetched, each video's public thumbnail (320 x 180) is read and reduced to a 64-bit perceptual hash: the picture is shrunk to 32 x 32 greyscale and its 64 lowest frequencies are each written as one bit, above or below their median. Only the hash is kept, in the snapshot. Two thumbnails count as one layout when their hashes differ in at most maxDistance bits; unrelated pictures differ in about 32. The score comes from the share of thumbnails in the largest group that all sit within maxDistance of one thumbnail. Like title templating, this signal never drops below a flag by itself, and it is cleared when scripts are shown to differ. In the channel result this signal standing alone is a note: it sets the verdict and the number only when script repetition is also flagged, or when titles and thumbnails are flagged together.",
      thresholds: t.thumbnailSimilarity,
      knownFalsePositives: "A series that reuses one background with only the episode text changed is flagged; supply transcripts to clear it. The same font, colours or logo on different pictures is not flagged: the hash follows the overall picture, not the brand details. Videos with no custom thumbnail use a frame of the video, so a channel that films one fixed scene can match.",
      basis: "Weak. The policy page lists thumbnails among the metadata reviewers may look at, but no official example names thumbnail layouts, and the distance threshold is our own. That is why this signal is only a flag.",
    },
    {
      id: "script-repetition",
      title: "Script repetition",
      kind: "measured",
      policyArea: "Generic or Repetitive Content",
      how: "Each transcript is tokenized; numbers become '#' and proper nouns become '@'. Shingles (word sequences of shingleSize) that sit in the first or last introOutroWords (at most a quarter of the script each) of at least half the scripts are dropped, because a shared intro and outro is allowed. Similarity is the Jaccard overlap of the remaining shingles. The score comes from the average, over all scripts, of each script's similarity to its closest sibling.",
      thresholds: t.scriptRepetition,
      knownFalsePositives: "Very short transcripts (under 50 words) are ignored. Recurring segments in the middle of videos (a sponsor read) raise similarity slightly.",
      basis: "Strong. Official examples of what is not allowed: similar content with minimal variation across videos, and templated storylines. Official example of what is allowed: the same intro and outro when the bulk of the content differs.",
    },
    {
      id: "mass-production",
      title: "Mass-production patterns",
      kind: "measured",
      policyArea: "Generic or Repetitive Content",
      how: "Counts uploads published less than burstMinutes after the previous one, the most uploads in a single day, and descriptions with fewer than minUniqueChars characters that are not boilerplate shared with most other videos. Also counts videos that went up perDayBurst or more within any 24 hours (flagged at perDayShareReview of the videos). Daily bursts, many uploads in a day and boilerplate descriptions each cap the score at 60, and two or three of them together do not lower it further: they are weak signs of the same thing, so they count as one flag. Bursts drive the score; many uploads per day or boilerplate descriptions cap it at REVIEW. Uniform video length is reported but not scored.",
      thresholds: { ...t.massProduction, ...t.boilerplateDescriptions },
      knownFalsePositives: "A channel that uploads a back catalogue in one sitting will show bursts once. News and live-clip channels legitimately post several times a day; the daily rule only raises a flag, never a Stop.",
      basis: "Medium. The Spam policy gives the example of channels churning out high volumes of similar AI content with minimal changes. No official number exists for upload frequency.",
    },
    {
      id: "sensitive-persona",
      title: "Expert persona on sensitive topics",
      kind: "hard rule",
      policyArea: "AI Personas Related to Sensitive Topics",
      how: "Flags a video when its title, description or transcript both touches a health, legal, financial or political topic and uses wording that claims professional authority ('as a doctor', 'my patients'). One hit is REVIEW; a share of failShare or more is FAIL. Set channel.hostIsCredentialedHuman to turn this off for a real expert.",
      thresholds: t.sensitivePersona,
      knownFalsePositives: "Quoting a professional ('as a doctor told us') can match. The persona-authenticity judgment item settles it.",
      basis: "Strong. The policy names AI personas presenting as human experts on health, legal, financial or political topics, with examples (an AI doctor, AI hosts giving investment tips, AI personas giving legal advice).",
    },
    {
      id: "human-signals",
      title: "Signs of real human work",
      kind: "measured (bonus, never scored down)",
      policyArea: "Bonus across all areas",
      how: "Share of descriptions that link to an outside reference specific to that video, or list references in words under a Sources heading. Not counted: social, video, shop, funding, link-in-bio and shortened links; domains linked from the channel's About page; any line or link repeated under at least half of the videos ('watch next', 'get my book'). Also reports descriptions carrying a correction and whether the About page has text.",
      thresholds: {},
      knownFalsePositives: "A one-off affiliate link on an unlisted shop domain can still count. A channel that cites the same single reference under every video is not counted.",
      basis: "Medium. The policy says reviewers may read the About section and descriptions to understand how the creator made the content, and lists explaining what you added as allowed. Nothing says showing a face is required.",
    },
    {
      id: "gate.pitch",
      title: "Video gate, pitch stage",
      kind: "measured + judgment",
      policyArea: "Educational or creative value",
      how: "Reads pitch.yaml. Blocks when there is no idea statement, when no competitor link is listed, or when no advantage (new-angle, stronger-content, better-craft, newer-information) is named. Warns when the title or idea is framed as a list or recap, when the idea is longer than one sentence, the advantage is vague, or the swap test is unanswered.",
      thresholds: {},
      knownFalsePositives: "A list format can be original. If it is, reword the pitch around its argument.",
      basis: "Medium. Official examples: a personal spin on a popular format is allowed; mimicking existing formats until videos feel interchangeable is not. Listing competitors is our method, not YouTube's.",
    },
    {
      id: "gate.script",
      title: "Video gate, script stage",
      kind: "measured + hard rule + judgment",
      policyArea: "Educational or creative value; reused content",
      how: "Reads script.md and the source table. Blocks when there are fewer than script.minSources sourced facts, when fewer than half have links, when every source is an encyclopedia page, when a blockShare of the narration is copied word for word (runs of runWords words) from source quotes, when the narration poses as a professional, or when the script repeats an earlier one. Warns on figures missing from the source table, sources not read in full, stock phrases and pacing limits.",
      thresholds: { verbatim: t.verbatim, scriptRepetition: t.scriptRepetition, script: config.script, defaultStockPhrases: DEFAULT_BANNED_PHRASES },
      knownFalsePositives: "Figures written as words are not matched. Dates below 10 are ignored.",
      basis: "Strong for verbatim reading (official example: content that exclusively features readings of materials you did not create) and for the expert persona. The source-table checks are our method for showing original research.",
    },
    {
      id: "gate.cut",
      title: "Video gate, cut stage",
      kind: "measured + hard rule + judgment",
      policyArea: "Reused content; synthetic content disclosure",
      how: "Reads manifest.yaml. Blocks when stock or third-party footage that is not transformed (no narration, commentary or substantive editing of your own) reaches blockShare of the running time, when third-party material has no license, when a real person's likeness is generated, when an AI avatar uses a real person's face without recorded permission or without disclosure, or when realistic synthetic content is not disclosed. Warns when the presenter is an undisclosed digital twin of the creator. Warns on a stock AI voice, an off-style look, and missing manifest fields.",
      thresholds: t.reuse,
      knownFalsePositives: "The manifest is self-reported. The cut-stage judgment items ask a reviewer to check the frames.",
      basis: "Strong. Reused content applies even with permission; realistic synthetic content must be disclosed; detection-evasion edits are spam. The reuse percentages are our own thresholds.",
    },
  ];
}
