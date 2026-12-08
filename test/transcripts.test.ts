// Pages and scripts are invented. No real channel or video is named.
import "../src/platform-node.ts";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { deepIds } from "../src/actions.ts";
import { auditChannel, auditChannelInternal } from "../src/channel.ts";
import { resolveConfig } from "../src/config.ts";
import { channelReportMarkdown } from "../src/report.ts";
import { attachFetchedTranscripts, openBrowser, parseJson3, parseTranscriptPanel, pickSpread, type BrowserReader } from "../src/ingest/transcripts.ts";
import type { ChannelSnapshot, Video } from "../src/types.ts";

const TOPICS = ["harbour", "lighthouse", "tidepool", "estuary", "saltmarsh", "breakwater", "ferry", "shipyard", "seawall", "lagoon", "reef", "delta", "fjord", "inlet"];
// Each script has its own words in its own order, so no two share phrasing.
const script = (i: number) => Array.from({ length: 90 }, (_, k) => `${TOPICS[(i * 3 + k * (i + 2)) % TOPICS.length]}${(k * (i + 5)) % 17}`).join(" ");
// One outline for every video: the same 240 words in the same order, with only the subject swapped in every twentieth place.
const templated = (i: number) => Array.from({ length: 240 }, (_, k) => (k % 20 === 7 ? TOPICS[i]! : `word${k}`)).join(" ");
const videos = (n: number): Video[] => Array.from({ length: n }, (_, i) => ({ id: `vid${String(i).padStart(8, "0")}`, title: `A different story ${TOPICS[i % TOPICS.length]} ${i}`, publishedAt: new Date(Date.UTC(2026, 0, 1 + i * 9)).toISOString(), description: `What video ${i} covers, in its own words, with enough detail.` }));
const snapshot = (n: number, over: Partial<Video> = {}): ChannelSnapshot => ({ channel: { id: "UCfictional0000000000000", title: "Tidepool Atlas" }, source: "public-pages", videos: videos(n).map((v) => ({ ...v, ...over })) });
const noPages = async () => ({ ok: false, status: 404, text: async () => "" });
const reader = (text: (id: string) => { text?: string; cues?: { t: number; text: string }[]; reason?: string }, log: string[] = []): (() => Promise<BrowserReader>) => async () => ({
  read: async (id) => (log.push(id), text(id)),
  close: async () => void log.push("closed"),
});
const withCache = async (fn: () => Promise<void>) => {
  const dir = mkdtempSync(join(tmpdir(), "unslop-cache-"));
  process.env.UNSLOP_CACHE_DIR = dir;
  try {
    await fn();
  } finally {
    delete process.env.UNSLOP_CACHE_DIR;
    rmSync(dir, { recursive: true, force: true });
  }
};
const base = { sample: 6, cache: false, direct: true, browser: true };

