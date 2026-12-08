/**
 * Spec 2026-12-08-extension-transcripts (#127): the extension reads each sampled video's
 * transcript panel in a background tab. All text below is fictional.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { answerTranscript, isWatchUrl, TRANSCRIPT_TYPE, type PageDeps } from "../extension/transcript-page-core.ts";
import { openTabReader, POPUP_SIZE, TAB_REFUSAL, tabTranscriptOptions, transcriptNote, watchTabUrl, type TabApi } from "../extension/transcript-tab.ts";
import { attachFetchedTranscripts } from "../src/ingest/transcripts.ts";
import type { ChannelSnapshot } from "../src/types.ts";
import { NO_BUTTON } from "../src/ingest/transcript-panel.ts";

const ME = { id: "ext-id" };
const WATCH = "https://www.youtube.com/watch?v=abcdefghijk&hl=en";
const ROWS = [
  { t: "0:00", text: "Welcome to the lighthouse keeper's notebook." },
  { t: "0:07", text: "Today we count the gulls on the north rock." },
];

/** A fake page: a clock that only moves when the code sleeps. */
function page(over: Partial<PageDeps> & { readyAfter?: number; rowsAfter?: number } = {}) {
  let clock = 0;
  const log: string[] = [];
  const deps: PageDeps = {
    href: () => WATCH,
    ready: () => clock >= (over.readyAfter ?? 0),
    pauseVideos: () => void log.push("pause"),
    press: async () => {
      log.push("press");
      return true;
    },
    rows: () => (clock >= (over.rowsAfter ?? 0) ? ROWS : []),
    gate: () => undefined,
    listsTranscript: () => false,
    sleep: async (ms) => {
      clock += ms;
    },
    now: () => clock,
    ...over,
  };
  return { deps, log };
}

test("content script: answers the panel's lines for this extension on a watch page", async () => {
  const { deps, log } = page({ rowsAfter: 800 });
  const answer = await answerTranscript({ type: TRANSCRIPT_TYPE }, ME, "ext-id", deps);
  assert.deepEqual(answer, { rows: ROWS });
  assert.equal(log[0], "pause", "the video is paused before anything is pressed");
  assert.ok(log.indexOf("press") > 0);
});

test("content script: a ready page with no button answers NO_BUTTON; a page that never gets ready is not read", async () => {
  const none = page({ press: async () => false });
  assert.deepEqual(await answerTranscript({ type: TRANSCRIPT_TYPE }, ME, "ext-id", none.deps), { reason: NO_BUTTON });
  const slow = page({ readyAfter: 60_000 });
  const answer = await answerTranscript({ type: TRANSCRIPT_TYPE }, ME, "ext-id", slow.deps);
  assert.ok(answer && "reason" in answer && answer.reason !== NO_BUTTON, "an unready page is never 'no captions'");
  assert.equal(slow.log.includes("press"), false);
  const empty = page({ rows: () => [] });
  const blank = await answerTranscript({ type: TRANSCRIPT_TYPE }, ME, "ext-id", empty.deps);
  assert.ok(blank && "reason" in blank && blank.reason !== NO_BUTTON);
});

test("content script: a gate on the video page is never 'no captions'; a bot check stops the reads", async () => {
  const age = page({ press: async () => false, gate: () => "Sign in to confirm your age. This video may be inappropriate for some users." });
  const got = await answerTranscript({ type: TRANSCRIPT_TYPE }, ME, "ext-id", age.deps);
  assert.ok(got && "reason" in got && got.reason !== NO_BUTTON, JSON.stringify(got));
  assert.doesNotMatch((got as { reason: string }).reason, /consent|verification|sign in/i, "one gated video does not stop the others");
  const bot = page({ press: async () => false, gate: () => "Sign in to confirm you're not a bot" });
  const stop = await answerTranscript({ type: TRANSCRIPT_TYPE }, ME, "ext-id", bot.deps);
  assert.ok(stop && "reason" in stop && /verification/.test(stop.reason), JSON.stringify(stop));
});

