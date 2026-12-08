# Plan: extension reads youtubei through the open youtube.com tab

Spec: [design/specs/2026-12-08-extension-page-relay.md](../specs/2026-12-08-extension-page-relay.md). Issue #116.

1. `extension/page-relay-core.ts`: `isRelayUrl(url)` (exact origin and pathname) and `answerRelay(message, sender, runtimeId, fetchFn)`. Test: `test/extension-page-relay.test.ts` spec tests 1 and 2.
2. `extension/relay-fetch.ts`: `relayFetch(api, url, body)` asks youtube.com tabs (active first), returns a page response, and throws `Refused` with the two spec wordings. Test: same file, spec tests 4 and 4b.
3. `extension/paced-fetch.ts` routes POSTs to the two paths through `relayFetch`; GETs unchanged; pacing shared. Test: `test/extension-paced-fetch.test.ts`, spec test 3.
4. `extension/page-relay.ts` content script entry, manifest `content_scripts`, build bundle. Test: `test/extension-manifest.test.ts` and build output, spec test 5.
5. Live run on the maintainer's machine, spec test 6.
