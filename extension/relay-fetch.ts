/**
 * Panel side of the youtube.com relay (spec 2026-12-08-extension-page-relay).
 * Chrome stamps `Origin: chrome-extension://…` on every POST an extension page makes,
 * and YouTube answers 403 to that. The same POST sent from an open youtube.com tab
 * carries YouTube's own origin. When no tab can relay, say why instead of a status.
 */
import { Refused, type PageResponse } from "../src/ingest/pages.ts";
import type { ExtensionApi } from "./browser.ts";
import { RELAY_TYPE, type RelayAnswer } from "./page-relay-core.ts";

export const NO_YOUTUBE_TAB = "Open any youtube.com page in this window so the extension can read the channel's history.";
export const RELOAD_YOUTUBE_TAB = "Reload the YouTube tab once, then check again.";

function isAnswer(x: unknown): x is RelayAnswer {
  return !!x && typeof x === "object" && typeof (x as RelayAnswer).status === "number" && typeof (x as RelayAnswer).text === "string";
}

export async function relayFetch(api: ExtensionApi, url: string, body: string): Promise<PageResponse> {
  const tabs = await api.tabs.query({ url: "https://www.youtube.com/*" });
  const ordered = [...tabs].filter((t) => typeof t.id === "number").sort((a, b) => Number(!!b.active) - Number(!!a.active));
  if (ordered.length === 0) throw new Refused(NO_YOUTUBE_TAB);
  for (const tab of ordered) {
    let answer: unknown;
    try {
      answer = await api.tabs.sendMessage(tab.id as number, { type: RELAY_TYPE, url, body });
    } catch {
      continue; // This tab has no relay yet (opened before the extension was installed or updated).
    }
    if (!isAnswer(answer)) continue;
    const { status, text } = answer;
    return { ok: status >= 200 && status < 300, status, text: async () => text };
  }
  throw new Refused(RELOAD_YOUTUBE_TAB);
}