test("content script: a page whose own data lists captions but shows no button (a hidden tab in Firefox) is never 'no captions'", async () => {
  const listed = page({ press: async () => false, listsTranscript: () => true });
  const a = await answerTranscript({ type: TRANSCRIPT_TYPE }, ME, "ext-id", listed.deps);
  assert.ok(a && "reason" in a && a.reason !== NO_BUTTON, JSON.stringify(a));
  assert.doesNotMatch((a as { reason: string }).reason, /consent|verification/i, "one undrawn page does not stop the others");
});

test("content script: no answer for another sender, another message or a page that is not a video", async () => {
  const { deps, log } = page();
  assert.equal(await answerTranscript({ type: TRANSCRIPT_TYPE }, { id: "someone-else" }, "ext-id", deps), undefined);
  assert.equal(await answerTranscript({ type: "unslop-relay" }, ME, "ext-id", deps), undefined);
  assert.equal(await answerTranscript(null, ME, "ext-id", deps), undefined);
  const home = page({ href: () => "https://www.youtube.com/@someone/videos" });
  assert.equal(await answerTranscript({ type: TRANSCRIPT_TYPE }, ME, "ext-id", home.deps), undefined);
  assert.equal(log.length, 0, "nothing is touched on the page");
});

test("watch URLs: only www.youtube.com/watch with a video id", () => {
  assert.equal(isWatchUrl(WATCH), true);
  assert.equal(watchTabUrl("abcdefghijk"), WATCH);
  for (const bad of [undefined, "", "https://consent.youtube.com/m?continue=x", "https://www.youtube.com/sorry/index", "https://m.youtube.com/watch?v=abcdefghijk", "http://www.youtube.com/watch?v=abcdefghijk", "https://www.youtube.com/watch", "https://www.youtube.com.evil.example/watch?v=abcdefghijk"]) {
    assert.equal(isWatchUrl(bad), false, String(bad));
  }
});

/** A fake tabs API. `answer` decides what the content script replies for each tab. */
function tabs(answer: (n: number) => Promise<unknown> | unknown, over: { url?: (n: number) => string | undefined; status?: string } = {}) {
  let clock = 0;
  let nextId = 1;
  const open = new Set<number>();
  const log: string[] = [];
  const created: number[] = [];
  const api: TabApi = {
    tabs: {
      create: async (props) => {
        const id = nextId++;
        open.add(id);
        created.push(clock);
        log.push(`create ${props.active === false ? "inactive" : "ACTIVE"} ${props.url}`);
        return { id };
      },
      update: async (id, props) => void log.push(`update ${id} muted=${props.muted}`),
      get: async (id) => ({ id, status: over.status ?? "complete", url: over.url ? over.url(id) : WATCH }),
      remove: async (id) => {
        open.delete(id);
        log.push(`remove ${id}`);
      },
      sendMessage: async (id, message) => {
        log.push(`send ${id} ${(message as { type: string }).type}`);
        return answer(id);
      },
    },
  };
  const sleep = async (ms: number) => {
    clock += ms;
    await new Promise((r) => setImmediate(r));
  };
  return { api, open, log, created, sleep, now: () => clock };
}

test("tab reader: opens an inactive muted tab, reads the lines and always closes the tab", async () => {
  const t = tabs(() => ({ rows: ROWS }));
  const reader = openTabReader(t.api, { isCurrent: () => true, sleep: t.sleep, now: t.now });
  const got = await reader.read("abcdefghijk");
  assert.equal(got.text, "Welcome to the lighthouse keeper's notebook. Today we count the gulls on the north rock.");
  assert.deepEqual(got.cues?.map((c) => c.t), [0, 7]);
  assert.equal(t.log[0], `create inactive ${WATCH}`);
  assert.equal(t.log[1], "update 1 muted=true");
  assert.ok(t.log.includes("send 1 unslop-transcript"));
  assert.equal(t.open.size, 0, "the tab is closed");
  assert.deepEqual(await openTabReader(tabs(() => ({ reason: NO_BUTTON })).api, { isCurrent: () => true, sleep: t.sleep, now: t.now }).read("x"), { reason: NO_BUTTON });
});

