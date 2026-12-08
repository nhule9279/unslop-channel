---
name: video-gate
description: Check a video draft (a folder, a script in any format, or an unlisted upload) so a faceless, AI avatar or AI-assisted channel does not publish repetitive, unsourced or reused content. One command, nothing to fill in. Use when a pitch, script or first cut exists, before upload, or when the user says "check this script", "is this video original enough", "run the gate".
license: Apache-2.0
---

# Video gate

Fixing a problem at the pitch costs minutes. Fixing it after the render costs the render. So check the draft as soon as there is something to check, and again when there is more: a script, then the cut.

Results are **No flags**, **Needs fixing** or **Not enough data** (the `verdict` field); each finding that fired is **High risk** or **Low risk** (`severity`, counted in `counts`), and a stage that could not run is **Not checked**. Low risk still needs fixing: never present it as safe or optional. Never say "pass": "No flags" means none of the checked rules fired, not that the video is safe. They come from the `unslop-channel` engine, not from you. Never change a result. The channel owner still approves the video; the check does not replace that.

## 1. Run the check on what the user points at

Nothing needs to be filled in first. Use the MCP tool `check_video_draft` with `path` if it is available, otherwise:

```bash
npx -y @udify-hq/unslop-channel check <folder | script file | unlisted video link> --format json
```

- A folder or a script file (`.md`, `.txt`, `.docx`, `.srt`, `.vtt`) is a draft check. A Google Doc works once downloaded as `.docx`. Files are read in place and never sent anywhere.
- A link to an unlisted YouTube video is compared with the channel's published videos: shared script, title template, look-alike thumbnail. It reads public pages only.
- The first line says which check ran and why. `--draft` or a bare `--channel` forces it.
- Pass `previousDir` (`--previous`) with the channel's earlier scripts when you have them: a script reused with the subject swapped is High risk.
- Pass `channel` (`--channel @handle`) when you know the creator's channel: a local draft's outline is compared with the channel's recent videos (Low risk at most). The report also carries `ads`, the ads-on-this-video estimate. Report it in its own line, never as part of the result and never as a fix. Without `vs`, the engine searches YouTube's public search page for the draft's title to find competing videos; pass `noSearch: true` when the user asks for no network requests beyond the draft.

**Never ask the user questions to fill in inputs.** What the engine cannot determine comes back as `notes`. Pass `voice`, `presenter`, `footage` or `aiLabel` only when the user has already said them. A stated fact hides its note and lets the cut rules check it (`voice: cloned` with no recorded permission is High risk).

**Competing videos.** Search for the topic with 3-5 keyword variants and look at the top results from the last two years. Pass the 1-3 closest as `vs` (`--vs <link>`), and only videos you actually opened; never invent a link. Judge a competitor from what is visible: the video itself, comments, likes relative to views. Never claim another channel's retention or revenue. Without `vs` and without an `idea`, the idea stage is Not checked, which is a correct outcome.

**Optional files.** If the folder has `pitch.yaml`, `sources.csv` or `manifest.yaml` (from `unslop-channel init`), they are used and win over what is inferred. Do not invent sources, licenses or approvals to clear a flag. The old one-stage commands (`check pitch|script|cut <folder>`) still work for CI.

## 2. Read the report

- `stages`: Idea, Script and Cut, each with a result or "Not checked" and what would let it run.
- `topFixes`: up to three, most serious first, each with evidence. A fix that points at a passage has `where`: its time in the script (`~` before a time means estimated at 150 words a minute) and, for shared phrasing, the earlier video or file it matches and the time there.
- `segments` and `marks`: the script in timed segments, and where each finding sits (shared passage, figure without a source, stock phrase, an opening new to the channel).
- `strengths`: what is the creator's own, measured. Only true items are listed; an empty list is a normal result.
- `notes`: what the tool could not determine and what applies if it is true. A note never changes the result and is never a fix.
- `history` (on a rerun of the same draft on this machine): `before` and `after` for the metrics that changed since the first check, and the fixes `fixed`, still `open` and `new` since the last check.
- `inputs.title`: the title used and where it came from.
- The tool also writes a full HTML report (the annotated script, or the result sheet on a rerun) and returns its path. Hosts with MCP Apps show a compact view inline.

## 3. Answer the 10 reviewer questions

The report lists `judgments`: questions code cannot answer. Answer them yourself, from the script and the report, using [references/judgment-rubric.md](references/judgment-rubric.md). Answers are shown labelled "Agent's judgment" and **never change the result**: not the verdict, not the fixes.

- If this session wrote the draft, the maker no longer sees their own mistakes: if you have subagents, give a fresh one only the draft, the report and the rubric to answer them; it reads and reports and does not edit the draft.
- Open the sources you can. What you cannot open is answered `review` with "could not open", never assumed correct. A question about the picture (frames, avatar, look) without the video in front of you is `review` with "needs the video".
- Each answer is `pass` (yes), `review` (unsure) or `fail` (no), with a one-line reason that quotes the script.

Pass them back with the MCP tool's `answers` argument (same path, same arguments) so the report includes them. That call shows the same check again; it is not a new check in the draft's history. Without MCP, write them to `judgments.json` and run the check again with `--judgments judgments.json`.

Draft and channel reports read the same way in JSON: `verdict` at the top, `topFixes`, and a `verdict` on every item (`checks` here, `signals` in a channel check).

## 4. Report and stop rule

Tell the user, in the language they are writing in:

1. On a rerun (`history`), start with what changed since the first check: the before and after, and the fixes done, still open and new.
2. The overall result and the line for each stage, including what was Not checked and why.
3. The fixes from `topFixes`, most serious first, each with its time in the script and the earlier video it matches. For each, suggest a rewrite in your own words: what this video has that the earlier one does not (a source, a detail, the creator's own angle). The tool writes no rewrite; never present yours as its output.
4. What is the creator's own (`strengths`), only as the engine measured it.
5. The notes, as notes: things to confirm, not problems found.
6. Your answers to the 10 questions, labelled as your judgment.
7. The path of the HTML report.

With any **High risk** finding: fix and run the check again before continuing. Do not continue production unless the channel owner explicitly decides to.
With **Low risk** findings only: list what to fix and let the owner decide the order. They still need fixing; never call them safe or optional.

Every fix must add real value (a source, a new angle, original footage, a disclosure). Never suggest rewording to evade AI detection. "No flags" is not a guarantee about monetization.

## Before you send the report

Check your reply against this list and fix it if any line fails:

- Every finding quotes what was counted: the videos, titles or lines, taken from the engine's output.
- No result was changed, softened or upgraded from what the engine returned.
- Nothing claims that AI made, or did not make, any video.
- The words "pass", "safe" and "guaranteed" do not appear.
- If the result is "No flags", you said so plainly and did not invent fixes to fill the page.
- Measured lines and judgment lines are labelled as such, and no answer of yours was presented as changing the result.
- No note was presented as a finding or a fix, and you asked the user no questions to fill in inputs.
