# Extension: read YouTube's page data through the open youtube.com tab

Issue: #116. Found in the live run for #29.

Status: proposed, waiting for the maintainer's approval in the project chat.

PRD: R6 (browser extension). No signal, threshold or scoring change, so no calibration gate.

## Why

Without an API key, every check from the extension ends as **Not enough data**. The "next page" reads that list a channel's whole history and a video's comments (`youtubei/v1/browse` and `youtubei/v1/next`) are POST requests. Chrome adds `Origin: chrome-extension://<id>` to every POST an extension page or service worker makes, and YouTube answers 403 to any POST whose origin is not YouTube's (`chrome-extension://` and `https://example.com` both get 403; no origin or `https://www.youtube.com` get 200). GET pages carry no origin and still work. The CLI on Node sends no origin and is not affected.

## What changes

The extension sends those POST reads from the youtube.com tab the user already has open, through a content script, instead of from the panel.

- Chromium runs content-script fetches with the page's own origin ([Chromium: content script fetches](https://chromium.org/Home/chromium-security/extension-content-script-fetches)). The request carries `Origin: https://www.youtube.com` because it really comes from that page. Nothing is rewritten.
- This is how YouTube's own page asks for the next page when a viewer scrolls, and how other YouTube extensions read page data.

## Rules that do not change

- No header is set, removed or rewritten, and no `declarativeNetRequest` rule is added. If the relay cannot run, the read is reported as not read; there is no other route.
- No cookies: the content script calls `fetch` with `credentials: "omit"`, so requests never use the viewer's signed-in account, same as today.
- No new permission. `host_permissions` already list `https://www.youtube.com/*`; `tabs` stays out.
- Same pacing as today: one request at a time, 500 ms apart, never retried, stop at the first refusal.
- GET reads (channel page, RSS, playlist, watch pages, thumbnails, frames) stay where they are.
- The CLI and `src/` are unchanged: the relay is only a different `fetcher` passed in by the extension.

## Design

1. `extension/page-relay.ts`, a content script declared in the manifest for `https://www.youtube.com/*` (isolated world). It answers one message type, `{ type: "unslop-relay", url, body }`, only when the sender is this extension (`sender.id === runtime.id`) and the parsed `url` has origin exactly `https://www.youtube.com` and pathname exactly `/youtubei/v1/browse` or `/youtubei/v1/next` (no prefix match, no userinfo). It POSTs with `content-type: application/json` and `credentials: "omit"` and returns `{ status, text }`. Any other message or URL is refused.
2. `extension/paced-fetch.ts` keeps pacing. For those two POST URLs it asks the open YouTube tabs: `tabs.query({ url: "https://www.youtube.com/*" })` (allowed without the `tabs` permission because the host is in `host_permissions`), the active one first, and sends the request with `tabs.sendMessage` to the first tab that answers. The active tab does not have to be YouTube. Other requests go straight to `fetch` as now.
3. When no tab can relay, the fetcher does not fake a YouTube status. It throws a `Refused` with the real cause, which `src/ingest` already turns into "not read" with that reason:
   - no youtube.com tab is open: "Open any youtube.com page in this window so the extension can read the channel's history.";
   - a youtube.com tab is open but has no relay yet: "Reload the YouTube tab once, then check again." Content scripts declared in the manifest only reach tabs loaded after the extension was installed or updated, so this is the usual first-run case. `scripting.executeScript` would avoid it but needs the `scripting` permission, so it is not used.
   The report states the reason instead of failing.
4. Firefox: content scripts there use the extension's origin for a plain `fetch`; the page-origin call is `content.fetch`. The relay uses `content.fetch` when it exists. To be confirmed in the Firefox live run.

## Highest severity

Not applicable: no check changes.

## False positives it must not produce

- A check must never report "No flags" on a channel whose history could not be read because the relay was unavailable. It stays "Not enough data" or names what was not read, as today.

## Tests

1. Relay refuses any message that is not `unslop-relay`, any sender other than this extension, and any URL outside the two youtubei paths, including look-alikes such as `/youtubei/v1/browse.x`, another host, or a URL with userinfo (unit test with a fake `fetch`).
2. Relay always passes `credentials: "omit"` and never sets `Origin` or any header other than `content-type`.
3. Paced fetcher routes only POSTs to the two paths through `tabs.sendMessage`; GETs go to `fetch` directly; pacing still holds across both routes.
4. No youtube.com tab, and a youtube.com tab without the relay (`sendMessage` rejects with "receiving end does not exist"): the fetcher throws a `Refused` with the matching wording above (checked word for word), never an HTTP status, and a snapshot built from it is "Not enough data", not "No flags".
4b. A non-YouTube active tab with a YouTube tab open elsewhere in the window: the read goes through the YouTube tab.
5. Manifest: `content_scripts` limited to `https://www.youtube.com/*`; no `tabs`, no `declarativeNetRequest` permission (extends the existing forbidden-permission test).
6. Live run on the maintainer's machine (Chrome; Firefox when possible): browse and next answer 200 from the extension, and a no-key check reaches the same video count as the CLI on the same channel. Reported as aggregates only.

## Out of scope

- Transcripts in the extension (the CLI reads them through a hidden Chrome; the extension does not).
- Attaching the extension zips to a release: after this lands.