test("caption formats and the spread of the sample", () => {
  assert.equal(parseJson3(JSON.stringify({ events: [{ segs: [{ utf8: "hello " }, { utf8: "there" }] }, { tStartMs: 5 }, { segs: [{ utf8: "\nfriend" }] }] })), "hello there friend");
  assert.equal(parseJson3(""), "");
  // The shape seen live: the line is simpleText, beside a style name that must never be read as speech.
  assert.equal(parseTranscriptPanel({ x: [{ transcriptSegmentViewModel: { simpleText: "so [music] plants", style: "TIMELINE_VIEW_STYLE_MODERN_INLINE_TIMESTAMPS", timestamp: "0:07", timestampA11yLabel: "7 seconds" } }, { transcriptSegmentViewModel: { simpleText: "grow", style: "TIMELINE_VIEW_STYLE_MODERN_INLINE_TIMESTAMPS", timestamp: "0:09" } }] }), "so plants grow");
  assert.equal(parseTranscriptPanel({ actions: [{ x: { transcriptSegmentRenderer: { snippet: { runs: [{ text: "first" }, { text: " line" }] } } } }, { transcriptSegmentRenderer: { snippet: { simpleText: "second line" } } }] }), "first line second line");
  assert.equal(parseTranscriptPanel({ error: { code: 400 } }), "");
  // The newer panel: the spoken line sits beside a time and the same time in words, under field names that may change.
  const seg = (at: string, words: string, line: string) => ({ timelineItemViewModel: { contentItems: [{ transcriptSegmentViewModel: { startTimeText: { content: at }, accessibilityLabel: `${words} ${line}`, simpleTimestampA11y: words, body: { content: line }, onTap: { innertubeCommand: { watchEndpoint: { videoId: "a-long-identifier-that-is-not-speech-at-all" } } } } }] } });
  assert.equal(parseTranscriptPanel({ content: [seg("0:00", "0 seconds", "the tide comes in"), seg("1:07", "1 minute, 7 seconds", "and goes out again")] }), "the tide comes in and goes out again");
  assert.deepEqual(pickSpread([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3), [0, 5, 10]);
  assert.deepEqual(pickSpread([1, 2], 5), [1, 2]);
});

test("locked captions are read through the browser, spread over the history, and distinct scripts give No flags", async () => {
  const log: string[] = [];
  const snap = await attachFetchedTranscripts(snapshot(30, { captions: "locked" }), noPages, { ...base, openBrowser: reader((id) => ({ text: script(Number(id.slice(3))) }), log) });
  const got = snap.videos.filter((v) => v.transcript);
  assert.equal(got.length, 6);
  assert.ok(got.every((v) => v.transcriptSource === "browser"));
  assert.ok(snap.videos[0]!.transcript && snap.videos[29]!.transcript, "oldest and newest are both in the sample");
  assert.equal(log.at(-1), "closed");
  assert.match(snap.notes!.at(-1)!, /Transcripts for 6 videos spread over the channel's history: 6 read from the video page in a hidden Chrome window\./);
  const report = auditChannel(snap);
  const scripts = report.signals.find((s) => s.id === "script-repetition")!;
  assert.equal(scripts.level, "pass");
  assert.equal(report.transcriptsAnalyzed, 6);
  assert.ok(report.limits.some((l) => /6 of them captions read from YouTube/.test(l)));
});

test("a reused outline in fetched captions is Low risk, never High risk; from the owner's files too, until calibration backs the rule", async () => {
  const snap = await attachFetchedTranscripts(snapshot(12, { captions: "locked" }), noPages, { ...base, openBrowser: reader((id) => ({ text: templated(Number(id.slice(3))) })) });
  const fetched = auditChannel(snap).signals.find((s) => s.id === "script-repetition")!;
  assert.equal(fetched.level, "review");
  assert.ok(auditChannelInternal(snap).strengths["script-repetition"]! > 40);
  assert.match(fetched.summary, /shown as Low risk, not High risk/);
  const own = auditChannel({ ...snap, videos: snap.videos.map((v) => ({ ...v, transcriptSource: v.transcript ? ("file" as const) : undefined })) }).signals.find((s) => s.id === "script-repetition")!;
  assert.equal(own.level, "review");
  assert.match(own.summary, /not backed by calibration yet/);
});

test("when nothing can be read the script check says not measured, with the reason, and is never No flags", async () => {
  const noChrome = await attachFetchedTranscripts(snapshot(10, { captions: "locked" }), noPages, { ...base, openBrowser: async () => ({ reason: "Google Chrome was not found on this machine" }) });
  assert.ok(noChrome.videos.filter((v) => v.transcriptStatus === "could-not-fetch").length === 6 && !noChrome.videos.some((v) => v.transcript));
  assert.match(noChrome.notes!.at(-1)!, /6 could not be read \(6: Google Chrome was not found on this machine\)\. Bring those as files with --transcripts/);
  const report = auditChannel(noChrome);
  const scripts = report.signals.find((s) => s.id === "script-repetition")!;
  assert.equal(scripts.verdict, "Not measured");
  assert.match(scripts.summary, /not measured: 0 usable transcript\(s\) were found.*6 could not be read.*not a "No flags"/);
  assert.ok(report.limits.some((l) => /Script repetition was not measured/.test(l)));

  // The browser route turned off: nothing is started.
  let started = false;
  const off = await attachFetchedTranscripts(snapshot(10, { captions: "locked" }), noPages, { ...base, browser: false, openBrowser: async () => ((started = true), { reason: "x" }) });
  assert.equal(started, false);
  assert.match(off.notes!.at(-1)!, /browser route is turned off/);

  // Three failures in a row with no success: the rest are not asked. Each of the three is tried twice (#44).
  const log: string[] = [];
  const stuck = await attachFetchedTranscripts(snapshot(20, { captions: "locked" }), noPages, { ...base, sample: 12, show: true, openBrowser: reader(() => ({ reason: "the page has no transcript button" }), log) });
  assert.equal(log.filter((x) => x !== "closed").length, 6);
  assert.equal(stuck.videos.filter((v) => v.transcriptStatus === "could-not-fetch").length, 12);

  // Videos without captions are not sent to the browser at all.
  const silent = await attachFetchedTranscripts(snapshot(10, { captions: "none" }), noPages, { ...base, openBrowser: async () => ((started = true), { reason: "x" }) });
  assert.equal(started, false);
  assert.ok(silent.videos.filter((v) => v.transcriptStatus === "no-captions").length === 6);
});

test("the owner's files win and count toward the sample; an open caption track is read without a browser", async () => {
  const mine = snapshot(10, { captions: "locked" });
  mine.videos[2]!.transcript = script(2);
  mine.videos[3]!.transcript = script(3);
  const log: string[] = [];
  const snap = await attachFetchedTranscripts(mine, noPages, { ...base, sample: 5, openBrowser: reader((id) => ({ text: script(Number(id.slice(3))) }), log) });
  assert.equal(snap.videos[2]!.transcriptSource, "file");
  assert.equal(log.filter((x) => x !== "closed").length, 3);
  assert.match(snap.notes!.at(-1)!, /2 from your files, 3 read from the video page/);

  const track = "https://www.youtube.com/api/timedtext?v=x&lang=en";
  const page = `<html><script>var ytInitialPlayerResponse = ${JSON.stringify({ videoDetails: { videoId: "x", lengthSeconds: "60" }, captions: { playerCaptionsTracklistRenderer: { captionTracks: [{ languageCode: "en", baseUrl: track }] } } })};</script></html>`;
  const asked: string[] = [];
  const pages = async (url: string) => {
    asked.push(url);
    return { ok: true, status: 200, text: async () => (url.startsWith(track) ? JSON.stringify({ events: [{ segs: [{ utf8: script(asked.length) }] }] }) : page) };
  };
  const open = await attachFetchedTranscripts(snapshot(4), pages, { ...base, openBrowser: async () => assert.fail("no browser needed") });
  assert.ok(open.videos.every((v) => v.transcriptSource === "captions"));
  assert.ok(asked.some((u) => u.endsWith("&fmt=json3")));
});

test("the cache makes a second run read nothing again", async () => {
  await withCache(async () => {
    const log: string[] = [];
    const opts = { ...base, cache: true, openBrowser: reader((id) => ({ text: script(Number(id.slice(3))) }), log) };
    await attachFetchedTranscripts(snapshot(10, { captions: "locked" }), noPages, opts);
    assert.equal(readdirSync(join(process.env.UNSLOP_CACHE_DIR!, "transcripts")).length, 6);
    const before = log.length;
    const again = await attachFetchedTranscripts(snapshot(10, { captions: "locked" }), noPages, opts);
    assert.equal(log.length, before);
    assert.ok(again.videos.filter((v) => v.transcriptSource === "cache").length === 6);
    assert.match(again.notes!.at(-1)!, /6 from this machine's cache/);
  });
});

test("the times of a transcript are cached beside it and come back with it", async () => {
  await withCache(async () => {
    const opts = { ...base, sample: 1, cache: true, openBrowser: reader((id) => ({ text: script(1), cues: [{ t: 0, text: script(1).slice(0, 40) }, { t: 12.5, text: script(1).slice(40) }] })) };
    const first = await attachFetchedTranscripts(snapshot(1, { captions: "locked" }), noPages, opts);
    assert.equal(first.videos[0]!.transcriptCues?.[1]?.t, 12.5);
    const again = await attachFetchedTranscripts(snapshot(1, { captions: "locked" }), noPages, { ...opts, openBrowser: async () => assert.fail("cached") });
    assert.equal(again.videos[0]!.transcriptSource, "cache");
    assert.equal(again.videos[0]!.transcriptCues?.[1]?.t, 12.5);
  });
});

test("a cached transcript without times is read again when times are needed (a draft's own captions, #92)", async () => {
  await withCache(async () => {
    const plain = { ...base, sample: 1, cache: true, openBrowser: reader(() => ({ text: script(1) })) };
    await attachFetchedTranscripts(snapshot(1, { captions: "locked" }), noPages, plain);
    const log: string[] = [];
    const timed = { ...plain, needCues: true, openBrowser: reader(() => ({ text: script(1), cues: [{ t: 0, text: script(1) }] }), log) };
    const again = await attachFetchedTranscripts(snapshot(1, { captions: "locked" }), noPages, timed);
    assert.equal(again.videos[0]!.transcriptSource, "browser");
    assert.equal(again.videos[0]!.transcriptCues?.[0]?.t, 0);
    // Without needCues the cached text is used as before.
    const cached = await attachFetchedTranscripts(snapshot(1, { captions: "locked" }), noPages, { ...plain, openBrowser: async () => assert.fail("cached") });
    assert.equal(cached.videos[0]!.transcriptSource, "cache");
  });
});

test("the installed Chrome reads a transcript panel from a page, hidden, and leaves nothing behind", async (t) => {
  const panel = { actions: [{ updateEngagementPanelAction: { content: { transcriptRenderer: { body: { transcriptSegmentListRenderer: { initialSegments: [{ transcriptSegmentRenderer: { snippet: { runs: [{ text: "the tide comes in" }] } } }, { transcriptSegmentRenderer: { startMs: "4000", snippet: { runs: [{ text: "and goes out again" }] } } }] } } } } } }] };
  const html = (kind: string) =>
    kind === "none"
      ? "<html><body><p>No captions here</p></body></html>"
      : kind === "modern"
        ? `<html><body><ytd-video-description-transcript-section-renderer><button onclick="fetch('/youtubei/v1/get_panel',{method:'POST'}).then(()=>{document.getElementById('p').hidden=false})">Show transcript</button></ytd-video-description-transcript-section-renderer>
           <div id="p" hidden><transcript-segment-view-model><div>0:00</div><div>0 seconds</div><span>a newer panel</span></transcript-segment-view-model><transcript-segment-view-model><div>0:07</div><div>7 seconds</div><span>read from the screen</span></transcript-segment-view-model></div></body></html>`
      : `<html><body><div id="description-inline-expander"><button id="expand" onclick="document.getElementById('more').hidden=false">more</button></div>
         <div id="more" hidden><button aria-label="Show transcript" onclick="${kind === "dom" ? "document.getElementById('panel').hidden=false" : "fetch('/youtubei/v1/get_transcript',{method:'POST'})"}">Show transcript</button></div>
         <div id="panel" hidden><ytd-transcript-segment-renderer><div class="segment-text">read from</div></ytd-transcript-segment-renderer><ytd-transcript-segment-renderer><div class="segment-timestamp">1:02</div><div class="segment-text">the panel itself</div></ytd-transcript-segment-renderer></div></body></html>`;
  const server = createServer((req, res) => {
    if (req.url?.includes("get_panel")) res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ responseContext: { visitorData: "x" } }));
    else if (req.url?.includes("get_transcript")) res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(panel));
    else res.writeHead(200, { "content-type": "text/html" }).end(html(req.url!.slice(1)));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as { port: number }).port;
  const browser = await openBrowser({ watchUrl: (id) => `http://127.0.0.1:${port}/${id}`, timeoutMs: 3_000 });
  try {
    if ("reason" in browser) return t.skip(browser.reason);
    // The times come along with the text, so a draft report can point at the moment in the video.
    assert.deepEqual(await browser.read("answer"), { text: "the tide comes in and goes out again", cues: [{ t: 0, text: "the tide comes in" }, { t: 4, text: "and goes out again" }] });
    assert.deepEqual(await browser.read("dom"), { text: "read from the panel itself", cues: [{ t: 0, text: "read from" }, { t: 62, text: "the panel itself" }] });
    assert.deepEqual(await browser.read("modern"), { text: "a newer panel read from the screen", cues: [{ t: 0, text: "a newer panel" }, { t: 7, text: "read from the screen" }] });
    assert.deepEqual(await browser.read("none"), { reason: "the page has no transcript button" });
  } finally {
    if (!("reason" in browser)) await browser.close();
    server.close();
  }
});

