# Plan: report redesign

Spec: [design/specs/2026-12-07-report-redesign.md](../specs/2026-12-07-report-redesign.md), approved 2026-12-07. Three pull requests, in order.

## PR 1 (#74): engine and output

1. Test: channel JSON, Markdown and MCP output of the golden set and examples has no `score`, no "/100", no "alignment", no `judgments`. Then: internal `CheckResult.strength` (was `score`), public `SignalResult` without it; `auditChannelInternal` returns the report and the strengths; `overall` loses `score` and `scoreLabel`.
2. Test: verdicts and fix order of the golden set and examples unchanged (snapshot taken before step 1).
3. Test: `check --judgments` exits 3 with a message; MCP `check_channel` has no `judgmentsPath`; gate judgments still work. Then remove channel judgments from `auditChannel`, the report and the skill step.
4. Test: each signal carries `calibration` from `config.calibration`; explain.ts lists the labels.
5. Test: `still-frames` Info row from `visual-reuse.meanStillShare`, never changes the verdict.
6. Test: JSON has `summary` (verdict, rulesMeasured, rulesFlagged, flagged with evidence, fixes, read).
7. Wording sweep in user-facing text, README, PRD, ROADMAP, SKILL.md, mcp.ts description.

## PR 2 (#75): HTML report, share card, auto-open, --deep

1. Test: `renderChannelHtml` is one self-contained file with no remote `src`, verdict class, rule rows, fixes, share card controls; snapshot on the fictional channels.
2. Test: share card text never contains the banned words; not-YouTube line always present.
3. Test: auto-open only on a TTY without `--format`/`--out`, skipped with `--no-open` (injected opener).
4. Test: `--deep` asks the transcript reader for every sampled video (fake reader).
5. Thumbnails embedded as small JPEG data URIs for videos named in the report.
6. Regenerate `assets/hero.png`.

## PR 3 (#76): agents

1. Test: `check_channel` result has `summary` and `reportPath`; UI resource `ui://unslop/report` is the core renderer's compact output; save-card tool writes only next to the report.
2. Skill presentation section (writing-skills).
