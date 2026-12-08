# Result wording: No flags / Needs fixing, with High or Low risk on each finding

Issue: #107.

Status: approved by the maintainer on 2026-12-08 in the project chat.

PRD: changes R7 (report redesign, "verdict wording") and R8 (report language, decision 1). No threshold, signal or calibration change, so no calibration gate.

## Why

Three verdicts (No flags, Fix first, Stop) mix two questions: "is there anything to fix?" and "how serious is it?". "Stop" also reads as an order, or as a prediction that YouTube will act, which the tool cannot know. Splitting the two questions makes the top line answer the first one and puts the second where it belongs, on each finding.

## What changes

### 1. The overall result: two levels and one state

| Today | New (en) | New (vi) | When |
|---|---|---|---|
| No flags | **No flags** | **Chưa thấy lỗi** | No measured rule fired |
| Fix first, Stop | **Needs fixing** | **Cần sửa** | At least one measured rule fired |
| Not measured (overall) | **Not enough data** | **Chưa đủ dữ liệu** | Exactly when today's overall level is `skipped` (see the condition below) |

The condition, unchanged from today's code: the overall result is **Not enough data** when nothing fired **and** either no rule could be measured (for example fewer than 5 videos, or nothing readable) **or** YouTube blocked or lost part of the reads (`partial: true`). Otherwise, with nothing fired, it is **No flags**. A single rule that could not be measured (for example no preview frames) while the reads were complete keeps showing "Not measured" (vi: Chưa đo) on its own row and does not change the overall result, with one exception added below (#123).