test("--deep reads a transcript for every closely checked video, not a spread sample", async () => {
  const log: string[] = [];
  const full = snapshot(40, { captions: "locked" });
  const only = deepIds(full, resolveConfig({ recentVideos: 20, mostViewedVideos: 10 }));
  assert.equal(only.length, 20);
  const snap = await attachFetchedTranscripts(full, noPages, { ...base, sample: 12, only, openBrowser: reader((id) => ({ text: script(Number(id.slice(3))) }), log) });
  const got = snap.videos.filter((v) => v.transcript).map((v) => v.id).sort();
  assert.deepEqual(got, [...only].sort());
  assert.equal(log.filter((x) => x !== "closed").length, 20);
});

test("a partial snapshot never gets No flags: the report says it could not check everything and to run again (#44)", () => {
  const snap = snapshot(12);
  snap.videos = snap.videos.map((v, i) => ({ ...v, transcript: script(i), transcriptSource: "captions" as const }));
  const clean = auditChannel(snap);
  assert.equal(clean.verdict, "No flags");
  assert.equal(clean.partial, undefined);
  const partial = auditChannel({ ...snap, incomplete: ["the upload history: YouTube answered HTTP 429."] });
  assert.equal(partial.verdict, "Not enough data");
  assert.equal(partial.partial, true);
  assert.equal(partial.summary.verdict, "Not enough data");
  assert.deepEqual(partial.summary.partial, ["the upload history: YouTube answered HTTP 429."]);
  assert.equal(clean.summary.partial, undefined);
  assert.deepEqual(partial.partialReasons, ["the upload history: YouTube answered HTTP 429."]);
  assert.match(partial.overall.summary, /could not be checked fully because part of the reads did not complete.*not a "No flags" result\. Run again later/);
  assert.match(partial.limits[0]!, /^Partial check:/);
  const md = channelReportMarkdown(partial);
  assert.match(md.split("\n").slice(0, 6).join(" "), /Partial check/);
});

