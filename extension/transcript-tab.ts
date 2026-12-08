/**
 * Panel side of #127 (spec 2026-12-08-extension-transcripts): read one video's transcript by
 * opening its public page in a background tab, muted, and asking the content script there to
 * press "Show transcript". One tab at a time, paced, never retried, always closed.
 * tabs.create, tabs.update, tabs.get, tabs.remove and tabs.sendMessage need no "tabs" permission;
 * the URL of a youtube.com tab is visible because www.youtube.com is in host_permissions.
 */
import { panelRowsToCues, type BrowserReader, type TranscriptOptions } from "../src/ingest/transcripts.ts";
import type { PanelRow } from "../src/ingest/transcript-panel.ts";
import { isWatchUrl, TRANSCRIPT_TYPE } from "./transcript-page-core.ts";

export interface TabApi {
  tabs: {
    create(props: { url: string; active: boolean }): Promise<{ id?: number }>;
    update(tabId: number, props: { muted: boolean }): Promise<unknown>;
    get(tabId: number): Promise<{ status?: string; url?: string }>;
    remove(tabId: number): Promise<void>;
    sendMessage(tabId: number, message: unknown): Promise<unknown>;
  };
}

/** Matches the refusal pattern in attachFetchedTranscripts, so the remaining reads stop. */
export const TAB_REFUSAL = "YouTube showed a consent or verification page instead of the video";
export const STOPPED = "the check was stopped";

