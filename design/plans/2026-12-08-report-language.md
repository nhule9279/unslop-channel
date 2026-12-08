# Plan: report language (`--lang vi`)

Spec: `design/specs/2026-12-08-report-language.md` (approved 2026-12-08). Issue: #98.

Five pull requests, in order. Each keeps `npm run typecheck`, `npm test`, `npm run build` and the golden set green. None changes a threshold or a signal, so none needs calibration.

## How the text reaches a check

The spec says checks return a message `{ key, params }` and the builder renders it. In code this is done by handing each check a translator built from the report language, `translator(lang).t(key, params)`, from `src/i18n.ts`. The check still returns finished strings, so `SignalResult`, `GateCheck` and the JSON shape do not change. Keys and params never reach the output (spec, section 2). Checks are pure and take no network input, so the HTML report and MCP view build the report once per language from the same fetched data and hold both renderings.

Two details the spec left open, settled here:

- `verdict`, `overall.verdict` and the stage verdicts in JSON are enum-like values that agents read (`"No flags"`, `"Fix first"`, `"Stop"`). They stay English in every language, like `level` and signal ids. Renderers translate them for display.
- Renderers never decide anything from display text. The one place that did (`markdownToHtml` colouring a table cell by `"Fix first"`) now matches the verdict words of every language.

## PR 1: base (this PR)

- `src/i18n.ts`: languages, `parseLang` (English error), the template format (`{name}`, `{n|one|other}` with `#`), number, percent and date formats, `translator` with English fallback, promise words per language. Catalogs start with the verdict words only.
- Tests, written first:
  - `test/report-snapshots.test.ts` (spec test 4): Markdown, JSON and HTML of every golden case, both example channels and both example drafts, saved in `test/fixtures/report-snapshots/`. Any change to a word fails the test. Regenerate on purpose with `UPDATE_SNAPSHOTS=1`.
  - `test/i18n.test.ts`: spec tests 2 (complete catalog, marked `todo` until PR 4), 5 (number format), 6 (bad value), 7 (promise words), plus template, fallback and cell colouring.

## PR 2: channel check strings

Move every string in `src/checks/`, `src/channel.ts`, `src/genre.ts`, `src/report.ts` (channel part) and `src/report-html.ts` to `en` keys. The snapshot test must stay green without regenerating: English output byte-identical.

## PR 3: draft check, video gate and explain

The same for `src/gate/`, `src/judgments.ts`, `src/report-draft-html.ts`, the gate and draft parts of `src/report.ts`, and `src/explain.ts`. Error messages stay English and stay out of the catalog. The snapshot test stays green.

## PR 4: Vietnamese catalog

- Write every `vi` entry. Remove the `todo` from spec test 2.
- Add spec test 3 (no leftover English in Vietnamese Markdown, with an allowlist for ids, enum values, product and policy names, and bracketed policy terms).
- Spec test 7 covers the full `vi` catalog.
- `design/translations/vi.md`: the whole catalog as a table (key | English | Vietnamese) for the maintainer's review. The PR merges only after that review.

## PR 5: switch it on

- `--lang` on `check`, `check-draft`, `gate` and `explain`; `lang` in the config file; `lang` on the MCP tools that return a report; `lang` in the library options.
- HTML report and MCP view: both languages in one file, CSS-only switch (two radio inputs `name="lang"`, the one for `--lang` carries `checked`; `:checked` rules hide the other language's blocks).
- Spec test 1 (JSON from `en` and `vi` equal after removing human-readable strings) and test 8 (the two HTML files differ only in which radio is `checked`; switching shows every `vi` block). Golden HTML snapshots regenerated on purpose in this PR.
- README, `README.vi.md`, PRD (R8 and 6.3), ROADMAP.
