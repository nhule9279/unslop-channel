# Still frames as a repetition signal

Issue: #71. PRD: R2's neighbour under "Generic or Repetitive Content" (6.1 Channel check); adds a measured rule, to be written up as a short R-entry on approval. Related: report redesign spec (`claude/report-redesign-spec`, section 8 shows still frames as an Info row "Being calibrated"), #49 (visual reuse recalibration), #47 (no-narration channels), #52 (genre detection). Changes how a result is computed: needs the calibration gate.

## Why

On 60 popularity-matched pairs of not-monetized (N) and monetized (M) channels (0.3.0, 2026-12-07; 59 scorable, because one monetized channel listed no public videos; per-channel data kept outside this repository, summary in #71), the share of a video that shows the same picture as the moment before (`visual-reuse.meanStillShare`, already computed, not used) had median N 0.15 against M 0.06, N higher in 35 pairs, lower in 22, and 2 ties. Among measured values, only mass-production separated better. Slideshow-style production (one generated or stock image held for several seconds under narration, then the next) is the pattern YouTube describes as mass-produced, generic content.

It is still a weak signal: 22 pairs went the other way, and a still picture is legitimate in many formats. So it is built the same way as the other weak-basis signals: Fix first at most, never Stop, and standing alone it is a note that does not change the result.

## What is measured

The current measure counts any pair of consecutive preview frames that are the same picture. That also counts a creator talking to a fixed camera, a podcast with one cover image, and a music video with one artwork. The new measure counts **held images**: separate pictures, each shown for a while, one after another.

Per sampled video with preview frames (at least 10 frames, intro and outro seconds left out as in reused footage):

1. Split the frames into runs of the same picture (same hash distance as reused footage, `maxDistance` 6).
2. A **held image** is a run lasting at least `minHoldSeconds` (default 4 s, from the storyboard's frame interval).
3. `heldShare` = share of the video's frames inside held images.
4. `distinctHeld` = number of different pictures among the held images (a picture that comes back counts once).
5. The video is **slideshow-like** when `heldShare >= videoShare` (default 0.5) **and** `distinctHeld >= minDistinct` per 10 minutes (default 8). The second condition is what leaves out a fixed camera, one cover image or one artwork: those are one or two long runs of the same picture, not many different pictures.

Channel level: the share of sampled videos that are slideshow-like.

Defaults are starting points, to be set from the matched-pairs run before review (see Calibration gate); they live in `src/config.ts` as `thresholds.stillFrames`.

## Result and wording

| Share of slideshow-like videos | Result |
|---|---|
| below `reviewShare` (start 0.5) | No flags |
| `reviewShare` or more | Fix first, weak basis: alone it is a note, it counts with corroboration |

- Weak basis: joins `WEAK_BASIS` with titles, thumbnails, reused footage and viewer complaints. Standing alone it is a note ("On its own this is a note: it does not change the result"); it sets the result only when script repetition corroborates it, or a second weak-basis signal flags too.
- Never Stop, by code: the level is capped at Fix first.
- Finding: "12 of 30 sampled videos are mostly still pictures, one after another (on average a new picture every 9 seconds)." Evidence: up to five videos with the highest held share, with their share and number of pictures.
- Fix: "Make the pictures move with the narration: footage, animation, or edits that show what is being said. A still picture under narration is allowed; a video that is mostly a series of held pictures reads as mass-produced. Start with the videos listed."
- With the redesign, the row's calibration label becomes "Early signal" or "Not calibrated yet" according to the run, never "Backed by calibration" from this run alone.

## Exclusions (false positives it must not produce)

- **Music:** genre `music` (detection from #52, or `--genre music`) → the signal is Info, "not used for music channels". Album art and visualisers are normal there.
- **Podcast or radio show with one cover image, a fixed-camera talking head, a live stream:** left out by `distinctHeld` (one or two pictures). Golden cases must show it.
- **Stories the creator illustrated** (YouTube allows AI used to illustrate your own story): code cannot tell who made the pictures. The finding stays Fix first at most and weak basis, and the fix text says still pictures are allowed. With `--genre story` nothing changes in the rule; the redesign's calibration label tells the reader how much weight it carries.
- **Shorts** (60 s or less): too few frames for a held-image count; left out of the share, as reused footage already does when frames are under 10.
- **Fewer than 5 sampled videos with frames:** Not measured, with the count.

## Golden and fixture cases (written first)

Fictional frame-hash fixtures:

1. Slideshow channel: 10 videos, each 40 different pictures held 8-15 s → Fix first alone is a note; with templated scripts it is Fix first.
2. Fixed-camera talking head: one picture with small changes for the whole video → No flags.
3. Podcast with one cover image → No flags.
4. Music channel with artwork and slideshow-like visualisers → Info (music).
5. Fast-cut documentary: new picture every 1-3 s → No flags.
6. Mixed channel, 3 of 30 videos slideshow-like → No flags.
7. The existing clean examples and the golden allowed cases stay No flags.

## What it must not do

- Return Stop, or set the result alone.
- Flag a single fixed picture (podcast, artwork, fixed camera).
- Make any new request: it uses the preview frames already read for reused footage.
- Name a tool, model or "AI detection": it measures held pictures, not how they were made.

## Calibration gate

Before review, on the 59 scorable matched pairs (data on the maintainer's machine, run from the existing snapshots, no new reads):

- Report, for the chosen defaults: flags in N and in M, pairs N worse / better / tie, sign test, AUC, and the same for the old `meanStillShare` so the change of measure is visible.
- Pick `reviewShare` so that no more than about 1 in 10 monetized channels is flagged; state the N flag rate at that point.
- The overall flag counts before and after go in the pull request. If held images separate no better than `meanStillShare`, say so and keep the row as Info "Being calibrated" (the redesign's section 8) instead of scoring it.

## Surfaces

`src/checks/footage.ts` (or a new `src/checks/stills.ts`), `src/config.ts`, `src/explain.ts`, `src/channel.ts` (`WEAK_BASIS`, genre exclusion), tests and golden cases. README and PRD after merge. No change to ingestion.