test("a partial snapshot that still shows a problem keeps the flag and is marked partial (#44)", () => {
  const snap = snapshot(12);
  snap.videos = snap.videos.map((v, i) => ({ ...v, transcript: templated(i), transcriptSource: "file" as const }));
  const partial = auditChannel({ ...snap, incomplete: ["comments: YouTube showed a consent or verification page."] });
  assert.equal(partial.verdict, "Needs fixing");
  assert.equal(partial.partial, true);
});

test("a transcript read that finds no button is tried once more before the video counts as having no captions (#44)", async () => {
  await withCache(async () => {
    const log: string[] = [];
    const tries = new Map<string, number>();
    // The first try on every video finds no button (a page still loading); the second reads the transcript.
    const snap = await attachFetchedTranscripts(snapshot(6, { captions: "open" }), noPages, {
      ...base,
      direct: false,
      openBrowser: reader((id) => {
        const n = (tries.get(id) ?? 0) + 1;
        tries.set(id, n);
        return n === 1 ? { reason: "the page has no transcript button" } : { text: script(Number(id.slice(3))) };
      }, log),
    });
    assert.equal(snap.videos.filter((v) => v.transcript).length, 6);
    assert.equal(snap.videos.filter((v) => v.transcriptStatus === "no-captions").length, 0);
    assert.equal(log.filter((x) => x !== "closed").length, 12);
    // A video that really has no transcript is tried twice, then counted as no captions, not as a failed read.
    const none = await attachFetchedTranscripts(snapshot(6, { captions: "open" }), noPages, { ...base, direct: false, openBrowser: reader(() => ({ reason: "the page has no transcript button" })) });
    assert.equal(none.videos.filter((v) => v.transcriptStatus === "no-captions").length, 6);
    assert.equal(none.incomplete, undefined);
  });
});

