# Plan: check Shorts and long videos separately

Spec: [design/specs/2026-12-11-shorts-separate.md](../specs/2026-12-11-shorts-separate.md). Issue: #46.

Each step names the test in `test/shorts-split.test.ts` that proves it.

1. `src/sample.ts`: `formatOf`, `splitFormats`, `samplePlan`, `sampledVideos`, `DEFAULT_SHORTS`; `config.shorts`. Test: "a Short is at most 180 seconds", "a mixed channel is sampled per format".
2. `src/channel.ts`: one `checkPart` per format, channel-wide rules from the whole-channel sample, result = most serious finding, per-part weak-basis and no-scripts rules, `format` and `formats` in the report, per-format limits. Tests: "Shorts cut from the channel's own long videos are not reused footage", "templated Shorts flag on their own", "a channel with a few Shorts is checked as one", "Shorts without transcripts do not make a measured, clean channel 'not measured'".
3. Ingestion reads what the check looks at: `enrichSample`, the thumbnail sample and `--deep` use `sampledVideos`; the transcript sample is split evenly (`pickTranscriptSample`); the extension passes the same settings. Test: "the transcript sample is split evenly".
4. Messages (en, vi) for the format labels and the two limits lines.
5. Verify: typecheck, full test suite, build, golden set, example CLI command.
6. Calibration gate on the 120 and 480 channel snapshots, before and after, in the pull request.
7. README, docs/PRD.md and ROADMAP.md; then the Notion PRD and Roadmap pages after merge.
