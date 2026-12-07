# Browser extension that runs the channel check

Status: approved by the maintainer on 2026-12-07.

Issue: #29. Depends on #26 (scoring core in its own package). PRD: R5 candidates; R3 architecture note ("the scoring core will be split into its own package so that the browser extension and the hosted version can reuse it"). There is no written PRD requirement for the extension yet: the section "Requirements proposed here" below is that requirement, and approving this spec adds it to the PRD as R6.

## Why

Creators who are not comfortable with a terminal get nothing from Unslop today (known gap 7 in the PRD). The hosted version (R4) will serve chat apps, but it is paid and is likely blocked from reading public captions from a server. An extension runs in the creator's own browser, on their own connection, so it can read the same public pages the CLI reads in no-key mode, for free, with nothing leaving the machine.

## Requirements proposed here (become PRD R6 on approval)

1. **What it does.** On a YouTube channel page or video page, a toolbar button opens a side panel with "Check this channel". The panel shows the same report as the CLI: verdict, policy-alignment score, three fixes with evidence, judgment items listed apart, the limits, and the genre line.
2. **Same engine, same result.** The extension bundles the published scoring core (#26) at a pinned version and shows that version in the report. Given the same snapshot, it must return the same verdict, score and fixes as `unslop-channel check --from` with the same version. It adds no check, threshold or wording of its own.
3. **Reads only public pages, from the user's browser.** Same sources as the CLI's no-key mode: feed, uploads playlist, the sampled videos' watch pages, preview frames, first page of comments, public captions. Requests are paced as in the CLI, stop at the first refusal and say so. No YouTube sign-in is used or required, and no request carries the user's cookies (fetches use `credentials: "omit"`).
4. **Optional API key.** A key can be pasted in the extension's options and is kept in the extension's local storage only. With a key, the official API is used as in the CLI.
5. **Nothing leaves the machine.** No server of ours, no account, no analytics, no telemetry, no remote code. Results and the cache stay in the extension's local storage; a "Clear data" button empties it.
6. **Read-only.** It never posts, edits, likes, comments or changes anything on YouTube, and never acts on the page the user is viewing beyond reading the channel reference from its URL: a channel id, a handle or a video id. Handles and video ids are resolved to a channel id the way the CLI's `parseChannelRef` and feed lookup do it, with a read-only public fetch (`credentials: "omit"`) like every other read.
7. **Permissions.** Host access to `www.youtube.com`, `i.ytimg.com` and `www.googleapis.com` only (the last only for the key mode), plus `storage` (and `sidePanel` on Chrome and Edge). Nothing for other sites, no `tabs`/`history`/`cookies`.
8. **Export.** "Download report" saves the Markdown or JSON report, the same formats as the CLI.
9. **Browsers.** Chrome, Edge and Firefox, all from the first version, with the same features and the same report.
10. **Distribution.** First loaded by hand (unpacked in Chrome and Edge, a temporary add-on in Firefox) from a zip attached to a GitHub release, with install steps in the README. Store listings (Chrome Web Store, Edge Add-ons, Firefox Add-ons) come only after the maintainer says it is stable; that step is its own issue.
11. **Not in the first version.** The video gate (pitch, script, cut) stays in the CLI, MCP server and skills. Transcripts from user files: not in the first version.

## How

- **Package.** A new folder `extension/` in this repository (the PRD keeps one repo). Manifest V3, built with the same TypeScript toolchain into `dist-extension/chromium/` and `dist-extension/firefox/`. One panel page serves all three browsers; only the manifest differs: Chrome and Edge open it with the `side_panel` key and `chrome.sidePanel`, Firefox with `sidebar_action` (Firefox has no `sidePanel` API). Calls go through a small wrapper so the rest of the code does not care which browser it runs in.
- **Engine.** Imports `unslop-core` (#26). The core must run in a browser: no `node:` imports. Today `node:` is used only in ingestion (`cache.ts`, `files.ts`, `image.ts`), config file loading, CLI and gate file reading; the core split must keep those out of the core. The checks, `phash.ts` (with `jpeg-js` and `@jsquash/webp`, both browser-capable) and `report.ts` move into the core.
- **Ingestion in the browser.** The public-page readers in `src/ingest/` take a fetcher already, so the extension passes a paced `fetch`. The cache interface gets a second backend over `chrome.storage.local` with the same keys and expiry rules as the machine cache. Captions: the extension can read the public caption track the page offers; where YouTube requires the signed-in player, the report says "not readable" as the CLI does. The extension never opens hidden tabs or drives the page.
- **Ownership.** Scoring core, cache rules and the browser-safe split (#26) are Claude's. The extension folder, UI, manifest, store listing and its docs are Grok's, per AGENTS.md.

## Highest verdict

Unchanged: the extension shows what the core returns. It cannot return a verdict on its own, and judgment items never block.

## False positives it must not produce

- A different result from the CLI for the same snapshot and version. A test runs the whole golden set and the calibration fixtures through the browser build (in a headless browser in CI) and compares with the Node results.
- A report that looks complete when YouTube refused part of the reads: the same limits lines as the CLI must appear. Without cookies some users (for example in the EU) may get the consent page instead of YouTube's data; that is shown as "not readable" in the limits, never read as an empty channel.

## Risks

- **Store review (later step).** The stores ask for a single purpose and minimal permissions; the purpose is "check your YouTube channel against published monetization policies". The listing must say it reads YouTube pages outside the official API when no key is set, as the README already does. Firefox Add-ons also reviews the bundled source, so the build must be reproducible from the repository.
- **Manual install friction.** Unpacked extensions show a developer-mode warning in Chrome and Edge, and a temporary Firefox add-on is removed when the browser restarts. Accepted for the test phase; the README says so.
- **YouTube Terms.** The same risk already accepted for the CLI's no-key mode (R3 table). The extension adds no new kind of request.
- **Being used on other people's channels.** Same as the CLI: the report is written for the owner; nothing is published.

## Order of work

1. #26: split the scoring core into a browser-safe package (Claude). Needs its own short spec.
2. Extension skeleton, side panel, paced fetcher, storage-backed cache, golden parity test in a headless browser (Grok).
3. Firefox build (sidebar manifest, wrapper), options page with API key, export, clear data, release zip and manual-install steps in the README (Grok).
4. Live run on a few public channels in all three browsers, comparing extension and CLI reports (Claude reviews).
5. Later, on the maintainer's word: store listings.

## Decided by the maintainer (2026-12-07)

1. Chrome, Edge and Firefox from the first version.
2. Manual install first; store listings only once it is stable.
