# Draft report: the annotated script on the first run, the result sheet on a rerun

Issue: #92.

Status: approved by the maintainer on 2026-12-07 in the project chat. Decision 1: answers never change the verdict. Decision 2: keep whatever the before and after needs, on this machine.

PRD: 6.2 Video gate; R7 (report redesign) for the shared look and the no-score rule. Related: the draft check spec (#84, `2026-12-07-check-draft.md`), the MCP Apps view (#76). No threshold or signal changes, so no calibration gate.

Mockups: project files `draft-report-proposal/v2/A-ban-bien-tap.png` (first run) and `C-phieu-ket-qua.png` (rerun). The share card in `v4/` is out of scope.

## Why

The draft report from #86 is a page of tables: a verdict, a checks table, five "If…" notes and ten questions marked "not answered". The maintainer's verdict: correct but no felt value. A creator about to publish wants to see that the tool read *their* script, where exactly to change it, and, after editing, that the edits worked. Everything below is measured by code; the change is in what is shown and where, plus two new measurements that already exist in a weaker form (where shared phrasing sits, where figures sit) and a local history of runs.

## Rules that do not change

- The tool asks the user nothing. Unknowns are notes; notes never change the verdict.
- No score, no 0-100, no "originality score". Shares and counts are shown as what they are ("3% of the phrasing is shared with earlier scripts").
- No AI detection. Nothing guesses whether text was written by a model.
- Only code-checked rules set the verdict. Stop comes only from the existing hard rules and measured checks.
- Nothing leaves the machine. The report is one self-contained HTML file.

## Requirements

### 1. Script segments with a time

The draft check keeps the script as an ordered list of segments `{ start: seconds, end: seconds, text, estimated: boolean }` instead of only flat text.

- From `.srt`, `.vtt` and YouTube captions: cue times, merged into segments of about 15 to 30 seconds at sentence ends. `estimated: false`.
- From `.md`, `.txt`, `.docx`: paragraphs (headings start a new segment), times estimated at 150 words a minute from the word count before each segment. `estimated: true`, and the report shows these as `~01:12`.
- `captionsToText` stays for the existing checks; a new `captionsToSegments` sits beside it in `src/ingest/files.ts` and the caption reader in `src/ingest/`.

### 2. Where findings sit in the script (measured)

Each mark points at a character range inside one segment. All marks come from existing rules or word lists; no new thresholds.

| Mark | Source | Shown as |
|---|---|---|
| Shared passage | The script repetition check's masked 5-word shingles that also occur in an earlier script, mapped back to token positions and merged into ranges of at least 12 words | Amber highlight. Side note: which earlier video or file, and the time or line there |
| Figure or date | `figuresIn`, per segment, when no source row or link covers that sentence | Dotted underline. Counted in one side note, never a fix |
| Stock phrase | The existing stock phrase list | Wavy underline. Note only |
| Opening | The first segment, compared with the first segment of each earlier script (same shingle method) | Green highlight when it shares nothing with any earlier opening |

The repetition check's verdict is unchanged: the marks only show where its shared phrasing is. Shared passages shorter than 12 words, and the policy-allowed intro and outro zone the check already ignores, are not marked.

### 3. First run: the annotated script

Order of the HTML page:

1. **Header.** Draft title (and "Unlisted draft" with the thumbnail when the input is a link), the date, what it was compared with ("40 earlier scripts of the channel", "6 newest titles and thumbnails"). A plain headline built from the verdict and the fixes: "No flags in this script", "1 passage to rewrite", "Stop: …". Beside it one bar: share of phrasing new to the channel against share shared, with the video it is shared with.
2. **Legend** for the four marks.
3. **The script**, segment by segment, with its time in the margin and the marks inline.
4. **Side column**, sticky on wide screens, below the script on narrow ones:
   - **What is yours** (measured only, each shown only when true): phrasing share new to the channel; opening unlike every earlier opening; title not on the channel's template; thumbnail unlike the 6 newest.
   - **Fixes**, up to three, each anchored to a time and linked to its segment, with the earlier video it matches.
   - **Notes**: figures without a source (count and the first few, "not required"), stock phrases, and the existing fixed notes (voice, presenter, footage, disclosure) written as short statements.
   - "Copy fix list" (Markdown tasks with times).
5. **10 questions for a reviewer.** Kept in the file (maintainer, 2026-12-07). Each shows its answer when one was given, labelled with who answered ("Agent's judgment", "Reviewer"), else "Not answered". In a terminal run they are unanswered, for someone who did not make the video. They never change the verdict (see Decision 1).
6. **How this was checked, and its limits.** Folded. Includes "times marked ~ are estimated at 150 words a minute".

The tool writes no rewrite suggestions of its own: code can say where and what it matches, not what to write. When the check runs through an agent, the `video-gate` skill tells the agent to suggest rewrites in the chat for each fix, and to answer the 10 questions.

### 4. Rerun: the result sheet on top

The draft check keeps a small local history per draft, in the existing cache directory (`--no-cache` turns it off, `--fresh` starts a new history):

- Key: the video id for an unlisted link; else the absolute path of the folder or script file.
- Stored per run: date, verdict, the metric set below, the fixes (id, title, time) and the note ids. The script text is not stored: nothing in the before and after needs it. At most 20 runs per draft.

When a previous run exists, the page opens with the result sheet, and the annotated script follows below it:

- Headline: "Nothing left to fix" when no fix remains, else "1 of 3 fixes left". Never "ready to publish" or anything that reads as a promise.
- **Before and after** for each metric that changed since the first run of this history: phrasing shared with earlier scripts, titles on the same template, thumbnails alike, figures with a source, stock phrases. Unchanged metrics are not shown.
- **Fixed since last time** (struck through), **still open**, and **new** fixes, each with its time.
- Run number and dates ("check 3, first checked 5 December").

### 5. Agents (JSON, MCP, MCP Apps)

- JSON adds `segments` (time, estimated, text), `marks` (segment index, range, kind, detail), `strengths` (ids and values) and, on a rerun, `history: { run, firstRun, before, after, fixed, open, new }`.
- `check_video_draft` accepts `answers: [{ id, verdict, note }]` for the 10 questions (the same shape as `--judgments`) and renders them labelled "Agent's judgment". The skill passes them after it has answered.
- The draft report is shown inline through MCP Apps like the channel report, using a compact fragment: header, fixes with times, what is yours, and on a rerun the before and after.
- The `video-gate` skill: present the fixes with times, give a rewrite suggestion per fix in its own words, answer the 10 questions and pass them back, and never call the result a pass or a guarantee.

### 6. Markdown and terminal

Markdown keeps the same order without interactivity: fixes with times and the matching earlier video, what is yours, notes, before and after on a rerun, the 10 questions, limits. Shared passages are quoted only up to 20 words each. The terminal summary adds one line on a rerun ("Since check 1: shared phrasing 41% → 3%, 2 of 2 fixes done").

## Decisions for the maintainer

1. **Can an answered reviewer question change the verdict?** Today a "fail" answer turns No flags into Fix first (never Stop). Recommendation: no. Answers are shown as judgment beside the measured result and never change it, the same as notes, so an agent's opinion cannot move a verdict the code set.
2. **History scope.** Recommendation: per draft as above, on this machine only, deleted with the cache. No cross-draft or channel-level history.

## Tests (written first)

- Segments: an `.srt` fixture gives real times; a `.md` fixture gives `~` times at 150 words a minute; a heading starts a segment.
- Shared passage: a fictional script with one 20-word passage copied from a fictional earlier script is marked at the right range, names the earlier script and its time; a 10-word overlap and a shared outro are not marked.
- Figures: a figure covered by a link in the same sentence is not underlined; one without is.
- Opening: an opening reused from an earlier script is not marked as new; a fresh one is.
- What is yours: shows only items that are true; nothing shows on a fully reused script.
- Rerun: two runs on a temp cache show before and after, struck fixes and the run number; `--no-cache` shows the first-run page; the history file contains no script text.
- Answers: `answers` render with their label and do not change the verdict (per Decision 1).
- HTML: self-contained, no network request, works at 360 px and in dark mode; golden draft cases keep their verdicts.

## What it must not do

- Upload the history, or store the script text in it.
- Show a score, a grade or a percentage labelled as originality or quality.
- Guess whether text is AI-written.
- Write rewrite text from code, or let an agent's answer set the verdict.
- Promise anything: no "ready to publish", "safe" or "approved".

## Order of work

1. Segments and marks in the engine, with tests (no output change yet).
2. First-run HTML and Markdown.
3. History and the result sheet.
4. JSON additions, `answers`, MCP Apps fragment, skill update.
5. README and PRD 6.2 update; live run on the maintainer's unlisted video.

Sharing (a before and after card) is noted on the roadmap and is not part of this work.