test("tab reader: no reply, a failed message and a timeout are not read, and the tab is closed each time", async () => {
  for (const answer of [() => undefined, () => Promise.reject(new Error("Could not establish connection. Receiving end does not exist.")), () => new Promise(() => {})]) {
    const t = tabs(answer);
    const got = await openTabReader(t.api, { isCurrent: () => true, sleep: t.sleep, now: t.now, timeoutMs: 2_000 }).read("abcdefghijk");
    assert.ok(got.reason && got.reason !== NO_BUTTON, String(got.reason));
    assert.equal(got.text, undefined);
    assert.equal(t.open.size, 0, "the tab is closed");
  }
});

test("tab reader: a missing or consent URL is a refusal; a stale run stops and closes the tab", async () => {
  for (const url of [undefined, "https://consent.youtube.com/m?continue=x", "https://www.youtube.com/sorry/index"]) {
    const t = tabs(() => ({ rows: ROWS }), { url: () => url });
    const got = await openTabReader(t.api, { isCurrent: () => true, sleep: t.sleep, now: t.now }).read("abcdefghijk");
    assert.equal(got.reason, TAB_REFUSAL);
    assert.match(TAB_REFUSAL, /consent|verification/, "attachFetchedTranscripts stops on it");
    assert.equal(t.log.some((l) => l.startsWith("send")), false, "nothing is asked of a page that is not the video");
    assert.equal(t.open.size, 0);
  }
  let current = true;
  const t = tabs(() => new Promise(() => {}));
  const reading = openTabReader(t.api, { isCurrent: () => current, sleep: t.sleep, now: t.now }).read("abcdefghijk");
  await new Promise((r) => setImmediate(r));
  current = false;
  const got = await reading;
  assert.ok(got.reason && got.reason !== NO_BUTTON);
  assert.equal(t.open.size, 0, "the open tab is closed when the check is stopped");
  const after = tabs(() => ({ rows: ROWS }));
  await openTabReader(after.api, { isCurrent: () => false, sleep: after.sleep, now: after.now }).read("abcdefghijk");
  assert.equal(after.log.length, 0, "a stopped check opens no tab");
});

test("tab reader: one tab at a time, at least gapMs apart", async () => {
  const t = tabs(() => ({ rows: ROWS }));
  const reader = openTabReader(t.api, { isCurrent: () => true, sleep: t.sleep, now: t.now, gapMs: 1_500 });
  await Promise.all(["a", "b", "c"].map((id) => reader.read(id)));
  assert.equal(t.created.length, 3);
  for (let i = 1; i < t.created.length; i++) assert.ok(t.created[i]! - t.created[i - 1]! >= 1_500, `${t.created}`);
  assert.equal(t.open.size, 0);
});

test("disclosure: the options page says how transcripts are read and what it may do", async () => {
  const { readFileSync } = await import("node:fs");
  const html = readFileSync("extension/options.html", "utf-8").replace(/\s+/g, " ");
  assert.match(html, /background tab/);
  assert.match(html, /watch history/);
});

test("disclosure: the panel says before the check that videos open in background tabs", async () => {
  const { readFileSync } = await import("node:fs");
  const html = readFileSync("extension/panel.html", "utf-8");
  const actions = html.indexOf('id="check-btn"');
  const note = html.indexOf('id="transcript-note"');
  assert.ok(note > actions, "the note sits under the Check button");
  const text = html.slice(note).replace(/\s+/g, " ");
  assert.match(text, /background tab/);
  assert.match(text, /watch history/);
});

test("tab reader: a new tab that shows no URL yet as complete (Firefox, no tabs permission) is waited for", async () => {
  let gets = 0;
  const t = tabs(() => ({ rows: ROWS }), { url: () => (gets <= 4 ? undefined : WATCH) });
  const get = t.api.tabs.get;
  t.api.tabs.get = async (id) => {
    gets++;
    return get(id);
  };
  const got = await openTabReader(t.api, { isCurrent: () => true, sleep: t.sleep, now: t.now }).read("abcdefghijk");
  assert.equal(got.reason, undefined, String(got.reason));
  assert.ok(got.text);
  assert.equal(t.open.size, 0);
});

