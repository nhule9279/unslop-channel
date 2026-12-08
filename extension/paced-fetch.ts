/**
 * Paced fetcher: one request at a time, 500ms apart, credentials omit.
 * YouTube's "next page" POSTs (youtubei browse and next) go through an open
 * youtube.com tab, because YouTube refuses them from an extension page
 * (spec 2026-12-08-extension-page-relay). Everything else goes to fetch.
 */
import type { PageResponse } from "../src/ingest/pages.ts";
import { extensionApi } from "./browser.ts";
import { isRelayUrl } from "./page-relay-core.ts";
import { relayFetch } from "./relay-fetch.ts";

let lastFetchTime = 0;
let queueTail: Promise<void> = Promise.resolve();
const PACE_MS = 500;

type Relay = (url: string, body: string) => Promise<PageResponse>;

const defaultRelay: Relay = (url, body) => relayFetch(extensionApi(), url, body);

async function nextTurn(): Promise<void> {
  const myTurn = queueTail.then(async () => {
    const elapsed = Date.now() - lastFetchTime;
    if (elapsed < PACE_MS) await new Promise((resolve) => setTimeout(resolve, PACE_MS - elapsed));
    lastFetchTime = Date.now();
  });
  queueTail = myTurn;
  await myTurn;
}

/** Paced, and routes youtubei POSTs through the youtube.com tab. */
export async function routedFetch(url: string | URL, init?: RequestInit, relay: Relay = defaultRelay): Promise<PageResponse> {
  await nextTurn();
  const href = String(url);
  if (init?.method === "POST" && typeof init.body === "string" && isRelayUrl(href)) return relay(href, init.body);
  return fetch(url, { ...init, credentials: "omit" });
}

/** The fetcher the panel passes to fetchChannel. */
export function pacedFetch(url: string | URL, init?: RequestInit): Promise<PageResponse> {
  return routedFetch(url, init);
}
