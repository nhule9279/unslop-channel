import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { draftCheck } from "../src/actions.ts";
import { DEFAULT_CONFIG, resolveConfig } from "../src/config.ts";
import { competitorCheck, verbatimShare, withoutQuotes } from "../src/gate/content.ts";
import { ageInYears, parseSearch, pickCompetitors } from "../src/ingest/search.ts";

// Fictional videos, channels and scripts only (#90 item 2).
const OWN = "UCfictionalharbour00000a";
const OTHER = "UCfictionalrival0000000b";
const S = (n: number, topic: string) => Array.from({ length: n }, (_, i) => `The ${topic} record number ${i + 1} tells of a ${["quiet", "stormy", "bright", "grey", "long"][i % 5]} season when the crew of the ${["Wren", "Kestrel", "Otter", "Heron", "Puffin"][i % 5]} mended nets by lamplight and argued about the tide tables until dawn.`).join(" ");
const RIVAL = S(14, "harbour");
const OWN_WORDS = "Our own research started in the county archive, where a clerk showed us a box of letters nobody had opened since the war. We read every one, and three of them changed what we thought about the ferry, the bridge and the night the lamp went dark. Then we walked the old towpath with a retired pilot who still remembers the bells.";
// About 30% of the draft is the rival's narration read word for word.
const COPIED = RIVAL.split(" ").slice(0, 90).join(" ");
const DRAFT = `${OWN_WORDS} ${OWN_WORDS.replace(/research/g, "work")} ${COPIED}`;

const hit = (id: string, title: string, channel: string, length: string, published: string) => ({
  videoRenderer: { videoId: id, title: { runs: [{ text: title }] }, ownerText: { runs: [{ text: "x", navigationEndpoint: { browseEndpoint: { browseId: channel } } }] }, lengthText: { simpleText: length }, publishedTimeText: { simpleText: published } },
});
const SEARCH = { contents: { items: [hit("ownVideo001", "Our own harbour video", OWN, "12:00", "1 year ago"), hit("shortClip01", "Harbour in 60 seconds", OTHER, "0:58", "2 months ago"), hit("oldVideo001", "Harbour lore", OTHER, "15:00", "6 years ago"), hit("rivalVid001", "The harbour records", OTHER, "14:20", "2 years ago")] } };

test("search page: own channel, shorts and videos older than 3 years are left out (#90 item 2)", () => {
  assert.equal(ageInYears("2 years ago"), 2);
  assert.ok(ageInYears("11 months ago")! < 1);
  const hits = pickCompetitors(parseSearch(SEARCH), { excludeChannelId: OWN });
  assert.deepEqual(hits.map((h) => h.id), ["rivalVid001"]);
  assert.equal(hits[0]!.durationSeconds, 860);
});

test("a draft that reads a competitor transcript for 30% of its words is Low risk, and High risk only when scoring is on (#90 test 4)", () => {
  assert.ok(verbatimShare(DRAFT, RIVAL, 12).share >= 0.2);
  const c = competitorCheck(DRAFT, [{ ref: "rivalVid001", label: "The harbour records", text: RIVAL }], DEFAULT_CONFIG)!;
  assert.equal(c.status, "warn");
  assert.match(c.fix!, /repeats "The harbour records" word for word\. Write it from your own research/);
  const scored = competitorCheck(DRAFT, [{ ref: "rivalVid001", label: "The harbour records", text: RIVAL }], resolveConfig({ thresholds: { competitorCopy: { scored: true } } }))!;
  assert.equal(scored.status, "block");
});

test("the same passage in quotation marks with commentary around it is left out of the word-for-word share (#90 test 5)", () => {
  const quoted = `${OWN_WORDS} As one documentary put it, "${COPIED}" We disagree, and here is why. ${OWN_WORDS.replace(/research/g, "work")} ${OWN_WORDS.replace(/research/g, "digging")}`;
  assert.equal(verbatimShare(withoutQuotes(quoted).text, RIVAL, 12).share, 0);
  const c = competitorCheck(quoted, [{ ref: "rivalVid001", label: "The harbour records", text: RIVAL }], DEFAULT_CONFIG)!;
  assert.equal(c.metrics!.maxVerbatimShare, 0);
});

