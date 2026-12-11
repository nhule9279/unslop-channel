/**
 * Paced fetcher: one request at a time, 500ms apart, credentials omit.
 * An HTTP 429 is waited out the same way as in the CLI (spec 2026-12-11-wait-on-429):
 * the wait holds back the requests behind it, and the budget is reset for each check.
 * YouTube's "next page" POSTs (youtubei browse and next) go through an open
 * youtube.com tab, because YouTube refuses them from an extension page
 * (spec 2026-12-08-extension-page-relay). Everything else goes to fetch.
 */
import { newWaitState, sendWithWaits, type PageResponse, type WaitState } from "../src/ingest/pages.ts";
import { extensionApi } from "./browser.ts";
import { isRelayUrl } from "./page-relay-core.ts";
import { relayFetch } from "./relay-fetch.ts";

let lastFetchTime = 0;
let queueTail: Promise<void> = Promise.resolve();
const PACE_MS = 500;

type Relay = (url: string, body: string) => Promise<PageResponse>;

const defaultRelay: Relay = (url, body) => relayFetch(extensionApi(), url, body);

let waits: WaitState = newWaitState();

/** Starts a new check's budget for waiting on 429s and returns it, so the panel can report the waits. */
export function startWaitBudget(opts: Parameters<typeof newWaitState>[0] = {}): WaitState {
  waits = newWaitState(opts);
  return waits;
}

/** Runs one request, its waits on 429 included, in its turn: at most one at a time, PACE_MS apart. */
function inTurn(send: () => Promise<PageResponse>): Promise<PageResponse> {
  const state = waits;
  const run = queueTail.then(() =>
    sendWithWaits(async () => {
      const elapsed = Date.now() - lastFetchTime;
      if (elapsed < PACE_MS) await new Promise((resolve) => setTimeout(resolve, PACE_MS - elapsed));
      lastFetchTime = Date.now();
      return send();
    }, state),
  );
  queueTail = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

/** Paced, and routes youtubei POSTs through the youtube.com tab. */
export function routedFetch(url: string | URL, init?: RequestInit, relay: Relay = defaultRelay): Promise<PageResponse> {
  const href = String(url);
  if (init?.method === "POST" && typeof init.body === "string" && isRelayUrl(href)) return inTurn(() => relay(href, init.body as string));
  return inTurn(() => fetch(url, { ...init, credentials: "omit" }));
}

/** The fetcher the panel passes to fetchChannel. */
export function pacedFetch(url: string | URL, init?: RequestInit): Promise<PageResponse> {
  return routedFetch(url, init);
}
