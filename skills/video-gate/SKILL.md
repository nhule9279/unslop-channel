---
name: video-gate
description: Gate one video at three production stages (pitch, finished script, first cut) so a faceless, AI avatar or AI-assisted channel does not publish repetitive, unsourced or reused content. Use when a pitch is drafted, when a script is finished, when the first cut or style frame and voice sample exist, before upload, or when the user says "check this script", "is this video original enough", "run the gate".
license: Apache-2.0
---

# Video gate

Fixing a problem at the pitch costs minutes. Fixing it after the render costs the render. So the gate runs three times, each at the stage where its question can actually be answered:

| Stage | Question | Reads |
|---|---|---|
| `pitch` | Is the topic worth making? | `pitch.yaml` |
| `script` | Is the content real and clean? | `script.md`, `sources.csv` |
| `cut` | Does it look and sound like this channel, and is it clean to publish? | `manifest.yaml` |

Results are **No flags**, **Fix first** or **Stop** (the `verdict` field). Never say "pass": "No flags" means none of the checked rules fired, not that the video is safe. They come from the `unslop-channel` engine, not from you. Never change a result. The channel owner still approves every stage; the gate does not replace that.

## 1. Set up the draft folder (once per video)

```bash
npx -y github:nhule9279/unslop-channel init drafts/<video-name>
```

This writes commented templates. If the package is not on npm yet, replace `unslop-channel` with `github:nhule9279/unslop-channel`. Channel-wide settings (word range, extra banned phrases, thresholds) go in `unslop.config.yaml` at the project root; the channel's file overrides every default.

Fill the files from what really exists. Do not invent competitor links, sources, licenses or approvals to clear a flag. An empty field that produces a warning is the correct outcome.

## 2. Run the stage

Use the MCP tool `check_video_draft` if it is available, otherwise:

```bash
npx -y github:nhule9279/unslop-channel check pitch  drafts/<video-name> --format json
npx -y github:nhule9279/unslop-channel check script drafts/<video-name> --previous <folder-of-earlier-scripts> --format json
npx -y github:nhule9279/unslop-channel check cut    drafts/<video-name> --format json
```

No network or API key is needed.

**Pitch.** Before running, search for the topic with 3-5 keyword variants, look at the top ~20 results from the last two years, and list the 1-3 closest videos in `pitch.yaml`. Judge a competitor from what is visible: the video itself, comments, likes relative to views. Never claim another channel's retention or revenue.

**Script.** `sources.csv` has one row per fact: `claim, source, url, tier, status, quote`. `status` is `full-text` only if the full text was read, otherwise `summary-only`. `quote` is the source's original wording, which lets the engine catch a script that reads a source out near-verbatim.

**Cut.** `manifest.yaml` records the voice, the look, who presents on screen, where each segment of footage comes from, and the disclosure settings. If the presenter is an AI avatar, set `presenter.kind: ai-avatar` and say whose face it is (`likenessOf: none`, `self` or `real-person`). An avatar is not a finding by itself; borrowing a real person's face without recorded permission and disclosure is.

## 3. Independent review of the judgment items

The report lists `judgments`: questions code cannot answer. The session that wrote the draft must not answer them, because the maker no longer sees their own mistakes.

- If you have subagents, start a fresh one. Give it only the draft folder, the gate report and [references/judgment-rubric.md](references/judgment-rubric.md). It reads and reports; it does not edit the draft.
- If you have no subagents, tell the user these items need a second pair of eyes, and answer them only if the user asks you to.
- The reviewer opens the sources it can. What it cannot open is recorded as "could not open", never assumed correct.

A judgment can turn "No flags" into "Fix first", never into "Stop": only rules checked by code do that.

Write the verdicts to `judgments.json` and run the stage again with `--judgments drafts/<video-name>/judgments.json` so the report includes them, labelled as judgment.

Both report types read the same way in JSON: `verdict` at the top, `topFixes`, `judgments`, and a `verdict` on every item (`checks` here, `signals` in a channel check).

## 4. Report and stop rule

Tell the user, in the language they are writing in:

1. The result for this stage.
2. The fixes from `topFixes`, most serious first, each with its evidence.
3. Which checks were measured and which were judged.

On **Stop**: fix and run the stage again before moving to the next stage. Do not continue production unless the channel owner explicitly decides to.
On **Fix first**: list what to fix and let the owner decide.

Every fix must add real value (a source, a new angle, original footage, a disclosure). Never suggest rewording to evade AI detection. "No flags" is not a guarantee about monetization.

## Before you send the report

Check your reply against this list and fix it if any line fails:

- Every finding quotes what was counted: the videos, titles or lines, taken from the engine's output.
- No result was changed, softened or upgraded from what the engine returned.
- Nothing claims that AI made, or did not make, any video.
- The words "pass", "safe" and "guaranteed" do not appear.
- If the result is "No flags", you said so plainly and did not invent fixes to fill the page.
- Measured lines and judgment lines are labelled as such.
