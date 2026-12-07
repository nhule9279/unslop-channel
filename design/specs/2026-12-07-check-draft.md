# One command for channels and drafts: `check` detects a draft

Issue: #84.

Status: approved by the maintainer on 2026-12-07 (round 1, with the unlisted-link input). Round 1 of 3 in the proposal "Kiểm tra video nháp không cần điền form" (Claude Doc).

PRD: 6.2 Video gate. Related: report redesign spec (one report, verdict + fixes, no 0-100), still-frames spec (#71), core split (#26). Changes how the gate is run and how missing inputs are treated; no threshold changes, so no calibration gate. Round 2 (reading the local video file with ffmpeg) gets its own spec.

## Why

Today a creator must know four commands (`init`, `check pitch|script|cut`), fill three YAML files (about 25 fields), and write the script as Markdown. Most creators have a script in Word or Google Docs and a video exported from an editor. Without an agent, most stop at `init`. The maintainer decided on 2026-12-07: **the tool never asks the user anything.** What it cannot determine is shown as a note in the report.

## Requirements

1. **One command, no new name.** `unslop-channel check <target>` already checks channels. It now also checks drafts, and decides which from the target (decided by the maintainer on 2026-12-07; no separate `check`):

   | Target | Runs |
   |---|---|
   | `@handle`, `UC…` id, channel URL | channel check, as today |
   | a local folder or file that exists | draft check |
   | a video link whose watch page says it is unlisted | draft check (section 5) |
   | a public video link | channel check of its channel, as today |
   | a private or unreadable video link | stops with "not readable", nothing else is tried |
   | `pitch`, `script`, `cut` followed by a folder | that one stage, as today |

   `--draft` and `--channel` force the choice. The first line of output always says which check ran and why ("Draft check: ./mars-video is a folder"). A draft check runs every stage that has enough input and reports the others as "Not checked yet" with what would let them run.
2. **Any script format.** `.md`, `.txt`, `.docx`, `.srt`, `.vtt`. Google Docs works when downloaded as `.docx` (the README says so). `.docx` is read with a small pure-JS reader (zip + `word/document.xml` text), no native dependency. Captions go through the existing `captionsToText`.
3. **No form.** `pitch.yaml`, `sources.csv`, `manifest.yaml` and a new single `draft.yaml` are read when present (explicit input wins), but none is required. `init` and `check pitch|script|cut` keep working unchanged.
4. **Inferred inputs, shown to the user.**
   - Title: `--title`, else the first heading or first line of the script, else the file or folder name. Printed as "title: … (from the script; change with --title)".
   - Idea: `--idea`, else not inferred (an inferred idea would be the tool grading its own guess). `pitch.idea` becomes Not checked with a note.
   - Sources: when there is no source table, every `http(s)` link in the script becomes a source row (claim = the sentence or line holding it, url, status unknown, no quote).
   - Competitors: `--vs <link>` (repeatable), else none.
5. **Unlisted YouTube link.** For a `youtube.com/watch` or `youtu.be` link, read the public watch page with the existing readers (no sign-in, no cookies, paced, stop at first refusal): title, description, thumbnail hash, preview-frame hashes, captions when available. Captions become the script. The draft is compared with the channel's published sample (script repetition, title template, look-alike thumbnail) using the existing channel checks on a snapshot that includes the draft. A private video or a refusal is reported as "not readable", never retried another way.
6. **Never asks.** No prompt in any mode, so it runs the same in a terminal, CI and agents. `--no-input` is not needed.
7. **Notes instead of questions.** A new report section, `notes`, lists what the tool could not determine and what applies if it is true. Notes never change the verdict, never count as fixes, and are hidden when the user has declared the fact (flags or config). Fixed wording, from `src/gate/notes.ts`:
   - voice: "If the voice is an AI clone of a real person, you need that person's permission, and YouTube's altered or synthetic content label must be on."
   - presenter: "If an AI avatar shows a real person's face, you need that person's permission and the label."
   - footage: "If you use outside footage, keep its license, and add your own narration, commentary or editing to it."
   - sources (only when the script has no links and no table): "No sources were found in the script. Sources are not required. For videos about real events, science or history, they are the easiest evidence of your own research; if the script has 5 or more figures or dates, the note says how many." The count reuses `figuresIn`.
   - disclosure: "If the video shows realistic people, places or events that did not happen, turn on the altered or synthetic content label."
   - Optional declaration, never required: `--voice human|ai|cloned`, `--presenter none|self|ai-avatar|real-person`, `--footage none|stock|third-party`, `--ai-label on|off`, or the same keys under `draft:` in `unslop.config.yaml` (channel-wide). Declared values feed the existing cut rules exactly as `manifest.yaml` does today.
8. **Missing input is never a Stop.** In a draft check, a check whose input was neither given nor inferred returns `skipped` ("Not checked") with a note, not `block`:
   - `pitch.idea`, `pitch.competitors`, `pitch.advantage`, `pitch.swap-test` when there is no idea / no `--vs` / no pitch file.
   - `script.sources` when the script has no links and no table: Not checked, with a note. YouTube's policies do not require sources, and many formats (stories, commentary, music, reactions) need none.
   - `script.sources.verified` and the verbatim-quote check when sources were inferred: Not checked (no status, no quotes).
   - every `cut.*` rule that depends on an undeclared fact: Not checked, with its note.
   The old stage commands keep today's behaviour (missing input blocks), so CI users who rely on it are not affected.
9. **Stop still comes only from measured rules and hard rules on stated facts.** With inferred input the reachable Stops are: script repetition against `--previous` or the channel sample, near-verbatim reading of a quoted source (only when a table with quotes exists), the expert-persona hard rule, and declared facts that break a hard rule (for example `--voice cloned` without permission).
10. **One report.** Overall verdict = worst of the stages that ran. Then up to three fixes with evidence, a line per stage (Idea / Script / Cut: verdict or Not checked yet), the notes, the judgment items (10, unchanged) as "needs a second pair of eyes", and the limits. Formats: terminal, Markdown, JSON, HTML (auto-opens, per the redesign). Exit code 0/1/2 as today.
11. **Agent path.** MCP `check_video_draft` gains `path` (folder, file or link), `title`, `vs`, `previousDir` and the declaration fields; `stage` becomes optional (omitted = draft check). The `video-gate` skill becomes: run check on what the user points at; search for 1-3 competing videos and pass them as `vs` (only videos actually opened; never invent one); run the independent judgment review as today; show the report. The skill never asks the user the cut questions either; it may pass declarations only when the user already said them.
12. **Privacy.** Local files are read in place and never sent anywhere. The link path reads public YouTube pages from the user's machine, the same accepted risk as no-key mode. Only frame and thumbnail hashes are cached, never pictures.

## JSON shape (additions)

```json
{
  "type": "video-draft",
  "verdict": "fix-first",
  "inputs": { "script": "mars-script.docx", "video": null, "link": null, "title": { "value": "Why Mars lost its magnetic field", "from": "script" } },
  "stages": [ { "stage": "pitch", "verdict": "not-checked", "reason": "no idea or competing videos given" }, { "stage": "script", "verdict": "fix-first" }, { "stage": "cut", "verdict": "not-checked", "reason": "no video yet" } ],
  "notes": [ { "id": "note.voice", "text": "If the voice is an AI clone ..." } ]
}
```

`topFixes`, `checks`, `judgments`, `limits` keep their current shape.

## Tests (written first)

Fictional fixtures only.

1. Folder with `script.docx` only → title from the first line; script stage runs; pitch and cut Not checked; no Stop from missing pitch fields; exit 0 or 1, never 2.
2. Same script as `.txt`, `.md`, `.srt` → identical checks and verdict.
3. Script with 6 links, no table → 6 inferred source rows; `script.sources.verified` and verbatim check Not checked.
4. Script with no links and no table → `script.sources` Not checked, the sources note present, verdict unchanged by it. A story script with no figures → the note has no figure count.
5. Script that repeats a file in `--previous` with the subject swapped → Stop, as today.
6. No declarations → four notes present, verdict unchanged by them. `--voice ai --presenter none --footage stock --ai-label on` → voice, presenter, footage and disclosure notes hidden.
7. `--voice cloned` with no permission → Stop via the existing `cut.voice-clone` rule.
8. Existing `pitch.yaml` + `sources.csv` + `manifest.yaml` folder → the draft check gives the same checks as the three stage commands, except missing-input checks (requirement 8).
9. Target detection: `@handle`, `UC…`, channel URL and a public video link run the channel check exactly as today (existing channel tests unchanged); an existing folder or file runs the draft check; `--draft` and `--channel` override; the first output line names the check and the reason.
10. Link path with a recorded watch page of an unlisted fictional video and a fictional channel snapshot whose published script is the same outline → Stop for script repetition; a recorded refusal → "not readable", no retry.
11. Golden set: every allowed example, run as a draft check, comes back No flags or Not checked; never Fix first from a note.
12. No prompt is ever written to stdin/stdout in any mode (test runs with a closed stdin).

## What it must not do

- Ask the user anything.
- Turn a note into a fix or a verdict.
- Guess whether AI made the voice, face or footage.
- Infer the idea or the competitors and then grade them.
- Upload anything, or use the user's YouTube sign-in.

## Order of work

1. `.docx` reader and format support in the script loader (tests 2).
2. `check` runner: input discovery, inference, not-checked semantics, notes (tests 1, 3-9, 11, 12).
3. Report: stage lines and notes in all formats, after the redesign lands (or a minimal version before it).
4. Link path (test 10).
5. MCP and skill changes; README and README.vi sections rewritten around one command.
