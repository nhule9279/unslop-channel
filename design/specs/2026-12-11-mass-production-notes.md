# Mass production: boilerplate descriptions and daily bursts become notes

Issue: #156.

Status: approved by the maintainer on 2026-12-11 in the project chat (both parts become notes).

PRD: the "Mass production" row (upload bursts, several uploads a day, boilerplate or empty descriptions; Generic or Repetitive Content, Spam; measured; High risk). The row stays. What changes is how two of its parts count toward the result.

## Why

`checkProduction` (`src/checks/production.ts`) sets its strength from the share of uploads that come within 10 minutes of the one before (`burstShare`: Low risk from 0.1, High risk from 0.3). Three more parts each cap the strength at 60, which is Low risk on their own:

| Part | Cut | 60 matched pairs (0.6.1, 2026-12-09) N / M | 480 unpaired channels (API run, 2026-12-11) N / M |
|---|---|---|---|
| burstShare (sets strength) | >= 0.10 | in the 14 / 3 below | 9 / 3 |
| 5 or more uploads in one day (`maxUploadsPerDay`) | >= 5 | | 14 / 5 |
| daily bursts (`dayBurstShare`: 3 uploads within 24 h, on half the uploads) | >= 0.5 | | 16 / 14 |
| boilerplate descriptions (`boilerplateDescriptionShare`: under 40 unique characters) | >= 0.8 | 8 / 2 | 16 / 19 |

On the 480-channel run, every video's full description came from the YouTube Data API. On the matched pairs, most older videos had no description, because only the sampled watch pages were read. With full descriptions, a short template description turns out to be as common on monetized channels as on demonetized ones. Boilerplate alone makes 17 of the 33 monetized flags. Daily bursts do not separate the groups either (16 / 14).

YouTube's policy is about content that is mass-produced or repetitive. A short, repeated description (links, socials, a line of hashtags) is common practice and is not that. Uploading many videos in a short time is closer to it.

## What changes

1. **Boilerplate descriptions** no longer cap the strength.
   - The check still measures them and still writes the note ("N% of descriptions are boilerplate").
   - The summary keeps the note, and `metrics.boilerplateDescriptionShare` stays.
   - On its own, it no longer makes the rule fire.
2. **Daily bursts** no longer cap the strength either. Same handling: still measured, still in the note and in the metrics, but no flag on their own.
3. **Unchanged:**
   - `burstShare` and its cuts: Low risk from 0.1, High risk from 0.3.
   - `maxUploadsPerDay >= 5`, which still caps at 60 (Low risk).
   - The highest severity the rule can return stays High risk, and only through `burstShare >= 0.3`.
4. **Code and config:**
   - `config.thresholds.boilerplateDescriptions.reviewShare` and `massProduction.perDayShareReview` stay in the config. They become note cuts, and their comments say so.
   - `src/explain.ts` and the `explain.mass-production.how` messages (en and vi) say which parts flag and which are notes only.
   - The `capped` sentence ("two or three of them together...") is removed: only one part (5+ uploads a day) caps now, so there is nothing left to add up. A new sentence says that daily batches and boilerplate descriptions are notes only.

## Effect (calibration gate)

The before and after counts below come from the recorded metrics. They will be re-run with the changed code before the pull request.

| Data | Before: flagged N / M | After: flagged N / M | High risk N / M |
|---|---|---|---|
| 60 matched pairs | 14 / 3 (pairs N worse 13, M worse 2) | 5 / 1 (pairs 5 / 1) | 2 / 0, unchanged |
| 480 unpaired channels | 38 / 33 | 20 / 6 | 2 / 1, unchanged |

On the 480 channels, monetized channels flagged drop from 33 to 6, and demonetized ones from 38 to 20. The price is fewer demonetized channels caught on the matched pairs (14 to 5). Those 9 were caught only by boilerplate or daily bursts, and the larger sample shows those two parts flag monetized channels just as often.

If the maintainer prefers a smaller step, the alternative is to change only boilerplate:
- 480 channels: 26 / 16.
- Matched pairs: 9 / 1 (pairs 9 / 1).

## False positives it must not produce

- A channel that uses the same short description on every video (links, socials, hashtags) and uploads at a normal pace: no flag. Covered by a golden case.
- A channel that uploads three videos on one day each week (a series dropped together): no flag from that alone. Covered by a golden case.
- A channel with real upload bursts (many uploads minutes apart) is still flagged, with or without boilerplate. This is a regression test.

## Tests first

- New fictional fixtures: boilerplate-only, daily-batch-only, and burst plus boilerplate.
- Existing tests that expect a flag from boilerplate or daily bursts alone are changed, and the change is listed in the pull request.
- The golden set stays clean.
