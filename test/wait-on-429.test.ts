// Spec 2026-12-11-wait-on-429 (#45). Fictional stubs only; the clock is injected so nothing sleeps.
import assert from "node:assert/strict";
import { test } from "node:test";
import { newWaitState, paced, Refused, getPage, type PageResponse } from "../src/ingest/pages.ts";

const res = (status: number, headers: Record<string, string> = {}): PageResponse => ({ ok: status < 400, status, text: async () => (status < 400 ? "<html>ok</html>" : ""), headers: { get: (n: string) => headers[n.toLowerCase()] ?? null } });
function clock() {
  const slept: number[] = [];
  const messages: string[] = [];
  const state = newWaitState({ sleep: async (ms) => void slept.push(ms), random: () => 0, onWait: (m) => messages.push(m) });
  return { slept, messages, state };
}
function sequence(statuses: (number | PageResponse)[]) {
  let i = 0;
  const calls: string[] = [];
  return { calls, fetcher: async (url: string) => (calls.push(url), typeof statuses[i] === "number" ? res(statuses[i++] as number) : (statuses[i++] as PageResponse)) };
}

test("a 429 then a 200 returns the page after one wait of 10 s, and says so (#45 test 1)", async () => {
  const { slept, messages, state } = clock();
  const s = sequence([429, 200]);
  const html = await getPage(paced(s.fetcher, { gapMs: 0, wait: state }), "https://www.youtube.com/watch?v=abcdefghijk");
  assert.equal(html, "<html>ok</html>");
  assert.deepEqual(slept, [10_000]);
  assert.equal(s.calls.length, 2);
  assert.match(messages[0]!, /YouTube asked to slow down; waiting 10 s \(try 2 of 4\)/);
  assert.equal(state.waits, 1);
  assert.equal(state.spentMs, 10_000);
});

test("jitter adds at most 20% to a wait", async () => {
  const slept: number[] = [];
  const state = newWaitState({ sleep: async (ms) => void slept.push(ms), random: () => 0.999 });
  await paced(sequence([429, 200]).fetcher, { gapMs: 0, wait: state })("https://www.youtube.com/");
  assert.ok(slept[0]! > 10_000 && slept[0]! <= 12_000, String(slept[0]));
});

test("Retry-After up to 120 s is honoured; longer falls back to the schedule (#45 test 2)", async () => {
  const a = clock();
  await paced(sequence([res(429, { "retry-after": "7" }), 200]).fetcher, { gapMs: 0, wait: a.state })("https://www.youtube.com/");
  assert.deepEqual(a.slept, [7_000]);
  const b = clock();
  await paced(sequence([res(429, { "retry-after": "600" }), 200]).fetcher, { gapMs: 0, wait: b.state })("https://www.youtube.com/");
  assert.deepEqual(b.slept, [10_000]);
  const c = clock();
  await paced(sequence([res(429, { "retry-after": "0" }), 200]).fetcher, { gapMs: 0, wait: c.state })("https://www.youtube.com/");
  assert.deepEqual(c.slept, [1_000], "Retry-After: 0 still waits a second");
});

test("four 429s in a row fail as before, after three waits (#45 test 3)", async () => {
  const { slept, state } = clock();
  const s = sequence([429, 429, 429, 429, 200]);
  await assert.rejects(getPage(paced(s.fetcher, { gapMs: 0, wait: state }), "https://www.youtube.com/watch?v=abcdefghijk"), (e: Error) => e instanceof Refused && /HTTP 429/.test(e.message));
  assert.deepEqual(slept, [10_000, 30_000, 90_000]);
  assert.equal(s.calls.length, 4);
});

test("once the run's 5 minutes of waiting are spent, a 429 fails at once (#45 test 4)", async () => {
  const { slept, state } = clock();
  state.spentMs = 295_000;
  const s = sequence([429, 200]);
  await assert.rejects(getPage(paced(s.fetcher, { gapMs: 0, wait: state }), "https://www.youtube.com/"), Refused);
  assert.deepEqual(slept, []);
  assert.equal(s.calls.length, 1);
});

