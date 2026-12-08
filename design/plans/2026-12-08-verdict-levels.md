# Plan: result wording (No flags / Needs fixing / Not enough data) and High or Low risk

Spec: [design/specs/2026-12-08-verdict-levels.md](../specs/2026-12-08-verdict-levels.md) (approved 2026-12-08). Issue: #107.

This plan covers step 2 of the spec: one pull request on `main`. Step 3 (Vietnamese words in #104 and #105) follows once it is merged.

## Steps

1. **Tests first** (`test/verdict-levels.test.ts`). Spec tests 2 to 8 against the golden set, the examples and small fictional fixtures: mapping of `level` to `severity`, only calibrated code rules high, headline and order, Not enough data, exit codes, low risk never framed as safe, no "Stop" left. They fail on `main`.
2. **Types** (`src/types.ts`). `Verdict` gains `Needs fixing`, `Not enough data`, `High risk`, `Low risk` and loses `Fix first`, `Stop`. `verdictOf` (a finding) and `resultOf` (the overall result) split; `severityOf` maps `fail`/`block` to `high` and `review`/`warn` to `low`. `severity` on `SignalResult`, `GateCheck` and `Fix`; `counts` on every report.
3. **Engine** (`src/channel.ts`, `src/gate/index.ts`, `src/gate/draft.ts`). Fill `severity` and `counts`; overall verdict from `resultOf`; draft stages use the result words; fixes order high risk first. Levels, thresholds and caps untouched.
4. **Catalog** (`src/messages/en.ts`). Keys renamed and added as in the spec table; every sentence that uses Stop or Fix first as a verdict is reworded. `vi.ts` keeps its three entries renamed so nothing falls back by accident; its words change in #104.
5. **Renderers** (`src/report.ts`, `src/report-html.ts`, `src/report-draft-html.ts`, `src/mcp.ts`, `src/cli.ts`). Headline `Needs fixing · 1 high risk, 2 low risk`, the `Fix first:` line on the channel report, severity in tables and fix lists, help text, MCP descriptions.
6. **Snapshots** regenerated on purpose (`UPDATE_SNAPSHOTS=1 npm test`); a script compares every `level`, `status` and `result` in the old and new snapshot JSON (spec test 1) and the pull request states the result.
7. **Docs and skills**: README, README.vi (the verdict words only), PRD, ROADMAP, AGENTS.md, CONTRIBUTING.md, `examples/`, `skills/`.
8. **Verify**: typecheck, test, build, the example CLI command, `--exit-code` on the examples.
