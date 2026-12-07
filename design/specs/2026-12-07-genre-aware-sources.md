# Sources check that knows the channel's genre

Issue: #52. Related: #51 (About page without a key, same human-signals group), #49 (visual reuse recalibration), #47 (no-narration channels). Ingestion and scoring change: needs the calibration gate.

## Why

A report on a story channel said "0 of 30 descriptions cite sources" next to "No flags, 88/100". Both are true, but together they read as a contradiction: the report does not say whether missing sources matter for this channel. For a story or music channel they do not. For an explainer, news, history or science channel, sources are the easiest evidence of original work in a monetization review, and the 0.3.0 calibration run found source citing is one of the few signals that points the right way (median share 0.015 not monetized vs 0.165 monetized, AUC 0.62, #51).

YouTube's policies do not require sources. So this stays a weak-basis signal: it can suggest a fix, it never returns Stop, and standing alone it is a note that does not set the result.

## Genre detection (local, by code, same input gives the same genre)

Three genres: `factual` (news, history, education, science, explainers), `story` (fiction, storytelling, entertainment, animation), `music`. When nothing is clear: `unknown`.

1. **YouTube category** of each sampled video: the category the creator picked, read from the video page the sample already loads (`playerMicroformatRenderer.category`), or `snippet.categoryId` with an API key. No new request.
   - factual: Education, Science & Technology, News & Politics
   - story: Film & Animation, Entertainment, Comedy, Gaming
   - music: Music
   - no vote: People & Blogs, Howto & Style, and the rest
2. **Text cues** in titles, descriptions and transcripts, counted per video, used only when categories give no majority. A fixed, open word list per genre (for example factual: "explained", "history of", "documentary", "facts about", "study", "evidence"; story: "story", "chapter", "episode", "tale", "fiction", "narrated"; music: "official audio", "lyrics", "instrumental", "beats", "lofi", "remix"), plus music by shape: most videos with no narration transcript.
3. A genre wins when it has more than half of the sampled videos' votes. Otherwise `unknown`.
4. `--genre factual|story|music` (and `genre:` in `unslop.config.yaml`) overrides detection.

The report always states the genre and why: "Genre: factual (YouTube category Education on 18 of 20 sampled videos)" or "Genre: story (set with --genre)".

## What the sources part reports, by genre

| Genre | Few or no sources (below 20% of sampled videos) | Otherwise |
|---|---|---|
| factual | Fix first, weak basis: alone it is a note and does not change the result or score. Fix: "Add 2 to 3 source links under each video, or a Sources list in the description." Evidence: the most viewed videos without sources. | info, as today |
| story, music | info only: "Sources are not expected for this genre", no penalty | info |
| unknown | info, as today, plus "Genre not clear; pass --genre factual if this channel explains real events" | info |

Never Stop, in any genre. Corrections and the About page stay as they are (bonus only).

## Credits for outside footage

When `visual-reuse` flags footage shared with other videos and the channel is `factual` or `unknown`, its fix text adds: "Credit outside footage in the description (source and license)." Credit lines ("footage:", "credit:", "courtesy of", "licensed from") are recognised so the suggestion is not shown when they are already there. The level of `visual-reuse` does not change here; that is being recalibrated in #49.

## False positives it must not produce

- A story, fiction, music or ASMR channel is never flagged for sources.
- A channel with no clear genre is never flagged.
- A factual channel that lists sources in words under a "Sources" heading, without links, is not flagged (already handled by `citesSources`).
- Shop, social and own-site links still do not count as sources (unchanged).

## Tests (written first)

Fictional fixtures only:

1. Category votes: 18 Education of 20 gives factual; 10 Entertainment, 10 Education gives text cues; no cues gives unknown.
2. A fictional story channel with 0 sources: info, "not expected for this genre", no note.
3. A fictional explainer channel with 0 sources: Fix first, shown as a note when alone, verdict and score unchanged.
4. The same explainer with `--genre story`: info only, and the report says the genre was set by flag.
5. Golden set stays clean; `explain human-signals` describes the genre rule.

## Calibration gate

Rerun the 0.3.0 calibration set (outside this repo): count factual channels that get the sources note among monetized vs not monetized, and the share of channels detected as each genre against a hand check of 20. The pull request states the numbers. The note may not become a result-setting flag without a separate approval.