**Amendment (2026-12-08, #123, chosen by the maintainer).** Script repetition is the strongest signal, so when nothing fired and fewer than two transcripts were read at all (not supplied, not attempted as in the browser extension, or none came back), the result is **Not enough data**, not **No flags**. Transcripts that were read but are too short to compare (a jingle, a one-line short) do not trigger this. A finding on another rule still gives **Needs fixing**. The report carries `overall.notEnough: "no-scripts"` (alongside `"few-videos"` and `"partial"`), the summary says the scripts were not compared, and the headline reads "Not enough data: no transcripts to compare" (vi: "Chưa đủ dữ liệu: không có transcript để so sánh"). `--exit-code` stays 0.

### 2. Severity on each finding

| Today on the rule | New (en) | New (vi) | Who may return it |
|---|---|---|---|
| Stop | **High risk** | **Rủi ro cao** | Only rules checked by code and backed by calibration: exactly the rules and cases that can return Stop today |
| Fix first | **Low risk** | **Rủi ro thấp** | Every other rule that fires, including fetched captions, still frames, look-alike thumbnails, comments and every rule capped below Stop today |
| Info, Not measured, Not checked | unchanged | Thông tin, Chưa đo, Chưa kiểm tra | |

**Low risk still means Needs fixing.** The report never presents a low-risk finding as safe or optional: it sits under "Needs fixing", in the fix list, with its fix. Low risk says how much evidence and calibration back the finding, not that it can be ignored.

The mapping is one to one with today's levels, so which findings are high risk follows the current thresholds and caps. The rule "only code rules may return Stop" becomes "only calibrated code rules may be High risk". Judgment items never carry a severity.

### 3. How the top of a report reads

- Headline: the result, then counts with high risk first: `Needs fixing · 1 high risk, 2 low risk`. With one kind only: `Needs fixing · 2 low risk`.
- Under it, one line `Fix first: <finding>` names the most serious finding (high before low, then the order the report already uses). The channel report gains this line; the draft report already leads with its first fix and uses the same wording.
- The fix list orders high risk before low risk, then as today.
- The share card shows the result and the counts, not a severity word on its own.
- "Fix first" stays as a phrase in the "Fix first:" line (vi: **Sửa trước:**) and the "Fix these first" list (vi: **Sửa những điều này trước**, as in #104). It is no longer a verdict.

### 4. Machine output

- JSON keeps every field name and the `level` and `result` values (`pass`, `review`/`warn`, `fail`/`block`, `info`, `skipped`), so scripts that read them do not change.
- The display strings change: `verdict` becomes `No flags`, `Needs fixing` or `Not enough data` (overall), and each check's `verdict` becomes `High risk`, `Low risk`, `Info`, `Not measured` or `Not checked`.
- New fields: `severity: "high" | "low"` on each fired check, and `counts: { high, low }` next to the overall result. Both are additive.
- `--exit-code` keeps its numbers: 0 No flags, 0 Not enough data (as today for an overall "Not measured"), 1 Needs fixing with only low risk, 2 Needs fixing with any high risk, 3 the run failed. Help text says it in the new words.
- Breaking for anyone matching the strings "Stop" or "Fix first" in JSON or Markdown. The release notes say so, and the version is a minor bump with a "Changed" note (the project is before 1.0).

### 5. Where it shows

CLI (Markdown, terminal lines), HTML reports, the MCP summary and inline view, the share card, `explain` (the "highest verdict" line becomes "highest severity"), the skills' presentation text, README, README.vi, PRD and ROADMAP. AGENTS.md and CONTRIBUTING.md get the same rename ("may return Stop" becomes "may be High risk").

## Rules that do not change

- How each rule is measured, its thresholds, its caps and its calibration label.
- No score, no prediction of monetization, no promise words in any language.
- English stays the default.

### Message catalog

`src/messages/en.ts` (on `main`) changes in step 2; `src/messages/vi.ts` (in #104, not yet merged) changes in step 3, so the Vietnamese report is translated once.

| Key | Change | en | vi |
|---|---|---|---|
| `verdict.fixFirst` | renamed to `verdict.needsFixing` | Needs fixing | Cần sửa |
| `verdict.stop` | removed | | |
| `verdict.notEnoughData` | new (overall only) | Not enough data | Chưa đủ dữ liệu |
| `severity.high` | new | High risk | Rủi ro cao |
| `severity.low` | new | Low risk | Rủi ro thấp |
| `result.counts` | new | {high} high risk, {low} low risk (each part only when above 0) | {high} rủi ro cao, {low} rủi ro thấp |
| `result.fixFirstLine` | new | Fix first: {finding} | Sửa trước: {finding} |
| `verdict.noFlags`, `verdict.notMeasured`, `verdict.notChecked`, `verdict.info` | unchanged | | |

Every text that says "Stop" as a verdict (help, `explain`, report sentences) is reworded in the same step; spec test 8 finds any left.

## Order of work

1. This spec (approval).
2. One pull request on `main`: the new display words, `severity` and `counts`, the "Fix first:" line on the channel report, the ordering, exit codes, docs. English snapshots are regenerated on purpose in this pull request and the diff is reviewed word by word.
3. Update #104 (Vietnamese catalog) and #105 (`--lang vi`) on top of it, with the Vietnamese words above.

## Tests

1. **Same findings.** For every golden case and example, the set of fired rules and their `level` values are byte-identical before and after. Only display strings and the new fields differ.
2. **Mapping.** Every check whose level is `fail` (or gate status `block`) has `severity: "high"`; every `review`/`warn` has `"low"`; nothing else has a severity.
3. **Only calibrated rules are high risk.** No judgment item and no rule capped below Stop today ever gets `severity: "high"` (the existing cap tests, renamed).
4. **Headline and order.** A fixture with one high and two low findings reads `Needs fixing · 1 high risk, 2 low risk`, its "Fix first:" line names the high-risk finding, and the fix list puts it first.
5. **Not enough data.** The existing "fewer than 5 videos" and "partial read with nothing fired" fixtures read "Not enough data"; a report with one rule not measured and nothing fired still reads "No flags".
6. **Exit codes.** `--exit-code` gives 0, 1, 2 for the three fixtures above, and 0 for the "Not enough data" fixtures, as today.
7. **Low risk is never framed as safe.** A report with only low-risk findings reads "Needs fixing", lists each in the fix list with its fix, and uses no promise word (the existing promise-word test runs on it).
8. **No "Stop" left.** No report string, help text or skill text uses "Stop" as a verdict.

## Not in scope

- Changing which rules are calibrated or which can be high risk.
- A third severity level.
