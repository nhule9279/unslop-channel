# Plan: report for creators

Spec: [design/specs/2026-12-09-report-for-creators.md](../specs/2026-12-09-report-for-creators.md). Issue #148.

Each step starts with a failing test.

1. **`skipReason`.** Add `SkipReason` to `src/types.ts` and set it in every skip path in `src/checks/`. Test: one fictional snapshot per path gives the expected code; measured signals have none (`test/skip-reason.test.ts`).
2. **Catalog.** New keys (`chip.*`, `trust.*`, `skip.*`, `panel.checkAgain`, `panel.sinceLast`, `html.howWeCheck`, `report.col.check|status|saw`) and the new rule names in `en.ts` and `vi.ts`, `explain.<id>.title` included. Tests: catalog parity (existing), promise-word scan, names.
3. **Shared helpers** in `src/creator-view.ts`: `chipText(level)`, `trustNote(signal)`, `skipText(signal)`, `sortForCreators(signals)`. Unit tests for each table row of spec 2, 3 and 5.
4. **HTML report.** Rules box and every-check table use the chip and trust note, no calibration text; the table moves up after the fixes; footer link. Tests in `test/report-html.test.ts`; snapshots updated on purpose.
5. **Panel.** Same in `extension/panel-view.ts`; stacked rows; Check again button on skipped rows wired in `panel.ts`; since-last line from the stored report. Tests in `test/extension-panel-view.test.ts`.
6. **Same result.** Golden cases: `level`, `severity`, `counts`, `overall` unchanged (existing golden test plus a field snapshot).
7. **Docs.** README, README.vi, PRD R6/R7, ROADMAP; then Notion.
