# Plan: draft content checks (#90)

Spec: [design/specs/2026-12-07-draft-content-checks.md](../specs/2026-12-07-draft-content-checks.md). Two pull requests: this one covers items 1, 3 and 4; item 2 (competitor copying with automatic search) follows in its own pull request.

## Pull request 1: same outline, title vs script, ads

| Step | Change | Test that proves it |
|---|---|---|
| 1 | `src/gate/content.ts`: skeletons, outline share (LCS of skeletons), shared intro and outro removed, `sameTemplateCheck` as `script.outline`, Fix first at most while `thresholds.outline.scored` is false | content.test: templated channel is Fix first; original channel passes; a series with a shared intro and outro passes (spec tests 1-3) |
| 2 | `titleChecks`: promised count vs numbered items, title key words vs script, a strong promise passed to the packaging judgment item | content.test: "Top 10" with 7 items warns, with 10 passes; promise reaches the judgment trigger (spec tests 7-8) |
| 3 | `adSuitability`: English profanity and topic lists, factual context, Not checked for other languages; `DraftReport.ads`, own section in the report, never in the verdict | content.test: title profanity Likely limited, factual war documentary Likely full ads, Vietnamese Not checked (spec tests 9-10) |
| 4 | Channel context for a local draft: `--channel @handle`, `channel.handle`, MCP `channel`; no channel gives a skipped outline with how to name one | content.test: no channel is skipped with the hint; a channel given is Fix first, never Stop |
| 5 | `src/explain.ts`, README, `skills/video-gate` | explain test; golden set clean |
| 6 | Calibration gate: leave-one-out on `transcript_pilot_v1` and the 59 matched pairs, newest video as the draft and the 12 before it as the channel. Report N vs M flag rates, sign test and AUC in the pull request. `scored` stays false unless calibration separates. | numbers in the pull request |

## Pull request 2: competitor copying

Search reader (public search page, paced, stops at the first refusal, `--no-search`, `fetch.search: false`, API `search.list` with a key), competitor transcripts, near-verbatim share with quoted passages excluded, README note on the new request kind. Tests: spec tests 4-6.