test("tab reader: a new tab that still shows about:blank as complete (Firefox) is waited for, not taken for a consent page", async () => {
  let gets = 0;
  const t = tabs(() => ({ rows: ROWS }), {
    url: () => (gets <= 2 ? "about:blank" : WATCH),
  });
  const get = t.api.tabs.get;
  t.api.tabs.get = async (id) => {
    gets++;
    return get(id);
  };
  const got = await openTabReader(t.api, { isCurrent: () => true, sleep: t.sleep, now: t.now }).read("abcdefghijk");
  assert.equal(got.reason, undefined, String(got.reason));
  assert.ok(got.text);
  assert.ok(gets >= 3, "it kept polling past about:blank");
  assert.equal(t.open.size, 0);
});

test("Firefox: each video opens in a small popup window that does not take focus, and the window is always closed", async () => {
  const t = tabs(() => ({ rows: ROWS }));
  let nextWin = 100;
  const windows = new Map<number, number>();
  t.api.windows = {
    create: async (props) => {
      t.log.push(`window ${props.type} focused=${props.focused} ${props.width}x${props.height} ${props.url}`);
      const tab = await t.api.tabs.create({ url: props.url, active: true });
      const id = nextWin++;
      windows.set(id, tab.id!);
      return { id, tabs: [tab] };
    },
    remove: async (id) => {
      t.log.push(`close window ${id}`);
      t.open.delete(windows.get(id)!);
      windows.delete(id);
    },
  };
  const reader = openTabReader(t.api, { isCurrent: () => true, sleep: t.sleep, now: t.now, way: "window" });
  const got = await reader.read("abcdefghijk");
  assert.ok(got.text, String(got.reason));
  assert.equal(t.log[0], `window popup focused=false ${POPUP_SIZE.width}x${POPUP_SIZE.height} ${WATCH}`);
  assert.ok(t.log.includes("update 1 muted=true"), "the window's tab is muted");
  assert.equal(windows.size, 0, "the window is closed");
  assert.equal(t.open.size, 0);
  assert.equal(t.log.filter((l) => l.startsWith("remove")).length, 0, "the window is closed, not just its tab");
  // A page that fails to answer still closes its window.
  const fail = tabs(() => ({ reason: "the transcript panel stayed empty" }));
  fail.api.windows = t.api.windows;
  const before = nextWin;
  await openTabReader(fail.api, { isCurrent: () => true, sleep: fail.sleep, now: fail.now, way: "window" }).read("abcdefghijk");
  assert.equal(nextWin, before + 1);
  assert.equal(windows.size, 0);
});

test("Firefox: the panel and the report say a small window opens; Chrome keeps the background tab", async () => {
  const line = (i: number) => `On day ${i} the keeper counted the gulls on the north rock and wrote the tide tables down by lamplight.`;
  const cues = Array.from({ length: 40 }, (_, i) => ({ t: i * 5, text: line(i) }));
  const reader = { read: async () => ({ text: cues.map((c) => c.text).join(" "), cues }), close: async () => {} };
  const progress: string[] = [];
  const snap: ChannelSnapshot = { channel: { id: "UCfictional0000000000000", title: "Tidepool Atlas" }, source: "public-pages", videos: Array.from({ length: 6 }, (_, i) => ({ id: `vid${String(i).padStart(8, "0")}`, title: `Story ${i}` })) };
  const opts = tabTranscriptOptions(reader, 6, (m) => progress.push(m), "window");
  assert.equal(opts.browser, true);
  const out = await attachFetchedTranscripts(snap, async () => ({ ok: false, status: 404, text: async () => "" }), { ...opts, cache: false });
  assert.match(progress[0]!, /small window/);
  assert.match(out.notes!.at(-1)!, /small window/);
  assert.doesNotMatch(out.notes!.at(-1)!, /background tab/);
  assert.match(transcriptNote("window"), /small muted window/);
  assert.match(transcriptNote("tab"), /background tab/);
  assert.match(tabTranscriptOptions(reader, 6, () => {}).browserStart!, /background tab/);
});
