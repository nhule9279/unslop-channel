# Plan: draft report, annotated script and result sheet

Spec: [design/specs/2026-12-07-draft-report.md](../specs/2026-12-07-draft-report.md). Issue #92.

Each step starts with its failing test.

1. **Token spans** (`src/text.ts`): `maskedTokenSpans(text)` gives each masked token with its character range; `maskedTokens` is built from it, so the existing comparison is unchanged. Test: same tokens as before on the script fixtures; ranges point at the right words.
2. **Cues** (`src/ingest/files.ts`, `src/ingest/transcripts.ts`): `captionsToCues` for .srt/.vtt; json3 and the transcript panel return cues as well as text; cues are cached beside the text. Test: an .srt fixture, a json3 body and both panel shapes give start times.
3. **Segments and marks** (`src/gate/annotate.ts`, pure): segments from cues (real times) or paragraphs (~ times at 150 words a minute); shared passages of 12+ words against earlier scripts with the earlier script's time; figures without a source; stock phrases; a new opening; the strengths. Tests: the cases listed in the spec.
4. **Report wiring** (`src/gate/draft.ts`, `src/types.ts`): `DraftReport.script` holds segments, marks, strengths; answers no longer change the verdict or add fixes. Tests: draft tests updated; answers shown, verdict unchanged.
5. **History** (`src/gate/history.ts` pure + `src/actions.ts`): key, record, compare, at most 20 runs, `--fresh`, off with `--no-cache`. Tests: two runs give before and after, fixed and open fixes; no script text stored.
6. **HTML** (`src/report-draft-html.ts`): first-run page and the rerun sheet on top; self-contained. Markdown in `src/report.ts`. Tests: content checks and no external URLs.
7. **Agents**: `answers` on `check_video_draft`, the draft view inline through MCP Apps, `skills/video-gate` update. Tests: MCP test with answers.
8. **Verify**: typecheck, tests, build, the example CLI command, a run on a fictional draft and on the maintainer's unlisted video.