test("original scripts on the same topic are not flagged; an unreadable competitor is Not checked (#90)", () => {
  const c = competitorCheck(`${OWN_WORDS} ${OWN_WORDS.replace(/research/g, "work")}`, [{ ref: "rivalVid001", label: "The harbour records", text: RIVAL }], DEFAULT_CONFIG)!;
  assert.equal(c.status, "pass");
  const none = competitorCheck(DRAFT, [{ ref: "rivalVid001", label: "The harbour records", unreadable: "no readable transcript" }], DEFAULT_CONFIG)!;
  assert.equal(none.status, "skipped");
});

function stub(searchStatus = 200) {
  const calls: string[] = [];
  const ok = (body: string) => ({ ok: true, status: 200, text: async () => body });
  const fetcher = async (url: string) => {
    calls.push(url);
    if (url.includes("/results?")) return searchStatus === 200 ? ok(`<html><script>var ytInitialData = ${JSON.stringify(SEARCH)};</script></html>`) : { ok: false, status: searchStatus, text: async () => "" };
    if (url.includes("watch?v=rivalVid001"))
      return ok(`<html><script>var ytInitialPlayerResponse = ${JSON.stringify({ videoDetails: { videoId: "rivalVid001", channelId: OTHER, title: "The harbour records", lengthSeconds: "860" }, captions: { playerCaptionsTracklistRenderer: { captionTracks: [{ languageCode: "en", kind: "asr", baseUrl: "https://www.youtube.com/api/timedtext?v=rivalVid001&lang=en" }] } } })};</script><script>var ytInitialData = {};</script></html>`);
    if (url.includes("feeds/videos.xml"))
      return ok(`<feed><yt:channelId>${OWN.slice(2)}</yt:channelId><title>Harbour Notes</title>${[1, 2, 3, 4].map((i) => `<entry><yt:videoId>ownVideo00${i}</yt:videoId><title>Harbour episode ${i}</title><published>2026-10-0${i}T10:00:00+00:00</published></entry>`).join("")}</feed>`);
    const other = url.match(/watch\?v=([\w-]{11})/)?.[1];
    if (other) return ok(`<html><script>var ytInitialPlayerResponse = ${JSON.stringify({ videoDetails: { videoId: other, channelId: OWN, title: other, lengthSeconds: "720" } })};</script><script>var ytInitialData = {};</script></html>`);
    if (url.includes("timedtext?v=rivalVid001")) return ok(JSON.stringify({ events: [{ segs: [{ utf8: RIVAL }] }] }));
    return { ok: false, status: 404, text: async () => "" };
  };
  return { fetcher, calls };
}
const offline = { noHistory: true, noFrames: true, noComments: true, noBrowser: true, noCache: true };
const draftDir = () => {
  const dir = mkdtempSync(join(tmpdir(), "unslop-competitors-"));
  writeFileSync(join(dir, "script.md"), `# The harbour records\n\n${DRAFT}\n`);
  return dir;
};

test("with no --vs, the draft's title is searched once, the competitor is read and compared, and the search is named in the limits (#90)", async () => {
  const { fetcher, calls } = stub();
  const r = await draftCheck({ target: draftDir(), fetcher, images: async () => null, channel: offline, history: "off" });
  assert.equal(calls.filter((u) => u.includes("/results?")).length, 1);
  assert.match(calls.find((u) => u.includes("/results?"))!, /search_query=The%20harbour%20records/);
  const c = r.checks.find((x) => x.id === "script.competitor-copy")!;
  assert.equal(c.status, "warn", JSON.stringify({ c, limits: r.limits, calls }));
  assert.equal(c.evidence[0]!.ref, "rivalVid001");
  assert.match(r.limits.join(" "), /searching YouTube for "The harbour records"/);
  // Without a channel the draft's own channel cannot be left out; its video without captions is named, not guessed.
  assert.match(r.limits.join(" "), /no readable transcript: "Our own harbour video"/);
});

test("a refused search is named in the limits, competitor copying is Not checked, and nothing is retried (#90 test 6)", async () => {
  const { fetcher, calls } = stub(429);
  const r = await draftCheck({ target: draftDir(), fetcher, images: async () => null, channel: offline, history: "off" });
  assert.equal(calls.filter((u) => u.includes("/results?")).length, 1);
  assert.equal(r.checks.find((x) => x.id === "script.competitor-copy"), undefined);
  assert.match(r.limits.join(" "), /search for competing videos was refused \(YouTube answered HTTP 429\.\) Competitor copying was not checked, and nothing was retried\./);
});

