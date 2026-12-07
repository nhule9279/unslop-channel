# Report redesign: findings first, no score, a report worth sharing

Issues: #74 (engine and output), #75 (HTML report, share card, auto-open, --deep), #76 (agents). PRD: new requirement R7, to be added to the PRD and the Notion page on approval. Related: R4 (hosted, now also home of the judgment questions), #29 and #66 (browser extension shows the same report), PR #69 (extension part 1, built on the current report), #71 (score near-still frames), #50 (viewer complaints on videos about AI), #21 (0.3.0 calibration).

Mockup (judgment section removed after the maintainer's decision), rendered from the real Kurzgesagt run and the fictional templated channel: https://claude.ai/artifact/2uXzsSLNBoauZ7mPw1jh1M. Approved by the maintainer on 2026-12-07, with the decision to drop the 0-100 score everywhere.

## Why

1. **The score does not mean what it looks like.** On 59 popularity-matched pairs of demonetized and monetized channels (0.3.0, 2026-12-07), the overall number did not tell them apart (29 worse / 26 better, sign test p 0.79, AUC 0.56). A large "89/100" on top of a report reads as a prediction. Only mass-production separated clearly (19 / 4, p 0.003); look-alike thumbnails were weak but pointed the right way; title templating, visual reuse, script repetition, expert persona and viewer complaints did not separate.
2. **The current report is a table of tables.** Verdict, score, five-column signal table, seven unanswered judgment questions, limits. Nothing is worth sharing, and the useful part (what to fix, in which videos) is not what the eye lands on.
3. **Judgment items read as homework.** Seven "not answered" rows on every channel, most with no reason to look. They move to the hosted version (see 4).

## What changes

### 1. No score anywhere a user or agent can see it

- `ChannelReport.overall.score`, `overall.scoreLabel` and `SignalResult.score` leave the public output: Markdown, HTML, JSON (`--format json`), the MCP `check_channel` result, the extension panel and the library's exported types.
- Inside the engine the 0-100 number stays, renamed `strength`, because levels come from it (`levelFromScore`) and fixes are ordered by it. It is not serialised. The calibration harness imports the engine and reads `strength` from the internal result (`auditChannelInternal`), so calibration tables like the one above keep working.
- `overall.worstSignal` stays (it names a rule, not a number).
- Per-signal `metrics` stay in JSON: they are counts and shares, which is what the report leads with anyway.
- Exit codes do not change: they already follow the verdict (0 No flags, 1 Fix first, 2 Stop with `--exit-code`; 3 run failed).
- This is a breaking change to the JSON and MCP output, so it ships in its own minor version (0.4.0), with a line in the release notes. The version bump is a separate release pull request, as always.
- Wording sweep: "score" in user-facing text becomes "result" or "finding". "Scores are computed by code" becomes "Results are computed by code". The rule that only code decides a result is unchanged.

### 2. Calibration label on every rule

Each measured rule carries one label, set in `src/config.ts` (`calibration: { [signalId]: label }`) and explained in `src/explain.ts`, with the date and pair count of the run it rests on:

| Label | Meaning | Rules today |
|---|---|---|
| Backed by calibration | Flags demonetized channels clearly more often than matched monetized ones | mass-production |
| Early signal | Points the right way, too few flags to be sure | look-alike thumbnails |
| Policy rule | A hard rule taken from the policy text, not a statistical signal | expert persona on sensitive topics |
| Not calibrated yet | Did not separate in the last run, or not measured yet | title templating, reused footage, script repetition, viewer complaints |
| Being calibrated | Reported only, not part of any result | still frames |

Labels change only in a calibration pull request that states the numbers. The report never shows AUC or p values; the limits section links to the calibration note.

### 3. Report layout (HTML, and the same order in Markdown)

1. **Verdict field.** Channel name, handle, date. The verdict as a sentence ("No flags on 7 measured rules", "Stop: 3 rules found a repeated formula") and the count of rules flagged. The field's colour follows the verdict: mint No flags, amber Fix first, coral Stop, grey Not measured.
2. **One row per rule.** Name, policy area, result (No flags, Fix first, Stop, Info) and calibration label. No bars, no numbers.
3. **What was read.** Videos listed, videos checked closely, scripts compared, comments read, run time, and whether an API key was used.
4. **Fix these first.** Up to three, as now, as a checklist the reader can tick (state kept in the browser's local storage for this file). Each names its videos with links. "Copy checklist" gives Markdown tasks. With nothing to fix: one line, plus the rule closest to a flag in plain words (for Kurzgesagt: 15 of 560 comments say the videos look made by AI).
5. **Share your result** (see 5).
6. **Every rule, with what was found.** The current signal summaries, with the result and calibration label.
7. **How this was checked, and its limits.** Folded. Same lines as today, minus the score lines, plus one calibration line.

The Markdown report keeps the same order without the interactive parts (no share card, no checkboxes). The terminal output is unchanged except as in 7.

The HTML is one self-contained file: system fonts, inline CSS and script, thumbnails embedded as small JPEG data URIs. Opening it makes no network request. It must work offline, from `file://`, in light and dark mode, and at 360 px wide.

### 4. Judgment items leave the local product

Maintainer decision, 2026-12-07: the seven channel judgment questions belong only to the planned hosted version (R4), where the service's AI answers them itself. The free local product (CLI, MCP server, extension, library output) keeps only what code measures.

- The channel report (Markdown, HTML, JSON, MCP) has no judgment section, no "not answered" rows and no limits line about them.
- `check --judgments` and the MCP `judgmentsPath` parameter of `check_channel` are removed. Passing `--judgments` to `check` fails with a one-line message that judgment answers are no longer part of the channel check. A judgment can therefore no longer move a channel result to Fix first.
- Code-detectable checks stay as they are, including the expert-persona hard rule and the title-promise hint, which becomes a line in the title templating finding when it fires.
- `CHANNEL_JUDGMENTS` (questions and rubrics) stays in the engine, unexported from the public types, so the hosted service can build on it. `ChannelReport.judgments` is removed from the public type.
- `skills/channel-check`: step 2 ("Answer the judgment items") and `references/judgment-rubric.md` are removed. The skill runs the check and explains measured results only.
- The video gate (`gate`, `skills/video-gate`) keeps its own judgment items for now: the decision was about the channel report. To confirm with the maintainer.
- PRD and ROADMAP: under R4 (hosted), add "Judgment questions answered by the service's AI, shown apart from measured results and never able to return Stop". No hosted work is part of this spec.

### 5. Share card

- A 1200 x 630 card drawn on a canvas in the HTML report, from the report's own data, saved as PNG by the reader's click. Nothing is uploaded.
- The reader picks what goes on it: channel name (else "My channel"), what was checked (videos, comments), each rule's result, what they are fixing next. All on by default.
- Always on the card, not removable: "Checked with Unslop, open source", the date and version, "Not YouTube data. Not affiliated with YouTube."
- Never on the card: a number out of 100, "safe", "monetized", "approved", a percentage chance, YouTube's logo or colours.
- "Copy post text" gives the same content as two or three lines of text with the repository link.

### 6. `--deep`

- Reads the transcript of every closely checked video (30 with the default sample) instead of `fetch.transcriptSample` (12). Same ingestion rules: captions only, the hidden temporary Chrome profile, no evasion, stop at the first refusal.
- On Kurzgesagt, 12 transcripts took about 19 seconds, so 30 should add about a minute. The terminal says so before it starts.
- Script repetition thresholds are not changed by `--deep`. Captions still stop at Fix first (#24).

### 7. Terminal and auto-open

- After every check the terminal prints one summary line: the verdict, rules flagged, and the path of the report.
- When stdout is a terminal and neither `--format` nor `--out` is given, the check writes `unslop-<handle>-<YYYY-MM-DD>.html` in the current folder, prints the summary line, and opens the file in the default browser (`open`, `xdg-open` or `start`). `--no-open` skips opening. Piped output and explicit `--format` or `--out` behave as today, so scripts see no change. Approved by the maintainer on 2026-12-07.

### 8. Still frames

- The share of a video that shows the same picture as the moment before (`visual-reuse.meanStillShare`, already measured) becomes its own Info row, "Still frames", labelled "Being calibrated". It never changes a result. Scoring it is #71.

### 9. In an agent (MCP server and skill)

The maintainer asked that the agent path feel as good as the HTML report. Most creators will meet Unslop inside Claude, ChatGPT, Codex or an editor, not in a terminal.

- **Inline report (MCP Apps).** `check_channel` declares a UI resource (`ui://unslop/report`) under the MCP Apps extension, which Claude, ChatGPT, VS Code and Goose render inline. The resource is the same HTML renderer as the file report, in a compact layout: verdict field, one row per rule, the fixes. Its buttons call back into the local server: "Open full report" (opens the HTML file in the browser), "Save share card" (the server writes the PNG next to the report and returns the path), "Copy checklist". Nothing leaves the machine; the server is still local.
- **Hosts without MCP Apps** get the same content as text: the tool result starts with a structured summary and the report path.
- **Structured result.** `check_channel` returns, besides the full report: `summary` with `verdict`, `rulesMeasured`, `rulesFlagged`, `flagged[]` (rule, result, calibration label, up to three evidence videos with links), `fixes[]` (checklist lines), `read` (what was read), and `reportPath` (the HTML file written for this run, in the current folder or the OS temp folder when the folder is not writable). Agents read the summary first and do not have to parse Markdown.
- **The skill tells the agent how to present it.** `skills/channel-check/SKILL.md` gets a presentation section: lead with the verdict in one sentence and the count of rules flagged; then the fixes in order, each naming its first evidence video; say which findings are backed by calibration and which are not; never quote a number out of 100 or predict monetization; then offer, in one line, the full report, the share card, or a plan for the next uploads. Where the host can show an inline app or an artifact, show the report there instead of repeating it as text.
- **Example** (fictional channel, as in the mockup's agent section):

  > **3 of 4 rules flagged.** The pattern is one outline reused with the planet swapped. In order:
  > 1. **Script repetition**: write each script from its own research. Start with "Top 7 Facts About Venus" and "Top 10 Facts About Mars", which share all of their masked phrasing.
  > 2. **Title templating**: give each video its own question or claim.
  > 3. **Mass-production patterns**: space uploads out; three went up four minutes apart.
  >
  > Only mass-production is backed by calibration so far, so treat the other two as strong hints. Want the full report, the share card, or a plan for your next three uploads?

- Tests: the MCP tool result carries `summary` and `reportPath`; the UI resource is the core renderer's output; the server's save-card tool writes only inside the report's folder.

## Surfaces to update in the same release

- `src/mcp.ts` also: UI resource, `summary`, `reportPath`, save-card tool (see 9).
- `src/types.ts`, `src/channel.ts`, `src/report.ts` (new HTML renderer in the core so the CLI and the extension render the same thing), `src/judgments.ts` (kept, no longer in channel output), `src/config.ts`, `src/explain.ts`, `src/cli.ts`, `src/mcp.ts` (tool description: no "scores"), `src/text.ts` (`levelFromScore` reads `strength`).
- `skills/channel-check/SKILL.md`: drop "Never invent or adjust a score" in favour of "never invent or change a result"; drop the judgment step (see 4).
- README, `docs/PRD.md`, `ROADMAP.md`, `assets/hero.png` (regenerated from the new HTML report of the fictional channel). `docs/readme/README.vi.md` is Grok's: an `agent:grok` issue after this merges.
- Browser extension (#29 spec, #66, PR #69): the spec's "verdict, policy-alignment score" becomes "the same report as the CLI"; the panel renders the core's HTML renderer instead of its own layout; the parity test compares output without a score; "Download report" can also save the share card. PR #69 should not merge on the old report: either it rebases after this lands, or it merges first and the panel switch is a small follow-up. The maintainer decides; this spec recommends merging #69 first (it is about ingestion and permissions, not layout) and switching the panel in #67.

## What it must not do

- Show or return a 0-100 number, a probability, or any wording that predicts monetization.
- Let a checkbox or the share card change the verdict.
- Make a network request when the report is opened.
- Put anything on the share card that the reader did not choose, or remove the not-YouTube line.
- Hide a rule because it passed: every measured rule keeps its row.

## Tests

- JSON, MCP and Markdown output of the golden set and examples contain no `score` key, no "/100" and no "alignment".
- Verdicts and fixes of the golden set and examples are unchanged (same verdict, same fix order).
- HTML report: one file, no `http` in `src` or `href` except video links and the repository link; the verdict field class follows the verdict.
- Channel output of the golden set has no `judgments` key and no judgment text; `check --judgments` exits 3 with the message; the gate's judgments still work.
- Share card text never contains the words listed under 5.
- CLI: auto-open is skipped when stdout is not a terminal, with `--no-open`, `--format` or `--out` (opener is injected, so the test does not open a browser).
- `--deep` asks the transcript reader for every closely checked video (fake reader).

## Calibration gate

No threshold or signal computation changes, so no re-run is needed for the result. The calibration harness is updated to read `strength` from the internal result, and one run on the matched pairs confirms the same flag counts before and after.
