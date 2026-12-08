/**
 * Spec 2026-12-08-extension-page-relay: youtubei POSTs go through the open
 * youtube.com tab, so their Origin is YouTube's own. Nothing is rewritten.
 */
import { test } from "node:test";
import assert from "node:assert";
import { answerRelay, isRelayUrl, RELAY_TYPE } from "../extension/page-relay-core.ts";
import { NO_YOUTUBE_TAB, RELOAD_YOUTUBE_TAB, TAB_REQUEST_FAILED, relayFetch } from "../extension/relay-fetch.ts";
import { continuation, Refused } from "../src/ingest/pages.ts";
import type { ExtensionApi } from "../extension/browser.ts";

const BROWSE = "https://www.youtube.com/youtubei/v1/browse?key=k&prettyPrint=false";
const NEXT = "https://www.youtube.com/youtubei/v1/next?key=k&prettyPrint=false";

test("spec 1: only the two youtubei paths on www.youtube.com pass, matched exactly", () => {
  assert.equal(isRelayUrl(BROWSE), true);
  assert.equal(isRelayUrl(NEXT), true);
  for (const bad of [
    "https://www.youtube.com/youtubei/v1/browse.x",
    "https://www.youtube.com/youtubei/v1/browse/x",
    "https://www.youtube.com/youtubei/v1/player",
    "https://m.youtube.com/youtubei/v1/browse",
    "https://evil.example/youtubei/v1/browse",
    "https://user@www.youtube.com/youtubei/v1/browse",
    "http://www.youtube.com/youtubei/v1/browse",
    "https://www.youtube.com.evil.example/youtubei/v1/browse",
    "not a url",
  ]) {
    assert.equal(isRelayUrl(bad), false, bad);
  }
});

test("spec 1: the relay refuses other message types, other senders and other URLs", async () => {
  let calls = 0;
  const fetchFn = async () => {
    calls += 1;
    return new Response("{}");
  };
  const me = { id: "ext-id" };
  assert.equal(await answerRelay({ type: "other", url: BROWSE, body: "{}" }, me, "ext-id", fetchFn), undefined);
  assert.equal(await answerRelay({ type: RELAY_TYPE, url: BROWSE, body: "{}" }, { id: "someone-else" }, "ext-id", fetchFn), undefined);
  assert.equal(await answerRelay({ type: RELAY_TYPE, url: "https://evil.example/youtubei/v1/browse", body: "{}" }, me, "ext-id", fetchFn), undefined);
  assert.equal(await answerRelay({ type: RELAY_TYPE, url: BROWSE, body: 5 }, me, "ext-id", fetchFn), undefined);
  assert.equal(await answerRelay(null, me, "ext-id", fetchFn), undefined);
  assert.equal(calls, 0);
});

test("spec 2: the relay POSTs without cookies and sets no header but content-type", async () => {
  const seen: Array<{ url: string; init: RequestInit | undefined }> = [];
  const fetchFn = async (url: string, init?: RequestInit) => {
    seen.push({ url, init });
    return new Response('{"ok":1}', { status: 200 });
  };
  const answer = await answerRelay({ type: RELAY_TYPE, url: NEXT, body: '{"c":1}' }, { id: "ext-id" }, "ext-id", fetchFn);
  assert.deepStrictEqual(answer, { status: 200, text: '{"ok":1}' });
  assert.equal(seen.length, 1);
  assert.equal(seen[0]?.url, NEXT);
  assert.equal(seen[0]?.init?.method, "POST");
  assert.equal(seen[0]?.init?.credentials, "omit");
  assert.equal(seen[0]?.init?.body, '{"c":1}');
  assert.deepStrictEqual(seen[0]?.init?.headers, { "content-type": "application/json" });
});

function tabsApi(tabs: Array<{ id: number; active: boolean }>, send: (id: number, msg: unknown) => Promise<unknown>) {
  const queries: unknown[] = [];
  const api = {
    tabs: {
      query: async (q: unknown) => {
        queries.push(q);
        return tabs;
      },
      sendMessage: send,
    },
  } as unknown as ExtensionApi;
  return { api, queries };
}

test("spec 3: the relay asks youtube.com tabs, active one first, and answers like a fetch", async () => {
  const asked: number[] = [];
  const { api, queries } = tabsApi(
    [
      { id: 1, active: false },
      { id: 2, active: true },
    ],
    async (id, msg) => {
      asked.push(id);
      assert.deepStrictEqual(msg, { type: RELAY_TYPE, url: BROWSE, body: "{}" });
      return { status: 200, text: "{}" };
    },
  );
  const res = await relayFetch(api, BROWSE, "{}");
  assert.equal(res.ok, true);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), "{}");
  assert.deepStrictEqual(asked, [2]);
  assert.deepStrictEqual(queries, [{ url: "https://www.youtube.com/*" }]);
});

test("spec 4b: a non-YouTube active tab is fine; a youtube.com tab elsewhere relays", async () => {
  const { api } = tabsApi([{ id: 7, active: false }], async () => ({ status: 403, text: "" }));
  const res = await relayFetch(api, NEXT, "{}");
  assert.equal(res.ok, false);
  assert.equal(res.status, 403, "a real YouTube status passes through unchanged");
});

test("spec 4: no youtube.com tab gives a Refused with the open-a-tab wording, never a status", async () => {
  const { api } = tabsApi([], async () => {
    throw new Error("never");
  });
  await assert.rejects(relayFetch(api, BROWSE, "{}"), (err: unknown) => err instanceof Refused && err.message === NO_YOUTUBE_TAB);
  assert.equal(NO_YOUTUBE_TAB, "Open any youtube.com page so the extension can read the channel's history and comments.");
});

test("spec 4: a youtube.com tab without the relay gives a Refused asking for a reload", async () => {
  const { api } = tabsApi([{ id: 3, active: true }], async () => {
    throw new Error("Could not establish connection. Receiving end does not exist.");
  });
  await assert.rejects(relayFetch(api, BROWSE, "{}"), (err: unknown) => err instanceof Refused && err.message === RELOAD_YOUTUBE_TAB);
  assert.equal(RELOAD_YOUTUBE_TAB, "Reload the YouTube tab once, then check again.");
});

test("spec 4: an empty answer from the tab counts as no relay", async () => {
  const { api } = tabsApi([{ id: 3, active: true }], async () => undefined);
  await assert.rejects(relayFetch(api, BROWSE, "{}"), (err: unknown) => err instanceof Refused && err.message === RELOAD_YOUTUBE_TAB);
});

test("spec 2: a network error in the tab comes back as a status-0 answer, and the panel reports it as not read", async () => {
  const answer = await answerRelay({ type: RELAY_TYPE, url: BROWSE, body: "{}" }, { id: "ext-id" }, "ext-id", async () => {
    throw new TypeError("Failed to fetch");
  });
  assert.deepStrictEqual(answer, { status: 0, text: "" });
  const { api } = tabsApi([{ id: 1, active: true }], async () => answer);
  await assert.rejects(relayFetch(api, BROWSE, "{}"), (err: unknown) => err instanceof Refused && err.message === TAB_REQUEST_FAILED);
});

test("spec 4: a Refused thrown by the fetcher reaches the ingest code unchanged, not as an HTTP status", async () => {
  const fetcher = async () => {
    throw new Refused(NO_YOUTUBE_TAB);
  };
  await assert.rejects(
    continuation(fetcher, { apiKey: "k", clientVersion: "1" }, "browse", "token"),
    (err: unknown) => err instanceof Refused && err.message === NO_YOUTUBE_TAB,
  );
});
