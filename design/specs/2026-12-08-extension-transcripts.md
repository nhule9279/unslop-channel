# Extension: read transcripts from the video page in a background tab

Issue: #127. Follows #123 (PR 126) and the relay in #116 (PR 120).

Status: draft for the maintainer's approval. The maintainer chose this route on 2026-12-08 in the project chat ("Yes, write the spec").

PRD: R3 (transcripts and repeated scripts) and R6 (browser extension). The script-repetition signal, its thresholds and its scoring do not change, so there is no calibration gate. The R6 rule "no cookies sent" needs one exception, stated below. The PRD is edited in the docs step after the code merges.

## Why

The extension reads no transcripts, so script repetition, the strongest signal, is never measured there, and since #123 a clean check reads "Not enough data: no transcripts to compare".

A direct read does not work. In the #127 test (Chrome 158, fresh profile, no cookies, sent from a youtube.com page), all 8 public videos had caption tracks marked `exp=xpe`, and `youtubei/v1/get_transcript` answered HTTP 400 "Precondition check failed." 8 times out of 8. Other projects report the same 400 even when signed in, and say only YouTube's own player code can meet the check ([yt_summary #6](https://github.com/stefanmarkovic/yt_summary/pull/6), [youtube-transcript-minimal #1](https://github.com/BradGroux/youtube-transcript-minimal/issues/1)). The route that still works, there and in our CLI (`src/ingest/transcripts.ts`), is to open the video page, press "Show transcript" and read the panel. YouTube's own code then makes the request.

## What changes

For the sampled videos only (about 12, the same sample as `fetch.transcriptSample`), the extension opens each public watch page in a background tab and reads the transcript panel there, one tab at a time. It closes each tab when done.

1. `extension/transcript-tab.ts` (panel side):
   - Opens `https://www.youtube.com/watch?v=<id>&hl=en` with `tabs.create({ url, active: false })`. The tab never takes focus.
   - Mutes the tab right away with `tabs.update(id, { muted: true })`, which needs no permission.
   - Waits for the tab to finish loading, then checks that the tab's URL is still a `www.youtube.com/watch` page. A consent or verification redirect (for example `consent.youtube.com`, outside `host_permissions`, where the URL may read as missing) stops the transcript reads, as a refusal does. A missing or non-matching URL always counts as a stop, never as a page to read.
   - Sends `{ type: "unslop-transcript" }` with `tabs.sendMessage` and waits at most 20 s for the answer.
   - Closes the tab with `tabs.remove` in a `finally` block, so the tab is closed even when the read fails or the check is stopped.
2. `extension/page-relay.ts` (content script, already declared for `https://www.youtube.com/*`) answers `unslop-transcript` only when the sender is this extension and the tab's own page is a watch page. It:
   - presses the page's "Show transcript" button, using the same steps as the CLI's `pressShowTranscript`, moved to a shared module;
   - pauses the video first, so a background tab never plays sound or wastes bandwidth;
   - waits until the page is ready (the player and the description are rendered) before it looks for the button, and gives a background tab, which the browser slows down, up to 12 s for that, as the CLI does;
   - waits for the panel's segments and returns them as timed lines `{ t, text }`;
   - answers `{ reason }` when the ready page has no transcript button. Only that answer counts as "no captions".
   - No answer at all (the content script is missing, the message fails or the 20 s timeout passes) counts as **not read**, never as "no captions".
3. The cues become `transcriptSource: "browser"`, exactly as from the CLI's browser read. From the existing rules, that source is capped at Low risk.
4. Pacing and refusals:
   - One tab at a time, at least 1.5 s apart.
   - Never retried.
   - Stop at the first consent or verification page, and report the rest as not read.
   - A page with no transcript button counts as "no captions", as in the CLI.
   - When more than half of the wanted transcripts could not be read, the report is partial, as in the CLI.
