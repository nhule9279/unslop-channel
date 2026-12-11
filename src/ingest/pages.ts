/**
 * Shared plumbing for reading public YouTube pages without a key: the same pages and the
 * same requests a signed-out browser makes. Nothing here signs in or solves a challenge.
 * An HTTP 429 ("too many requests") is waited out a few times within a budget for the run
 * (spec 2026-12-11-wait-on-429); every other refusal, a consent or bot-check page included,
 * is never retried: the caller gets a Refused error and stops.
 */

export interface PageResponse {
  ok: boolean;
  status: number;
  text(): Promise<string>;
  /** Response headers, when the fetcher passes them on (only Retry-After is read). */
  headers?: { get(name: string): string | null };
}
export type PageFetcher = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<PageResponse>;

/** YouTube refused or changed something. Callers stop fetching that kind of data and say so in the report. */
export class Refused extends Error {}

/** Waits after a 429, before trying the same request again (spec 2026-12-11-wait-on-429). */
export const WAIT_SCHEDULE_MS = [10_000, 30_000, 90_000];
/** A Retry-After longer than this is not honoured; the schedule is used instead. */
export const MAX_RETRY_AFTER_MS = 120_000;
/** The most a whole run waits on 429s. */
export const RUN_WAIT_BUDGET_MS = 300_000;

/** How much one run has waited on 429s so far. One per channel check, shared by every reader in it. */
export interface WaitState {
  budgetMs: number;
  spentMs: number;
  waits: number;
  sleep: (ms: number) => Promise<void>;
  random: () => number;
  onWait?: (message: string) => void;
}

export function newWaitState(opts: Partial<Omit<WaitState, "spentMs" | "waits">> = {}): WaitState {
  return { budgetMs: RUN_WAIT_BUDGET_MS, sleep: (ms) => new Promise((r) => setTimeout(r, ms)), random: Math.random, ...opts, spentMs: 0, waits: 0 };
}

function retryAfterMs(res: PageResponse): number | undefined {
  const v = res.headers?.get("retry-after")?.trim();
  if (!v || !/^\d+$/.test(v)) return undefined;
  // A Retry-After of 0 still waits a second, so that a retry is never sent at once.
  const ms = Math.max(Number(v) * 1000, 1000);
  return ms <= MAX_RETRY_AFTER_MS ? ms : undefined;
}

/** Sends a request; on HTTP 429 waits and sends it again, at most three more times and within the run's budget. Any other answer is returned as it is. */
export async function sendWithWaits(send: () => Promise<PageResponse>, state: WaitState): Promise<PageResponse> {
  for (let attempt = 0; ; attempt++) {
    const res = await send();
    if (res.status !== 429 || attempt >= WAIT_SCHEDULE_MS.length) return res;
    const ms = retryAfterMs(res) ?? Math.round(WAIT_SCHEDULE_MS[attempt]! * (1 + 0.2 * state.random()));
    if (state.spentMs + ms > state.budgetMs) return res;
    state.onWait?.(`YouTube asked to slow down; waiting ${Math.round(ms / 1000)} s (try ${attempt + 2} of ${WAIT_SCHEDULE_MS.length + 1})`);
    state.spentMs += ms;
    state.waits++;
    await state.sleep(ms);
  }
}

/** The limits line for a run that waited, or undefined when it did not. */
export function waitNote(state: WaitState | undefined): string | undefined {
  if (!state?.waits) return undefined;
  const s = Math.round(state.spentMs / 1000);
  const time = s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`;
  return `YouTube asked to slow down ${state.waits === 1 ? "once" : `${state.waits} times`}; the run waited ${time}.`;
}

export interface PaceOptions {
  /** Least time between two requests. */
  gapMs?: number;
  /** Wait out 429s with this run's budget. Without it a 429 is returned at once, as before. */
  wait?: WaitState;
}

/** One request at a time, at least gapMs apart. A wait on a 429 holds back the requests behind it. */
export function paced(fetcher: PageFetcher, opts: number | PaceOptions = 500): PageFetcher {
  const { gapMs = 500, wait } = typeof opts === "number" ? { gapMs: opts } : opts;
  let queue: Promise<unknown> = Promise.resolve();
  let last = 0;
  return (url, init) => {
    const run = queue.then(async () => {
      const send = async () => {
        const gap = last + gapMs - Date.now();
        if (gap > 0) await new Promise((r) => setTimeout(r, gap));
        last = Date.now();
        return fetcher(url, init);
      };
      return wait ? sendWithWaits(send, wait) : send();
    });
    queue = run.catch(() => undefined);
    return run;
  };
}

/** The JSON object that follows a marker such as "var ytInitialData = " in a page. */
export function jsonAfter(html: string, marker: string): unknown {
  const at = html.indexOf(marker);
  if (at < 0) return undefined;
  const start = html.indexOf("{", at);
  if (start < 0) return undefined;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let k = start; k < html.length; k++) {
    const c = html[k];
    if (inString) {
      if (escaped) escaped = false;
      else if (c === "\\") escaped = true;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) {
      try {
        return JSON.parse(html.slice(start, k + 1));
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

/** Every value stored under `key`, anywhere in a JSON tree. Page layouts move; key names move less. */
export function findAll(node: unknown, key: string, out: unknown[] = []): unknown[] {
  if (node && typeof node === "object") {
    if (!Array.isArray(node) && key in node) out.push((node as Record<string, unknown>)[key]);
    for (const v of Object.values(node)) findAll(v, key, out);
  }
  return out;
}

export interface PageConfig {
  apiKey: string;
  clientVersion: string;
}

/** The public web client settings every YouTube page carries, needed to ask for "the next page". */
export function pageConfig(html: string): PageConfig | undefined {
  const apiKey = html.match(/"INNERTUBE_API_KEY":"([\w-]+)"/)?.[1];
  const clientVersion = html.match(/"INNERTUBE_CLIENT_VERSION":"([\w.]+)"/)?.[1];
  return apiKey && clientVersion ? { apiKey, clientVersion } : undefined;
}

/** Ask for a continuation the way the page itself does when a viewer scrolls. */
export async function continuation(fetcher: PageFetcher, cfg: PageConfig, path: "browse" | "next", token: string): Promise<unknown> {
  const res = await fetcher(`https://www.youtube.com/youtubei/v1/${path}?key=${cfg.apiKey}&prettyPrint=false`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ context: { client: { clientName: "WEB", clientVersion: cfg.clientVersion, hl: "en" } }, continuation: token }),
  });
  if (!res.ok) throw new Refused(`YouTube answered HTTP ${res.status}.`);
  try {
    return JSON.parse(await res.text());
  } catch {
    throw new Refused("YouTube's answer could not be read.");
  }
}

export async function getPage(fetcher: PageFetcher, url: string): Promise<string> {
  const res = await fetcher(url);
  if (!res.ok) throw new Refused(`YouTube answered HTTP ${res.status}.`);
  const html = await res.text();
  if (/consent\.youtube\.com|\/sorry\/index/.test(html.slice(0, 5000)) && !html.includes("ytInitialData")) throw new Refused("YouTube showed a consent or verification page instead of the video page.");
  return html;
}

const str = (x: unknown): string | undefined => (typeof x === "string" ? x : undefined);
export const tokensIn = (node: unknown): string[] => findAll(node, "continuationCommand").map((c) => str((c as { token?: unknown }).token)).filter((t): t is string => !!t);