test("most transcripts lost to a block marks the snapshot incomplete (#44)", async () => {
  await withCache(async () => {
    const blocked = await attachFetchedTranscripts(snapshot(10, { captions: "locked" }), noPages, { ...base, openBrowser: reader(() => ({ reason: "YouTube showed a consent or verification page; run again with --show-browser to answer it" })) });
    assert.match(blocked.incomplete!.join(" "), /transcripts: .*could not be read/);
  });
});

test("transcripts too short to compare are counted apart, so the not-measured line agrees with the check (#70)", () => {
  // Three videos have a transcript, but two are a few words long (a jingle, a one-line short): only one can be compared.
  const short = "music plays over the closing card";
  const snap = snapshot(8);
  snap.videos = snap.videos.map((v, i) => (i === 0 ? { ...v, transcript: script(0), transcriptSource: "captions" as const } : i < 3 ? { ...v, transcript: short, transcriptSource: "captions" as const } : { ...v, transcriptStatus: "no-captions" as const }));
  const scripts = auditChannel(snap).signals.find((s) => s.id === "script-repetition")!;
  assert.equal(scripts.verdict, "Not measured");
  assert.match(scripts.summary, /not measured: 1 usable transcript\(s\) were found and at least 2 are needed\. 2 more were too short to compare \(under 50 words\)\./);
  assert.doesNotMatch(scripts.summary, /3 usable/);
});

