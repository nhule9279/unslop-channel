# Check Shorts and long videos separately

Issue: #46. PRD: the maintainer's decision to analyse Shorts separately from long-form (recorded in #46); the sampling rule in R1 ("newest and most viewed videos") and the rules table. No new rule and no threshold change. What changes is which videos each rule compares and how the channel result is built from the parts, so the calibration gate applies.

Status: approved by the maintainer on 2026-12-11 in the project chat, to be built after the 0.6.4 release.

## Why

Today one sample (the 20 newest uploads plus the 10 most viewed older ones) mixes Shorts and long videos, and every rule runs on that mix. That goes wrong three ways:

1. **Comparisons across formats mean nothing.** A 30-second Short and a 20-minute video are not "the same script" or "the same thumbnail style". A Short cut from the channel's own long video can even look like reused footage.
2. **Long videos get crowded out.** On a channel that posts Shorts daily and one long video a week, the 20 newest are nearly all Shorts, so the long videos (where narration and scripts are) are barely looked at.
3. **Demonetized channels lean to Shorts.** In the calibration data:

| Data | Mostly Shorts (≥ 50% of uploads ≤ 180 s), N / M | Mixed (20–50%), N / M | Script repetition not measured on mostly-Shorts channels, N / M |
|---|---|---|---|
| 120 matched channels | 23 / 17 | 4 / 12 | 6 / 5 |
| 480 unpaired channels | 103 / 67 | 14 / 43 | 18 / 5 |

(N = not monetized, M = monetized.)

## What changes

1. **Each video gets a format.** A video of at most 180 seconds is a Short (YouTube's limit for a Short since October 2024); anything longer is a long video. A video with no known length counts as long, as today. Known limit: a long video under 3 minutes (a music clip, a trailer) is counted as a Short. Reading the channel's Shorts list (the `UUSH` playlist) would be exact, but costs more requests per check, so it is left for later.
2. **Split only when both formats are there.** When each format has at least `minVideos` (5) uploads, the channel is checked as two parts. Otherwise it is checked as one part, as today, and the report says which format it is ("mostly Shorts" or "long videos").
3. **Sample per part.** For each part: the 15 newest plus the 5 most viewed older videos of that format (config `shorts.recentVideos`, `shorts.mostViewedVideos`). At most 40 videos are read, against 30 today. A one-format channel keeps today's 20 + 10.
4. **Rules run inside each part.** Title templating, thumbnail similarity, visual reuse, still frames (already skips Shorts), script repetition, sensitive persona and viewer complaints compare a video only with videos of the same format. Two rules stay channel-wide, because they are about the channel and not about one format: mass production (upload timing) and signs of human work (sources and the About page). They run on today's whole-channel sample. The transcript sample (about 12 videos) is split evenly between the two formats.
5. **The channel result is the more serious of the two parts**, the same way it is the most serious rule today. The weak-basis rule (a lone title or thumbnail flag is a note) and the "scripts not measured" rule (#123) apply inside each part. The channel result is "not measured" for missing scripts only when neither part had scripts. If one part had them and came back clean, the result stands and the other part says its scripts were not measured.
6. **Report.** In a split check each per-format finding is labelled in its title ("Shorts · Title templating", "Long videos · Title templating"), so every view (Markdown, HTML, JSON, MCP, extension) shows the split without a new layout. The JSON report adds `format` to each finding and a `formats` block with the uploads and sampled counts. A limits line says the formats were checked apart and how they were sampled; a channel that is mostly Shorts but has too few long videos to split gets a line that says so. Script and thumbnail limits are given per format. No rule's computation changes, so the `explain` texts stay as they are. Calibration keeps each part's internal strength (`<rule>:shorts` for the Shorts part).

## Highest severity

Unchanged. No rule can return more than it can today, and only calibrated rules can be High risk.

## False positives it must not produce

- Shorts cut from the channel's own long videos are not reused footage (they are never compared with the long videos).
- A long video under 3 minutes counted as a Short must not pull a long-form channel into "mostly Shorts": the split needs 5 videos in each format, and a one-format result keeps today's sample.
- A channel whose Shorts have no narration must not end up "not measured" when its long videos were measured and are clean.
- The golden allowed cases stay clean.

## Tests (fictional fixtures, no network)

1. A mixed fixture: 30 Shorts posted daily and 10 long videos. Both parts are sampled, and the long part holds all 10 long videos.
2. A fixture where Shorts are clips of the channel's own long videos (same frame hashes) does not flag visual reuse. Today it does: the test fails first.
3. A fixture where the Shorts repeat one template and the long videos are original. The Shorts part flags, the long part is clean, and the channel result is the Shorts flag.
4. A fixture with 3 Shorts and 20 long videos is checked as one part, with today's sample.
5. Shorts without transcripts and clean long videos with transcripts give a result, not "not measured".
6. All golden cases and report snapshots pass (snapshots updated only for the new `format` fields).

## Calibration gate

Re-run both calibration sets (120 matched and 480 unpaired channels) with the changed code before the pull request. The pull request states flagged counts N / M before and after, in total and split into mostly-Shorts, mixed and long-form channels. If monetized channels are flagged more often after the change, it does not ship as it is.

Result (2026-12-11, offline on the stored snapshots, flagged = Low or High risk, N / M):

| Data | Before | After | High risk before → after |
|---|---|---|---|
| 120 matched channels | 8 / 4 | 9 / 4 | 2 / 0 → 2 / 0 |
| 480 unpaired channels | 24 / 10 | 25 / 10 | 2 / 1 → 2 / 1 |

No monetized channel changed from or to flagged. On the 480, two demonetized channels became flagged and one stopped being flagged; one monetized channel went from "No flags" to "Not enough data", because its two transcripts were one Short and one long video, and neither format had two to compare.

## Out of scope

- New rules made for Shorts (for example reused audio or the same hook line).
- Reading the `UUSH` and `UULF` playlists.
- Live streams as a third format.
