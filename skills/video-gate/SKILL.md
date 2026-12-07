---
name: video-gate
description: Check a video draft (a folder, a script in any format, or an unlisted upload) so a faceless, AI avatar or AI-assisted channel does not publish repetitive, unsourced or reused content. One command, nothing to fill in. Use when a pitch, script or first cut exists, before upload, or when the user says "check this script", "is this video original enough", "run the gate".
license: Apache-2.0
---

# Video gate

Fixing a problem at the pitch costs minutes. Fixing it after the render costs the render. So check the draft as soon as there is something to check, and again when there is more: a script, then the cut.

Results are **No flags**, **Fix first**, **Stop** or **Not checked** (the `verdict` field). Never say "pass": "No flags" means none of the checked rules fired, not that the video is safe. They come from the `unslop-channel` engine, not from you. Never change a result. The channel owner still approves the video; the check does not replace that.

## 1. Run the check on what the user points at

Nothing needs to be filled in first. Use the MCP tool `check_video_draft` with `path` if it is available, otherwise:

```bash
npx -y unslop-channel check <folder | script file | unlisted video link> --format json
```

- A folder or a script file (`.md`, `.txt`, `.docx`, `.srt`, `.vtt`) is a draft check. A Google Doc works once downloaded as `.docx`. Files are read in place and never sent anywhere.
- A link to an unlisted YouTube video is compared with the channel's published videos: shared script, title template, look-alike thumbnail. It reads public pages only.
- The first line says which check ran and why. `--draft` or a bare `--channel` forces it.
- Pass `previousDir` (`--previous`) with the channel's earlier scripts when you have them: a script reused with the subject swapped is a Stop.
- Pass `channel` (`--channel @handle`) when you know the creator's channel: a local draft's outline is compared with the channel's recent videos (Fix first at most). The report also carries `ads`, the ads-on-this-video estimate. Report it in its own line, never as part of the result and never as a fix.

**Never ask the user questions to fill in inputs.** What the engine cannot determine comes back as `notes`. Pass `voice`, `presenter`, `footage` or `aiLabel` only when the user has already said them. A stated fact hides its note and lets the cut rules check it (`voice: cloned` with no recorded permission is a Stop).

**Competing videos.** Search for the topic with 3-5 keyword variants and look at the top results from the last two years. Pass the 1-3 closest as `vs` (`--vs <link>`), and only videos you actually opened; never invent a link. Judge a competitor from what is visible: the video itself, comments, likes relative to views. Never claim another channel's retention or revenue. Without `vs` and without an `idea`, the idea stage is Not checked, which is a correct outcome.

**Optional files.** If the folder has `pitch.yaml`, `sources.csv` or `manifest.yaml` (from `unslop-channel init`), they are used and win over what is inferred. Do not invent sources, licenses or approvals to clear a flag. The old one-stage commands (`check pitch|script|cut <folder>`) still work for CI.

## 2. Read the report

- `stages`: Idea, Script and Cut, each with a result or "Not checked" and what would let it run.
- `topFixes`: up to three, most serious first, each with evidence.
- `notes`: what the tool could not determine and what applies if it is true. A note never changes the result and is never a fix.
- `inputs.title`: the title used and where it came from.

## 3. Independent review of the judgment items

The report lists `judgments`: questions code cannot answer. The session that wrote the draft must not answer them, because the maker no longer sees their own mistakes.

- If you have subagents, start a fresh one. Give it only the draft, the report and [references/judgment-rubric.md](references/judgment-rubric.md). It reads and reports; it does not edit the draft.
- If you have no subagents, tell the user these items need a second pair of eyes, and answer them only if the user asks you to.
- The reviewer opens the sources it can. What it cannot open is recorded as "could not open", never assumed correct.

A judgment can turn "No flags" into "Fix first", never into "Stop": only rules checked by code do that.

Write the verdicts to `judgments.json` and run the check again with `judgmentsPath` (`--judgments judgments.json`) so the report includes them, labelled as judgment.

Draft and channel reports read the same way in JSON: `verdict` at the top, `topFixes`, and a `verdict` on every item (`checks` here, `signals` in a channel check).

## 4. Report and stop rule

Tell the user, in the language they are writing in:

1. The overall result and the line for each stage, including what was Not checked and why.
2. The fixes from `topFixes`, most serious first, each with its evidence.
3. The notes, as notes: things to confirm, not problems found.
4. Which checks were measured and which were judged.

On **Stop**: fix and run the check again before continuing. Do not continue production unless the channel owner explicitly decides to.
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
- No note was presented as a finding or a fix, and you asked the user no questions to fill in inputs.