test("403, 500 and a consent page are never retried (#45 test 5)", async () => {
  for (const r of [res(403), res(500), { ok: true, status: 200, text: async () => '<a href="https://consent.youtube.com/">' } as PageResponse]) {
    const { slept, state } = clock();
    const s = sequence([r, 200]);
    await assert.rejects(getPage(paced(s.fetcher, { gapMs: 0, wait: state }), "https://www.youtube.com/watch?v=abcdefghijk"), Refused);
    assert.equal(s.calls.length, 1);
    assert.deepEqual(slept, []);
  }
});

test("a wait holds back the requests queued behind it: one request at a time", async () => {
  const { state } = clock();
  let inFlight = 0;
  let most = 0;
  let n = 0;
  const fetcher = async () => {
    inFlight++;
    most = Math.max(most, inFlight);
    await new Promise((r) => setTimeout(r, 1));
    inFlight--;
    return res(n++ === 0 ? 429 : 200);
  };
  const f = paced(fetcher, { gapMs: 0, wait: state });
  await Promise.all([f("https://www.youtube.com/1"), f("https://www.youtube.com/2"), f("https://www.youtube.com/3")]);
  assert.equal(most, 1);
  assert.equal(n, 4);
});

test("the limits line appears only when the run waited (#45 test 6)", async () => {
  const { waitNote } = await import("../src/ingest/pages.ts");
  const { state } = clock();
  assert.equal(waitNote(state), undefined);
  state.waits = 3;
  state.spentMs = 130_000;
  assert.equal(waitNote(state), "YouTube asked to slow down 3 times; the run waited 2 min 10 s.");
  state.waits = 1;
  state.spentMs = 10_000;
  assert.equal(waitNote(state), "YouTube asked to slow down once; the run waited 10 s.");
});

test("--pace and fetch.paceSeconds accept 0.5 to 10 seconds (#45 test 7)", async () => {
  const { parsePace, resolveConfig, DEFAULT_CONFIG } = await import("../src/config.ts");
  assert.equal(DEFAULT_CONFIG.fetch.paceSeconds, 0.5);
  assert.equal(parsePace("2"), 2);
  assert.equal(parsePace(0.5), 0.5);
  for (const bad of ["0.1", "11", "fast", -1]) assert.throws(() => parsePace(bad), /--pace must be a number of seconds from 0\.5 to 10/);
  assert.throws(() => resolveConfig({ fetch: { paceSeconds: 30 } }), /from 0\.5 to 10/);
});

test("--pace 2 spaces requests at least 2 s apart", async () => {
  const times: number[] = [];
  const f = paced(async () => (times.push(Date.now()), res(200)), { gapMs: 200 });
  await Promise.all([f("https://www.youtube.com/1"), f("https://www.youtube.com/2")]);
  assert.ok(times[1]! - times[0]! >= 190);
});

test("the extension waits out a 429 the same way as the CLI (#45 test 8)", async () => {
  const { routedFetch, startWaitBudget } = await import("../extension/paced-fetch.ts");
  const answers = [429, 429, 200];
  const run = async (f: (url: string) => Promise<PageResponse>) => {
    const s = sequence([...answers]);
    const slept: number[] = [];
    return { s, slept, f };
  };
  // CLI
  const cli = await run(() => Promise.resolve(res(0)));
  const cliState = newWaitState({ sleep: async (ms) => void cli.slept.push(ms), random: () => 0 });
  await paced(cli.s.fetcher, { gapMs: 0, wait: cliState })("https://www.youtube.com/watch?v=abcdefghijk");
  // Extension, with fetch stubbed
  const extSlept: number[] = [];
  const ext = sequence([...answers]);
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string) => ext.fetcher(String(url))) as typeof fetch;
  try {
    const state = startWaitBudget({ sleep: async (ms) => void extSlept.push(ms), random: () => 0 });
    const r = await routedFetch("https://www.youtube.com/watch?v=abcdefghijk");
    assert.equal(r.status, 200);
    assert.equal(state.waits, 2);
  } finally {
    globalThis.fetch = original;
  }
  assert.deepEqual(extSlept, cli.slept);
  assert.deepEqual(extSlept, [10_000, 30_000]);
  assert.equal(ext.calls.length, cli.s.calls.length);
});