5. Stopping a check or pressing Clear data (run guard, #118) also stops opening tabs and closes the open one.
6. The progress line says "Reading transcripts: 3 of 12 (opens each video in a background tab)".

## Signed in or not

A background tab is a real tab in the user's browser. When the user is signed in to YouTube, the page loads with their session, as when they open the video themselves.

- **Signed out** must work. The CLI reads transcripts this way with no account, from a fresh profile.
- **Signed in** is expected to work the same way.
- No request the extension makes itself sends cookies: the relay and paced fetches keep `credentials: "omit"`.
- The extension never reads cookies or account data, and sends nothing from the tab other than the transcript lines.
- **Watch history and views.** Opening a watch page while signed in can add the video to the user's YouTube watch history, and opening any watch page may be counted as a view, as when a person opens it. Pausing the video before it plays reduces this but may not stop it, and the extension cannot prevent it without changing what the page does. This is a change to R6's "Read-only on YouTube" and needs the maintainer's explicit acceptance with this spec. The signed-in live-run pass checks the account's watch history afterwards and reports whether the sampled videos appear there. The user can turn watch history off or delete the entries in their Google account.
- The report and the options page say in one line that transcripts are read by opening each video in a background tab, which uses your YouTube session if you are signed in and may add the videos to your watch history.

PRD edit: the R6 lines change in the docs step after the code merges (AGENTS.md step 9), not in this PR. R6's "Read-only on YouTube" gains: "Opening a video page to read its transcript can add it to the signed-in user's watch history or count a view, as when a person opens it." R6's "No sign-in, no cookies sent" becomes: "No sign-in is needed. The extension's own requests send no cookies. Transcripts are read by opening each video page in a background tab, as a viewer would; that tab uses the browser's YouTube session if there is one."

## Rules that do not change

- No header is set, removed or rewritten.
- No token is generated or copied, and no other YouTube app is imitated.
- If the page itself cannot show the transcript, the video counts as not read.
- No new permission:
  - `tabs.create`, `tabs.remove` and `tabs.sendMessage` need no `tabs` permission;
  - `tabs.query` and `tabs.onUpdated` work for youtube.com URLs because the host is in `host_permissions`;
  - the manifest test keeps `tabs`, `scripting` and `declarativeNetRequest*` forbidden.
- `src/checks`, `src/gate`, thresholds and `src/explain.ts` do not change. The extension only fills `transcript` and `transcriptCues` on the snapshot before the same `auditChannel` runs.

## Highest severity

Unchanged. Script repetition from transcripts read in a browser is Low risk at most. Only the user's own transcript files can make it High risk.

## False positives it must not produce

- A tab that fails to load, or a check that is stopped, never counts as "no captions". It counts as not read.
- Too few transcripts read still gives "Not enough data" (#123), never "No flags".
- Signed in or not must give the same transcripts for public videos. If the two differ in the live run, the work stops and goes back to the maintainer.

## Test plan

Unit tests, written first:

- The content script reads segments from a fixture transcript panel (fictional text) and answers `{ reason }` when there is no button.
- `transcript-tab.ts` closes the tab when the message times out, when the read fails and when the run guard turns stale.
- No reply, a failed message and a timeout are each counted as not read, never as "no captions".
- A tab whose URL is missing, or is a consent or verification page, stops the remaining reads and is counted as not read.
- Pacing: one tab at a time.
- A consent page stops the remaining reads.
- More than half not read gives `incomplete`.
- The manifest still has no `tabs` or `scripting` permission.

Live run on the maintainer's Mac, before review, in two passes on the same 8 public videos, each in a fresh Chrome profile with the built extension loaded:

1. **Signed out:** count transcripts read, panels with no button, consent or verification pages, and seconds per video.
2. **Signed in** (the maintainer signs in to YouTube in that profile; Claude never handles the password): the same counts. Then compare with pass 1: the same videos should be read, with the same number of lines. The maintainer then checks whether the sampled videos appear in the account's watch history, and reports only yes or no with a count.

Only aggregate counts are reported. Channels and videos are never named. If either pass meets a verification page or reads fewer than half of the videos, the result goes back to the maintainer before any further work.