// #127: the extension reads one background tab at a time, never retries, and stops at the first consent page.
test("one-tab reading: one page at a time, no retry, a refusal stops the rest, a missing reply is not read", async () => {
  let open = 0;
  let most = 0;
  const log: string[] = [];
  const oneTab = async (): Promise<BrowserReader> => ({
    read: async (id) => {
      log.push(id);
      most = Math.max(most, ++open);
      await new Promise((r) => setTimeout(r, 5));
      open--;
      const n = Number(id.slice(3));
      if (n === 0) return {}; // no reply at all
      if (n === 5) return { reason: "YouTube showed a consent or verification page" };
      return { text: script(n) };
    },
    close: async () => void log.push("closed"),
  });
  const opts = { ...base, sample: 8, workers: 1, retryEmpty: false, stopOnRefusal: true, browserNote: "read from the video page in a background tab", openBrowser: oneTab };
  const progress: string[] = [];
  const snap = await attachFetchedTranscripts(snapshot(8, { captions: "locked" }), noPages, { ...opts, onProgress: (m: string) => progress.push(m), progressLine: (d: number, n: number) => `Reading transcripts: ${d} of ${n} (opens each video in a background tab)` });
  assert.ok(progress.includes("Reading transcripts: 3 of 8 (opens each video in a background tab)"), progress.join(" | "));
  assert.equal(most, 1, "one page at a time");
  const reads = log.filter((x) => x !== "closed");
  assert.equal(reads.length, new Set(reads).size, "no video is asked twice");
  assert.equal(reads.includes("vid00000006"), false, "nothing is asked after a refusal");
  const byId = new Map(snap.videos.map((v) => [v.id, v]));
  assert.equal(byId.get("vid00000000")!.transcriptStatus, "could-not-fetch", "a missing reply is not read, never no captions");
  assert.equal(byId.get("vid00000006")!.transcriptStatus, "could-not-fetch");
  assert.equal(byId.get("vid00000001")!.transcriptSource, "browser");
  assert.match(snap.notes!.join(" "), /read from the video page in a background tab/);
  assert.match(snap.notes!.join(" "), /reading stopped after YouTube refused/);
});

test("a watch page that does not play (a sign-in or bot check) says nothing about captions: the video goes to the browser, not to no captions", async () => {
  // The shape a signed-out request can get instead of the video: the details are there, the captions are not.
  const blocked = `<html><script>var ytInitialPlayerResponse = ${JSON.stringify({ playabilityStatus: { status: "LOGIN_REQUIRED", reason: "Sign in to confirm that this is not automated" }, videoDetails: { videoId: "x", lengthSeconds: "60" } })};</script></html>`;
  const pages = async () => ({ ok: true, status: 200, text: async () => blocked });
  const log: string[] = [];
  const snap = await attachFetchedTranscripts(snapshot(4), pages, { ...base, sample: 4, openBrowser: reader((id) => ({ text: script(Number(id.slice(3))) }), log) });
  assert.equal(snap.videos.filter((v) => v.transcriptStatus === "no-captions").length, 0);
  assert.ok(snap.videos.every((v) => v.transcriptSource === "browser"));
  assert.ok(snap.videos.every((v) => v.captions === undefined));

  // A page that plays and lists no track is still a video without captions.
  const plays = `<html><script>var ytInitialPlayerResponse = ${JSON.stringify({ playabilityStatus: { status: "OK" }, videoDetails: { videoId: "x", lengthSeconds: "60" } })};</script></html>`;
  const none = await attachFetchedTranscripts(snapshot(4), async () => ({ ok: true, status: 200, text: async () => plays }), { ...base, sample: 4, openBrowser: async () => assert.fail("no browser needed") });
  assert.equal(none.videos.filter((v) => v.transcriptStatus === "no-captions").length, 4);
});