export function watchTabUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&hl=en`;
}

export interface TabReaderOptions {
  /** False once the check is stopped or the data cleared: no new tab, and the open one is closed. */
  isCurrent: () => boolean;
  gapMs?: number;
  /** How long to wait for the content script's answer. */
  timeoutMs?: number;
  /** How long to wait for the tab to finish loading. */
  loadMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

const TICK_MS = 250;
/** How long a finished tab may show no URL (Firefox's first about:blank) before it counts as a page off youtube.com. */
const BLANK_GRACE_MS = 4_000;
const NO_RECEIVER = /receiving end does not exist|could not establish connection/i;

export function openTabReader(api: TabApi, opts: TabReaderOptions): BrowserReader {
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const now = opts.now ?? Date.now;
  const gapMs = opts.gapMs ?? 1_500;
  const timeoutMs = opts.timeoutMs ?? 20_000;
  const loadMs = opts.loadMs ?? 30_000;
  let queue: Promise<unknown> = Promise.resolve();
  let lastEnd: number | undefined;

  /** Wait until the tab has loaded. False when the time runs out or the check stops. */
  async function loaded(tabId: number): Promise<{ url?: string } | string> {
    const by = now() + loadMs;
    let blankSince: number | undefined;
    for (;;) {
      if (!opts.isCurrent()) return STOPPED;
      const tab = await api.tabs.get(tabId);
      if (tab.status === "complete") {
        // Firefox reports a new tab as complete on about:blank before it starts loading the video page.
        // Without the "tabs" permission that URL reads as missing, like a page off youtube.com. So a
        // missing or blank URL only counts once it has stayed that way for BLANK_GRACE_MS.
        const blank = !tab.url || tab.url === "about:blank";
        if (!blank) return tab;
        blankSince ??= now();
        if (now() - blankSince >= BLANK_GRACE_MS) return tab;
      } else blankSince = undefined;
      if (now() >= by) return "the video page did not finish loading";
      await sleep(TICK_MS);
    }
  }

  /** Ask the content script, within timeoutMs. Asks again only while its script is not there yet. */
  async function ask(tabId: number): Promise<unknown> {
    const by = now() + timeoutMs;
    let settled: { value?: unknown; error?: unknown } | undefined;
    const send = () => {
      settled = undefined;
      api.tabs.sendMessage(tabId, { type: TRANSCRIPT_TYPE }).then(
        (value) => (settled = { value }),
        (error: unknown) => (settled = { error }),
      );
    };
    send();
    for (;;) {
      await sleep(TICK_MS);
      if (!opts.isCurrent()) return { reason: STOPPED };
      if (settled && "error" in settled) {
        const message = settled.error instanceof Error ? settled.error.message : String(settled.error);
        if (!NO_RECEIVER.test(message) || now() >= by) return { reason: `the video page did not answer (${message.split("\n")[0]})` };
        send(); // The page's script is not loaded yet: the same question, not a new read.
        continue;
      }
      if (settled) return settled.value;
      if (now() >= by) return { reason: "the video page did not answer in time" };
    }
  }

  async function readOne(videoId: string): Promise<{ text?: string; cues?: ReturnType<typeof panelRowsToCues>; reason?: string }> {
    if (!opts.isCurrent()) return { reason: STOPPED };
    if (lastEnd !== undefined) {
      const wait = lastEnd + gapMs - now();
      if (wait > 0) await sleep(wait);
      if (!opts.isCurrent()) return { reason: STOPPED };
    }
    let tabId: number | undefined;
    try {
      tabId = (await api.tabs.create({ url: watchTabUrl(videoId), active: false })).id;
      if (tabId === undefined) return { reason: "the browser did not open a tab" };
      await api.tabs.update(tabId, { muted: true }).catch(() => undefined);
      const tab = await loaded(tabId);
      if (typeof tab === "string") return { reason: tab };
      // A missing URL here means the tab left www.youtube.com: a consent or verification page.
      if (!isWatchUrl(tab.url)) return { reason: TAB_REFUSAL };
      const answer = (await ask(tabId)) as { rows?: unknown; reason?: unknown } | undefined;
      if (answer && Array.isArray(answer.rows)) {
        const cues = panelRowsToCues(answer.rows as PanelRow[]);
        const text = cues.map((c) => c.text).join(" ").trim();
        return text ? { text, cues } : { reason: "the transcript panel stayed empty" };
      }
      if (answer && typeof answer.reason === "string") return { reason: answer.reason };
      return { reason: "the video page did not answer" };
    } catch (err) {
      return { reason: err instanceof Error ? err.message.split("\n")[0]! : String(err) };
    } finally {
      if (tabId !== undefined) await api.tabs.remove(tabId).catch(() => undefined);
      lastEnd = now();
    }
  }

  return {
    read(videoId) {
      // One tab at a time, even if the caller asks for several at once.
      const run = queue.then(() => readOne(videoId));
      queue = run.catch(() => undefined);
      return run;
    },
    close: async () => {
      await queue;
    },
  };
}

/** Firefox does not draw a video page in a background tab, so the page never shows its transcript button. */
export const FIREFOX_NO_TRANSCRIPTS = "Firefox does not read transcripts yet: it does not draw a video page in a background tab, so the page never shows its transcript button";

/**
 * How the panel asks attachFetchedTranscripts to use the tab reader: one tab, no retry, stop at a refusal.
 * readsTabs is false in Firefox: no tab is opened and the report says why the transcripts are missing.
 */
export function tabTranscriptOptions(reader: BrowserReader, sample: number, onProgress: (message: string) => void, readsTabs = true): TranscriptOptions {
  if (!readsTabs)
    return {
      sample,
      cache: true,
      direct: false,
      browser: false,
      offReason: FIREFOX_NO_TRANSCRIPTS,
      failedHint: "Run the check in Chrome or Edge, or check the channel with the command line tool and your own transcript files.",
      onProgress,
    };
  return {
    sample,
    cache: true,
    // A plain caption request from the extension is refused (exp=xpe); only the page itself can read it.
    direct: false,
    browser: true,
    openBrowser: async () => reader,
    workers: 1,
    retryEmpty: false,
    stopOnRefusal: true,
    browserStart: "Reading transcripts (opens each video in a background tab)",
    browserNote: "read from the video page in a background tab (it uses your YouTube session if you are signed in and may add the videos to your watch history)",
    failedHint: "Run the check again later, or check the channel with the command line tool and your own transcript files.",
    progressLine: (done, total) => `Reading transcripts: ${done} of ${total} (opens each video in a background tab)`,
    onProgress,
  };
}
