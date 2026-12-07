import type { Config } from "./config.ts";
import { CALIBRATION, CALIBRATION_LABEL, DEFAULT_BANNED_PHRASES } from "./config.ts";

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
  return baseExplanations(config).map((e) => (CALIBRATION[e.id] ? { ...e, calibration: `${CALIBRATION_LABEL[CALIBRATION[e.id]!.label]}. ${CALIBRATION[e.id]!.note}` } : e));
}

function baseExplanations(config: Config): Explanation[] {
  const t = config.thresholds;
  return [
    {
      id: "title-templating",
      title: "Title templating",
      kind: "measured",
      policyArea: "Generic or Repetitive Content",
      how: "Titles are lowercased and numbers become '#'. Two titles are a template pair when their longest common word sequence covers at least pairSimilarity of the longer title AND contains at least minSharedContentTokens content words (not function words). Pairs are grouped; the score comes from the share of recent titles in the largest group of 3 or more. On its own this signal never drops below REVIEW: it only becomes a FAIL when script repetition confirms it, and it is cleared when scripts are shown to differ. A second pass finds the phrase of three to six words (at least two content words, the channel's own name ignored) repeated in the most titles, wherever it sits: a suffix, a segment after '|', or the same hashtags. The larger of the two groups is reported. When no single template reaches three videos, small templates of two or more videos are added together: if two or more of them cover reviewShare of the titles, that is a flag (never more than a flag). Titles that differ only by a number, such as Part 1 and Part 2, are a multi-part video and are left out. Two videos with exactly the same title are flagged whatever their share. In the channel result this signal standing alone is a note: it sets the verdict only when script repetition is also flagged, or when titles and thumbnails are flagged together.",
      thresholds: t.titleTemplate,
      knownFalsePositives: "A question series such as 'Why do we ...?' is not a template here, because the shared frame is only function words. A branded series prefix ('Deep Dive: ...') can still be flagged; supply transcripts to clear it.",
      basis: "Weak. The policy page says reviewers may look at titles, thumbnails and descriptions, and that content should not look template-made, but no official example names title patterns. Creators who lost monetization often guess titles were the cause; YouTube has not confirmed it. That is why this signal is only a flag.",
    },
    {
      id: "thumbnail-similarity",
      title: "Look-alike thumbnails",
      kind: "measured",
      policyArea: "Generic or Repetitive Content",
      how: "When a channel is fetched, each video's public thumbnail (320 x 180) is read and reduced to a 64-bit perceptual hash: the picture is shrunk to 32 x 32 greyscale and its 64 lowest frequencies are each written as one bit, above or below their median. Only the hash is kept, in the snapshot. Two thumbnails count as one layout when their hashes differ in at most maxDistance bits; unrelated pictures differ in about 32. The rule's internal strength (never shown) comes from the share of thumbnails in the largest group that all sit within maxDistance of one thumbnail. Like title templating, this signal never drops below a flag by itself, and it is cleared when scripts are shown to differ. In the channel result this signal standing alone is a note: it sets the verdict only when script repetition is also flagged, or when titles and thumbnails are flagged together.",
      thresholds: t.thumbnailSimilarity,
      knownFalsePositives: "A series that reuses one background with only the episode text changed is flagged; supply transcripts to clear it. The same font, colours or logo on different pictures is not flagged: the hash follows the overall picture, not the brand details. Videos with no custom thumbnail use a frame of the video, so a channel that films one fixed scene can match.",
      basis: "Weak. The policy page lists thumbnails among the metadata reviewers may look at, but no official example names thumbnail layouts, and the distance threshold is our own. That is why this signal is only a flag.",
    },
    {
      id: "visual-reuse",
      title: "Reused footage",
      kind: "measured",
      policyArea: "Reused Content; Generic or Repetitive Content",
      how: "For each sampled video, Unslop reads the small preview pictures YouTube shows over the progress bar (public storyboard sheets from the image host: one frame every 1 to 10 seconds depending on the video's length, usually 40 to 300 frames a video). The video itself is never downloaded. Each frame is reduced to a 64-bit perceptual hash and the picture is dropped; flat frames such as a black card are ignored. Frames within maxDistance bits are one shot. The first and last edgeSeconds of a video are left out, and up to five shots that appear in half of the channel's videos or more are treated as branding. The rule's internal strength (never shown) comes from the average share of a video's frames whose shot also appears in another video of the channel, and never goes below Fix first. How much of a video is a still picture is reported as its own row, Still frames. In the channel result this signal standing alone is a note.",
      thresholds: t.visualReuse,
      knownFalsePositives: "A studio channel that cuts between more than five fixed camera angles in every video can look like shared footage. A series that replays a long recap of earlier episodes is counted as shared. Preview frames are small and seconds apart, so fast cuts and short reused clips are missed, and the still-picture share cannot tell a slideshow from a person talking to a fixed camera, which is why it is not scored.",
      basis: "Medium for the policy, weak for the numbers. Reused content and videos that look alike are named in the policy, but YouTube publishes no share, the distance threshold is our own and it has not been checked against outcomes yet. That is why this signal is only a flag.",
    },
    {
      id: "still-frames",
      title: "Still frames",
      kind: "measured",
      policyArea: "Reused Content; Generic or Repetitive Content",
      how: "From the same preview frames as reused footage: the share of each video's frames that show the same picture as the frame before (within maxDistance bits), averaged over the sampled videos. Reported as Info only: it never changes a result. Scoring it is tracked in #71.",
      thresholds: { maxDistance: t.visualReuse.maxDistance },
      knownFalsePositives: "A creator talking to a fixed camera, a podcast or a slow documentary is still in the same way a slideshow is. That is why it is not scored.",
      basis: "Weak. Reused content and repetitive content policies mention static images and slideshows with little added, but name no share.",
    },
    {
      id: "viewer-complaints",
      title: "Viewer complaints",
      kind: "measured",
      policyArea: "Several (what viewers say, not a policy test)",
      how: "For each sampled video, Unslop reads the first page of public comments (about 20, most relevant first; no author names are kept). A comment counts as a complaint when it matches a fixed English word list for one of four things: made by AI, reuploaded or copied, the same every time, misleading title. A video counts when at least minPerVideo of its comments complain. The rule's internal strength (never shown) comes from the share of such videos and never goes below Fix first. In the channel result this signal standing alone is a note.",
      thresholds: t.viewerComplaints,
      knownFalsePositives: "Viewers can be wrong, sarcastic or organised against a channel, and a video about AI or about plagiarism draws these words without being a complaint. An AI voice is not against any policy by itself. Comments in other languages are not recognised. Treat the quoted comments as something to read, not as proof.",
      basis: "Weak. No policy mentions comments. They are included because viewers often notice reuse and repetition before anyone else, and they carry the lowest weight of any signal.",
    },
    {
      id: "script-repetition",
      title: "Script repetition",
      kind: "measured",
      policyArea: "Generic or Repetitive Content",
      how: "Each transcript is tokenized; numbers become '#' and proper nouns become '@'. Shingles (word sequences of shingleSize) that sit in the first or last introOutroWords (at most a quarter of the script each) of at least half the scripts are dropped, because a shared intro and outro is allowed. Similarity is the Jaccard overlap of the remaining shingles. The rule's internal strength (never shown) comes from the average, over all scripts, of each script's similarity to its closest sibling. Where transcripts come from, in order: your files (--transcripts), this machine's cache, the public caption track, then the transcript panel of the public video page read in the installed Chrome (hidden, temporary profile). A browser read that comes back empty is tried once more, never after a refusal, before the video counts as having no captions; a video page that could not be read is never counted as having no captions. When more than half of the wanted transcripts could not be read, the report is marked partial. Fetched transcripts cover about fetch.transcriptSample videos spread over the whole upload history. A result that rests on fetched captions stops at Fix first; only your own files can lead to Stop. A transcript under 50 words (a jingle, a one-line short) is too short to compare and is counted apart. With fewer than two usable transcripts the signal reads Not measured, with the reason.",
      thresholds: { ...t.scriptRepetition, transcriptSample: config.fetch.transcriptSample },
      knownFalsePositives: "Very short transcripts (under 50 words) are ignored. Recurring segments in the middle of videos (a sponsor read) raise similarity slightly. Automatic captions mishear words and do not always capitalise names, so swapped names are masked less reliably and a reused outline can measure lower on captions than on the script itself: a clean result on captions is weaker than one on your files.",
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
      kind: "measured (bonus; a note on factual channels, never sets the result)",
      policyArea: "Bonus across all areas",
      how: "Share of descriptions that link to an outside reference specific to that video, or list references in words under a Sources heading. Not counted: social, video, shop, funding, link-in-bio and shortened links; domains linked from the channel's About page; any line or link repeated under at least half of the videos ('watch next', 'get my book'). Also reports descriptions carrying a correction and whether the About page has text. The channel's genre decides what missing sources mean: the YouTube category the creator picked on more than half of the sampled videos (Education, Science & Technology, News & Politics: factual; Film & Animation, Entertainment, Comedy, Gaming: story; Music: music), else fixed genre words in titles, descriptions and transcripts with the same majority rule, else 'not clear'. Categories come from the video pages the sample already loads; with --no-frames and --no-comments together, or --feed-only, those pages are not loaded and the genre comes from words only. --genre or channel.genre overrides it. Below factualNoteShare of sampled videos citing sources, a factual channel gets a Fix first that is always shown as a note and never changes the result, because YouTube's policies do not require sources. Story and music channels are told sources are not expected. On a factual or unclear channel, shared footage also asks for credits unless half the descriptions carry a credit line.",
      thresholds: { factualNoteShare: t.sourceCiting.factualNoteShare },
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
