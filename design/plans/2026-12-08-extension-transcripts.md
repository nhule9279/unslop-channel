# Plan: extension transcripts from a background tab

Spec: `design/specs/2026-12-08-extension-transcripts.md` (approved and merged in PR 128). Issue #127.

Each step names the test that proves it. Tests are written first.

1. **Split the page-side code out of the Chrome reader.**
   - `src/ingest/transcript-panel.ts` holds `pressShowTranscript`, `readPanel` and `NO_BUTTON`. These are DOM-only and import nothing. The CLI's Playwright reader and the extension's content script both use them.
   - `openBrowser` stays in `transcripts.ts`. The extension build aliases `playwright-core` to a stub (`extension/no-playwright.ts`), so the panel bundle never contains or loads it.
   - Test: the existing transcript tests still pass. A build-output test checks that the panel bundle has no `import("playwright-core")` and no bundled playwright-core.
2. **Options in `attachFetchedTranscripts` for a one-tab reader.**
   - `workers` (default 3) sets how many pages are read at once.
   - `retryEmpty` (default true) controls the one retry of an empty read.
   - `stopOnRefusal` (default false) stops at the first consent or verification answer.
   - `browserNote` sets the label in the note.
   - Tests in `test/transcripts.test.ts`: with `workers: 1, retryEmpty: false, stopOnRefusal: true`, a fake reader is asked once per video, one at a time. A consent reason stops the rest, which are counted as not read. A missing reply is counted as not read, never as "no captions".
3. **Content script answers `unslop-transcript`** (`extension/transcript-page-core.ts`, wired into `page-relay.ts`).
   - It answers only this extension, and only on a `www.youtube.com/watch` page.
   - It pauses the video, waits up to 12 s for the button, reads the panel, and answers `{ rows }` or `{ reason }`. A page that never gets ready is not read, never "no captions".
   - Tests use a fake DOM with fictional text. With a panel, it answers the cues. With no button, it answers `NO_BUTTON`. A message from another sender or on a non-watch page gets no answer.
4. **Panel-side tab reader** (`extension/transcript-tab.ts`).
   - `openTabReader(api, { gapMs, timeoutMs, isCurrent })` returns a `BrowserReader`.
   - Each read creates an inactive, muted tab, polls `tabs.get` until `status: "complete"` and checks that the URL is still a watch page. It sends the message with a timeout and always removes the tab.
   - Tests with a fake `ExtensionApi`:
     - the tab is closed on success, on timeout, on a failed message and on a stale run;
     - a missing or consent URL gives a refusal reason;
     - reads are at least `gapMs` apart.
5. **Wire it into the panel.**
   - After `fetchChannel`, `panel.ts` calls `attachFetchedTranscripts` with the tab reader, the progress line and the run guard.
   - `browser.ts` adds `tabs.create`, `tabs.update`, `tabs.get` and `tabs.remove` to `ExtensionApi`.
   - Manifest test: `tabs` and `scripting` stay forbidden.
6. **Disclosure.** The options page and README carry the one-line note from the spec (signed-in session, watch history).
7. **Verify.** `npm run typecheck`, `npm test`, `npm run build`, `npm run build:extension` and the example CLI command.
8. **Live run** on the maintainer's Mac: a signed-out pass and a signed-in pass on 8 public videos, with aggregate counts only, before the code goes to review.
