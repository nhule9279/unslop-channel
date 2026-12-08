# Report language: a Vietnamese report with `--lang vi`

Issue: #98.

Status: approved by the maintainer on 2026-12-08 in the project chat.

PRD: new requirement, proposed below as **R8. Report language**. Related: R7 (report redesign), 6.3 Surfaces, R6 (browser extension). No threshold or signal changes, so no calibration gate.

## Why

Many of the creators this tool is for are Vietnamese. Today every report (channel check, draft check, video gate; Markdown, HTML and the MCP view) is in English. A creator who reads English slowly gets the verdict but misses the reasons and fixes, which are the useful part. The README already has a Vietnamese version (`docs/readme/README.vi.md`); the report does not.

## Rules that do not change

- Language changes words only. Verdict, level, counts, shares, thresholds and which rules fire are identical in every language. A test proves it (see Tests).
- No machine translation at run time and no network call. Translations are written once, reviewed, and ship in the package.
- JSON field names, signal ids and enum values (`pass`, `warn`, `block`) stay English, so agents and scripts do not break. Only the human-readable strings inside JSON follow the language.
- English stays the default. Without `--lang`, JSON, Markdown and terminal output do not change. The HTML report and MCP view change on purpose: they gain the language switch (Decision 2).
- Policy wording stays careful: no promise that a channel will be monetized, in any language (CONTRIBUTING ground rule).

## Requirements

### 1. Where the option is set

| Surface | How |
|---|---|
| CLI | `--lang vi` on `check`, `check-draft`, `gate` and `explain`. Also `lang: vi` in the config file |
| MCP | optional `lang` argument (`"en"` or `"vi"`) on every tool that returns a report |
| Library | `lang` in the options of `auditChannel`, `draftReport` and the render functions |
| Extension | out of scope here; a follow-up issue for Grok can add a language switch to the side panel |

An unknown value is an error that names the supported languages. Supported at launch: `en`, `vi`.

### 2. How strings are kept

- A new module `src/i18n.ts` with one message catalog per language: `en` (the source) and `vi`. Each entry is a key and a template with named parameters, for example `script.repetition.reason: "{share} of the phrasing is shared with earlier scripts"`.
- Checks and gates stop building English sentences inline. They return a message `{ key, params }` in place of the finished sentence, and the report builder turns it into text in the chosen language before anything is returned or serialized. Keys and params never appear in the JSON output, so the JSON shape stays as it is today and test 4 holds after each step. For the HTML report and the MCP view, which need both languages, the builder renders the report once per language from the same measured result, and the page holds both renderings.
- The renderers (`report.ts`, `report-html.ts`, `report-draft-html.ts`, `mcp-app.ts`, `cli-output.ts`) look up the key in the chosen catalog. A missing Vietnamese entry falls back to English, never to an empty string.
- Numbers use the reader's format: `vi` writes `3,5%` and `1.200`. Dates are `07/12/2026` in `vi`.
- Fixed terms get one agreed translation, listed in a glossary at the top of the catalog: verdicts (No flags → Chưa thấy lỗi, Fix first → Cần sửa, Stop → Dừng lại, since replaced by the result wording of #107: Needs fixing → Cần sửa, Not enough data → Chưa đủ dữ liệu, High risk → Rủi ro cao, Low risk → Rủi ro thấp; see Decisions), rule names, calibration labels, policy names. YouTube's own policy names keep the English term in brackets the first time they appear, so a reader can search for them.
- Renderers stop comparing display strings (today `report.ts` colors a cell by testing `c === "Fix first"`). They test the level instead.

### 3. What is translated

Everything a person reads in the report: headings, verdict line, the three fixes and their evidence, every rule's result line, limits, notes, the genre line, the draft check's side notes and result sheet, `explain` text (how, basis, known false positives, calibration note).

Not translated: CLI and MCP error messages (CONTRIBUTING ground rule: English for code, docs, skills and error messages), quoted text from the user's own script, titles and comments (shown as written), channel and video names, URLs, signal ids.

### 4. Who writes the Vietnamese

Claude writes the first `vi` catalog. The maintainer reviews it, as a native speaker, before the pull request merges. The pull request includes the full `vi` catalog as a readable table (English | Vietnamese) so the review needs no code reading.

## Tests (written first)

1. **Same result in every language.** For every case in `golden/` and both `examples/`, the JSON from `--lang vi` equals the JSON from `--lang en` after removing the human-readable string fields. Verdict, level, counts and flags are byte-identical.
2. **Complete catalog.** Every key in `en` has a `vi` entry with the same named parameters. A missing entry fails the test (the run-time fallback is a safety net, not a plan).
3. **No leftover English.** Rendering the golden set with `--lang vi` and removing quoted user text, ids and URLs leaves no sentence from the `en` catalog. For HTML, this applies to the language shown, since the file holds every `en` string on purpose. An allowlist covers what stays English on purpose: enum values, signal ids, product and policy names, and the bracketed policy terms from section 2.
4. **Default unchanged.** JSON, Markdown and terminal output without `--lang` are byte-identical to today's for the golden set. Golden HTML is updated on purpose, in the same step that adds the switch.
5. **Number format.** `vi` renders `0.035` share as `3,5%` and `1200` as `1.200`.
6. **Bad value.** `--lang fr` exits with an English error that lists `en, vi`.
7. **No promise wording.** The `vi` catalog is checked against a short list of promise words (an tâm, đảm bảo, chắc chắn, an toàn tuyệt đối, cam kết), including the chosen verdict terms, the same way the English text is held to CONTRIBUTING. The maintainer's review also reads for this.
8. **Language switch.** The HTML from `--lang en` and `--lang vi` differs only in which language is shown first. Turning the switch shows every `vi` string from the catalog and hides the `en` ones, with no script and no network request.

## Steps (plan follows after approval)

1. `src/i18n.ts` with the `en` catalog and the lookup, and the tests above failing.
2. Move check and gate strings to keys, one area at a time (channel checks, draft gate, video gate, explain, CLI), with test 4 green after each.
3. Write the `vi` catalog and the review table.
4. Wire `--lang`, the MCP argument and the config key. Update README, `README.vi.md`, PRD and ROADMAP.

This is one issue but several pull requests: step 2 is a large mechanical change and should land before any Vietnamese text, so review stays readable.

## Proposed PRD entry

**R8. Report language.** The channel and draft reports can be read in Vietnamese with `--lang vi` (CLI, MCP, library). Language changes the words only; results are identical. Translations ship in the package, reviewed by a native speaker; no translation happens at run time. English stays the default. The HTML report and the MCP view carry both languages with a switch in the page.

## Decisions

1. **Verdict wording (maintainer, 2026-12-08).** No flags → **Chưa thấy lỗi**, Fix first → **Cần sửa**, Stop → **Dừng lại**. "Chưa thấy lỗi" says what was measured (nothing found yet) and makes no promise. The first proposal (Không có cờ / Cần sửa trước / Dừng) was rejected as not natural.
2. **Language switch in the HTML report (maintainer, 2026-12-08).** The HTML report holds both languages in one file and has a switch (EN | VI) at the top. `--lang` sets which language shows first. The switch only shows or hides text already in the file: no script loads anything, nothing leaves the machine, and the page still works as one self-contained file. The choice is not remembered between files. Markdown, JSON and the terminal output stay one language per run. The MCP view gets the same switch. The switch is CSS only: two radio inputs and `:checked` rules hide one language's blocks, so the page needs no script. Tested by test 8.