test("--no-search sends no request; a --vs link is compared without a search (#90)", async () => {
  const off = stub();
  const r = await draftCheck({ target: draftDir(), fetcher: off.fetcher, images: async () => null, channel: offline, history: "off", noSearch: true });
  assert.equal(off.calls.length, 0);
  assert.match(r.limits.join(" "), /not searched \(--no-search/);
  const vs = stub();
  const r2 = await draftCheck({ target: draftDir(), fetcher: vs.fetcher, images: async () => null, channel: offline, history: "off", vs: ["https://youtu.be/rivalVid001"] });
  assert.equal(vs.calls.filter((u) => u.includes("/results?")).length, 0);
  assert.equal(r2.checks.find((x) => x.id === "script.competitor-copy")!.status, "warn");
});

test("a local draft with --channel reads that channel, leaves its videos out of the competitors and says the channel had no transcripts (#93 review)", async () => {
  const { fetcher, calls } = stub();
  const r = await draftCheck({ target: draftDir(), fetcher, images: async () => null, channel: offline, history: "off", channelRef: OWN });
  assert.ok(calls.some((u) => u.includes("feeds/videos.xml")));
  // The search found the draft's own video and the rival; only the rival is listed as a competitor.
  assert.ok(r.limits.some((l) => /^Competing videos were found by searching YouTube for "The harbour records" from this machine on the public search page: "The harbour records"\. /.test(l)));
  assert.match(r.limits.join(" "), /compared with the published videos of Harbour Notes/);
  assert.equal(r.checks.find((x) => x.id === "script.outline")!.status, "skipped");
  assert.equal(r.checks.find((x) => x.id === "script.competitor-copy")!.status, "warn");
});

test("when no competitor transcript comes back, the limits say YouTube may be limiting reads, not only that the videos have no captions (#95 calibration)", async () => {
  const { fetcher } = stub();
  const blocked = async (url: string) => (url.includes("timedtext") || url.includes("watch?v=rivalVid001") ? { ok: true, status: 200, text: async () => `<html><script>var ytInitialPlayerResponse = ${JSON.stringify({ videoDetails: { videoId: "rivalVid001", channelId: OTHER, title: "The harbour records", lengthSeconds: "860" } })};</script><script>var ytInitialData = {};</script></html>` } : fetcher(url));
  const r = await draftCheck({ target: draftDir(), fetcher: blocked, images: async () => null, channel: offline, history: "off" });
  assert.equal(r.checks.find((x) => x.id === "script.competitor-copy")!.status, "skipped");
  assert.match(r.limits.join(" "), /None of the 2 competing videos gave a transcript\. Either they have no captions, or YouTube is limiting reads/);
});

test("quotes are left out only while they stay commentary-sized; a whole narration in quotes, or 5\" for inches, is not a way around the check (#95 review)", () => {
  const allQuoted = `Here is what they said. ${RIVAL.split(/(?<=\.) /).map((x) => `"${x}"`).join(" ")}`;
  const q = withoutQuotes(allQuoted);
  assert.equal(q.exempt, false);
  const c = competitorCheck(allQuoted, [{ ref: "rivalVid001", label: "The harbour records", text: RIVAL }], DEFAULT_CONFIG)!;
  assert.equal(c.status, "warn");
  assert.match(c.message, /Quoted passages were not left out/);
  const inches = `The lamp is 5" wide and ${COPIED} and the frame is 7" tall.`;
  assert.equal(withoutQuotes(inches).text, inches);
});

test("with a key, lengths come from videos.list so long videos are kept, as on the page path (#95 review)", async () => {
  const { searchApi, isoSeconds } = await import("../src/ingest/search.ts");
  assert.equal(isoSeconds("PT1H2M3S"), 3723);
  const fetcher = async (url: string) => ({
    ok: true,
    status: 200,
    text: async () =>
      url.includes("/search?")
        ? JSON.stringify({ items: [{ id: { videoId: "longVideo01" }, snippet: { title: "Long", channelId: OTHER } }, { id: { videoId: "shortClip01" }, snippet: { title: "Short", channelId: OTHER } }] })
        : JSON.stringify({ items: [{ id: "longVideo01", contentDetails: { duration: "PT42M10S" } }, { id: "shortClip01", contentDetails: { duration: "PT55S" } }] }),
  });
  assert.deepEqual((await searchApi(fetcher, "k", "harbour")).map((h) => h.id), ["longVideo01"]);
});
