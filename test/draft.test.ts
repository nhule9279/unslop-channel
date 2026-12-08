import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { crc32, deflateRawSync } from "node:zlib";
import { DEFAULT_CONFIG, resolveConfig } from "../src/config.ts";
import { checkDraft, loadDraftFiles, readScriptFile, sourcesFromLinks } from "../src/gate/draft.ts";
import { NOTE_TEXT } from "../src/gate/notes.ts";
import { docxToText } from "../src/ingest/docx.ts";
import { render } from "../src/report.ts";
import type { Declarations, DraftReport } from "../src/types.ts";

// Fictional draft scripts only.
const TITLE = "Why the lighthouse keeper of Vell kept two clocks";
const PARAS = [
  "On the island of Vell the keeper wound two clocks every evening, one for the harbour and one for himself.",
  "The harbour clock ran on the town's time, so ships could plan their tides and their cargo by it.",
  "His own clock ran slow on purpose, because he believed a keeper should never feel rushed by the dark.",
  "When the storm came the harbour clock stopped, and only the slow clock told him when to light the lamp.",
  "The town later kept both clocks in the square, and children still argue about which one tells the truth.",
];

function tmp(): string {
  return mkdtempSync(join(tmpdir(), "unslop-draft-"));
}

/** A minimal Word file: one deflated word/document.xml in a zip. */
function docx(lines: { text: string; style?: string }[]): Buffer {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${lines
    .map((l) => `<w:p>${l.style ? `<w:pPr><w:pStyle w:val="${l.style}"/></w:pPr>` : ""}<w:r><w:t xml:space="preserve">${l.text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</w:t></w:r></w:p>`)
    .join("")}</w:body></w:document>`;
  const name = Buffer.from("word/document.xml");
  const raw = Buffer.from(xml);
  const data = deflateRawSync(raw);
  const crc = crc32(raw);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(data.length, 18);
  local.writeUInt32LE(raw.length, 22);
  local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt32LE(raw.length, 24);
  central.writeUInt16LE(name.length, 28);
  central.writeUInt32LE(0, 42);
  const cdOffset = local.length + name.length + data.length;
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length + name.length, 12);
  end.writeUInt32LE(cdOffset, 16);
  return Buffer.concat([local, name, data, central, name, end]);
}

function srt(paras: string[]): string {
  return paras.map((p, i) => `${i + 1}\n00:00:${String(i * 5).padStart(2, "0")},000 --> 00:00:${String(i * 5 + 4).padStart(2, "0")},000\n${p}\n`).join("\n");
}

function folderWith(files: Record<string, string | Buffer>): string {
  const dir = tmp();
  for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, name), body);
  return dir;
}

const run = (dir: string, opts: Parameters<typeof loadDraftFiles>[1] = {}, config = DEFAULT_CONFIG): DraftReport => checkDraft(loadDraftFiles(dir, opts), config);
const check = (r: DraftReport, id: string) => r.checks.find((c) => c.id === id);

test("docx: paragraphs become lines and Heading 1 becomes the title (#84)", () => {
  const text = docxToText(docx([{ text: TITLE, style: "Heading1" }, { text: "Part one", style: "Heading2" }, { text: "Tom & Jerry <3" }]));
  assert.equal(text, `# ${TITLE}\n## Part one\nTom & Jerry <3\n`);
});

test("a folder with only script.docx: title from the first line, script runs, idea and cut Not checked, never High risk (#84 test 1)", () => {
  const dir = folderWith({ "script.docx": docx([{ text: TITLE }, ...PARAS.map((text) => ({ text }))]) });
  const r = run(dir);
  assert.deepEqual(r.inputs.title, { value: TITLE, from: "script" });
  assert.equal(r.detected.reason, `${dir} is a folder`);
  assert.deepEqual(r.stages.map((s) => [s.stage, s.verdict]), [["pitch", "Not checked"], ["script", r.stages[1]!.verdict], ["cut", "Not checked"]]);
  assert.notEqual(r.stages[1]!.verdict, "Not checked");
  assert.equal(r.counts.high, 0);
  assert.ok(!r.checks.some((c) => c.status === "block"));
  assert.match(render(r, "md"), /^# Unslop draft check: Why the lighthouse/);
  assert.match(render(r, "md"), /Draft check: .* is a folder\. Title: "Why the lighthouse keeper of Vell kept two clocks" \(from the script; change with --title\)/);
  assert.match(render(r, "md"), /- Idea: Not checked yet \(no idea or competing videos given/);
});

test("the same script as .md, .txt, .docx and .srt gives the same checks and verdict (#84 test 2)", () => {
  const body = PARAS.join("\n\n");
  const forms: Record<string, string | Buffer> = {
    "script.md": `# ${TITLE}\n\n${body}\n`,
    "script.txt": `${TITLE}\n\n${body}\n`,
    "script.docx": docx([{ text: TITLE, style: "Title" }, ...PARAS.map((text) => ({ text }))]),
    "script.srt": srt(PARAS),
  };
  const results = Object.entries(forms).map(([name, data]) => {
    const r = run(folderWith({ [name]: data }), name.endsWith(".srt") ? { title: TITLE } : {});
    return { name, verdict: r.verdict, checks: r.checks.map((c) => `${c.id}:${c.status}:${c.metrics?.words ?? ""}`).join(",") };
  });
  for (const x of results.slice(1)) assert.deepEqual({ verdict: x.verdict, checks: x.checks }, { verdict: results[0]!.verdict, checks: results[0]!.checks }, x.name);
  assert.equal(readScriptFile(join(folderWith({ "a.srt": srt(PARAS) }), "a.srt")).captions, true);
});

test("six links and no table become six source rows; verified, verbatim and figures are Not checked (#84 test 3)", () => {
  const lines = PARAS.map((p, i) => `${p} See https://archive.example/vell/${i}.`);
  lines.push("More in [the harbour log](https://log.example/vell/clock).");
  const rows = sourcesFromLinks(lines.join("\n"));
  assert.equal(rows.length, 6);
  assert.equal(rows[5]!.claim, "More in the harbour log.");
  const r = run(folderWith({ "script.md": `# ${TITLE}\n\n${lines.join("\n\n")}\n` }));
  assert.equal(r.inputs.sources, "links in the script");
  assert.equal(check(r, "script.sources")!.status, "info");
  for (const id of ["script.sources.verified", "script.verbatim", "script.figures"]) assert.equal(check(r, id)!.status, "skipped", id);
  assert.ok(!r.notes.some((n) => n.id === "note.sources"));
  assert.doesNotMatch(r.checks.map((c) => c.message).join(" "), /https?:/);
});

test("no links and no table: sources Not checked with the note, and the note never changes the verdict (#84 test 4)", () => {
  const story = run(folderWith({ "script.md": `# ${TITLE}\n\n${PARAS.join("\n\n")}\n` }));
  assert.equal(check(story, "script.sources")!.status, "skipped");
  const note = story.notes.find((n) => n.id === "note.sources")!;
  assert.equal(note.text, NOTE_TEXT.sources);
  assert.equal(story.verdict, "No flags");

  const facts = PARAS.map((p, i) => `${p} In ${1810 + i * 7} the harbour logged ${120 + i} ships.`);
  const factual = run(folderWith({ "script.md": `# ${TITLE}\n\n${facts.join("\n\n")}\n` }));
  assert.match(factual.notes.find((n) => n.id === "note.sources")!.text, /The script has 10 figures or dates\.$/);
  assert.equal(factual.verdict, "No flags");
});

test("a script that repeats an earlier one with the subject swapped is Low risk until calibration backs the rule (#84 test 5)", () => {
  const prev = tmp();
  const swapped = PARAS.map((p) => p.replace(/Vell/g, "Orrin").replace(/keeper/g, "warden").replace(/clocks?/g, "bell"));
  writeFileSync(join(prev, "orrin.md"), `# Old\n\n${swapped.join("\n\n")}\n`);
  const r = run(folderWith({ "script.md": `# ${TITLE}\n\n${PARAS.join("\n\n")}\n` }), { previousDir: prev });
  assert.equal(check(r, "script.repetition")!.status, "warn");
  assert.equal(r.verdict, "Needs fixing");
  assert.equal(r.counts.high, 0);
  assert.ok(r.counts.low > 0);
});

const ALL: Declarations = { voice: "ai", presenter: "none", footage: "stock", aiLabel: "on" };

test("no declarations: four notes, verdict unchanged; declared facts hide them (#84 test 6)", () => {
  const dir = folderWith({ "script.md": `# ${TITLE}\n\nSee https://archive.example/vell.\n\n${PARAS.join("\n\n")}\n` });
  const bare = run(dir);
  assert.deepEqual(bare.notes.map((n) => n.id), ["note.voice", "note.presenter", "note.footage", "note.disclosure"]);
  assert.equal(bare.verdict, "No flags");
  assert.equal(bare.topFixes.length, 0);
  const declared = run(dir, { declared: ALL });
  assert.deepEqual(declared.notes, []);
  assert.equal(declared.verdict, "No flags");
  // The channel config can declare the same facts once for every draft.
  assert.deepEqual(run(dir, {}, resolveConfig({ draft: ALL })).notes, []);
  assert.throws(() => resolveConfig({ draft: { voyce: "ai" } }), /Unknown config key "draft.voyce"/);
});

test("--voice cloned with no permission recorded is High risk through the existing rule (#84 test 7)", () => {
  const r = run(folderWith({ "script.md": `# ${TITLE}\n\n${PARAS.join("\n\n")}\n` }), { declared: { voice: "cloned" } });
  assert.equal(check(r, "cut.voice-clone")!.status, "block");
  assert.equal(r.verdict, "Needs fixing");
  assert.ok(r.counts.high > 0);
  assert.equal(r.stages.find((s) => s.stage === "cut")!.verdict, "Needs fixing");
});

test("a folder with pitch.yaml, sources.csv and manifest.yaml gives the stage commands' checks (#84 test 8)", async () => {
  const { runGate } = await import("../src/gate/index.ts");
  const dir = new URL("../examples/drafts/good-draft", import.meta.url).pathname;
  const r = checkDraft(loadDraftFiles(dir), DEFAULT_CONFIG);
  const stageIds = (["pitch", "script", "cut"] as const).flatMap((s) => runGate(s, dir).checks.map((c) => `${c.id}:${c.status}`));
  // The draft check adds the content checks of #90 (outline, title vs script) on top of the stage checks.
  const content = new Set(["script.outline", "script.title-count", "script.title-topic"]);
  assert.deepEqual(r.checks.filter((c) => !content.has(c.id)).map((c) => `${c.id}:${c.status}`), stageIds);
  assert.deepEqual(r.checks.filter((c) => content.has(c.id)).map((c) => `${c.id}:${c.status}`), ["script.title-topic:pass", "script.outline:skipped"]);
  assert.equal(r.verdict, "No flags");
  assert.deepEqual(r.notes, []);
});

test("the slop example draft still stops on its stated facts and measured rules (#84 test 8)", () => {
  const r = checkDraft(loadDraftFiles(new URL("../examples/drafts/slop-draft", import.meta.url).pathname), DEFAULT_CONFIG);
  assert.equal(r.verdict, "Needs fixing");
  assert.ok(r.counts.high > 0);
  assert.ok(r.topFixes.length > 0 && r.topFixes.length <= 3);
});

test("a single script file is a draft check of that file (#84)", () => {
  const dir = folderWith({ "lighthouse-draft.txt": PARAS.join("\n\n") });
  const r = run(join(dir, "lighthouse-draft.txt"));
  assert.equal(r.detected.reason, `${join(dir, "lighthouse-draft.txt")} is a file`);
  assert.deepEqual(r.inputs.title, { value: "lighthouse draft", from: "file name" });
  assert.equal(r.inputs.script, "lighthouse-draft.txt");
});

test("draft.yaml carries declarations, the idea and competing videos; a bad value is an error, not a guess (#84)", () => {
  const dir = folderWith({
    "script.md": `# ${TITLE}\n\n${PARAS.join("\n\n")}\n`,
    "draft.yaml": "voice: human\npresenter: self\nfootage: none\naiLabel: off\nidea: Why would a keeper trust a clock he set wrong on purpose?\nvs:\n  - https://video.example/clocks\n",
  });
  const r = run(dir);
  assert.deepEqual(r.notes.map((n) => n.id), ["note.sources"]);
  assert.equal(check(r, "pitch.idea")!.status, "pass");
  assert.equal(check(r, "pitch.competitors")!.status, "pass");
  assert.equal(check(r, "pitch.advantage")!.status, "skipped");
  assert.equal(check(r, "cut.voice")!.status, "pass");
  writeFileSync(join(dir, "draft.yaml"), "voice: robot\n");
  assert.throws(() => run(dir), /voice must be human, ai, cloned; got "robot"/);
});

test("the CLI never prompts: a draft check with a closed stdin finishes and prints the reason first (#84 test 12)", () => {
  const dir = folderWith({ "script.md": `# ${TITLE}\n\n${PARAS.join("\n\n")}\n` });
  const res = spawnSync(process.execPath, ["src/cli.ts", "check", dir, "--format", "md", "--no-search"], { cwd: new URL("..", import.meta.url).pathname, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", timeout: 20000 });
  assert.equal(res.status, 0, res.stderr);
  assert.equal(res.stderr.split("\n")[0], `Draft check: ${dir} is a folder`);
  assert.match(res.stdout, /^# Unslop draft check/);
});

// --- Target detection and the unlisted link (#84 tests 9 and 10). Invented pages, no real channel. ---
import { detectTarget, draftCheck } from "../src/actions.ts";

const CH = "UCfictionalvell00000000a";
const DRAFT_ID = "draftVell01";
const pid = (i: number) => `pubVell${String(i).padStart(4, "0")}`;
const htmlPage = (player: unknown) => `<html><script>var ytInitialPlayerResponse = ${JSON.stringify(player)};</script><script>var ytInitialData = {};</script></html>`;
const watchOf = (id: string, title: string, opts: { unlisted?: boolean; tracks?: "open" | "locked" | "none" } = {}) =>
  htmlPage({
    videoDetails: { videoId: id, channelId: CH, title, lengthSeconds: "480", shortDescription: "" },
    microformat: { playerMicroformatRenderer: { publishDate: "2026-11-01T10:00:00Z", ...(opts.unlisted ? { isUnlisted: true } : {}) } },
    captions: opts.tracks === "none" ? undefined : { playerCaptionsTracklistRenderer: { captionTracks: [{ languageCode: "en", kind: "asr", baseUrl: `https://www.youtube.com/api/timedtext?v=${id}&lang=en${opts.tracks === "locked" ? "&exp=xpe" : ""}` }] } },
  });
const json3 = (text: string) => JSON.stringify({ events: [{ segs: [{ utf8: text }] }] });
const PUBLISHED = [
  PARAS.map((p) => p.replace(/Vell/g, "Orrin").replace(/keeper/g, "warden").replace(/clocks?/g, "bell")).join(" "),
  "A fisher on the coast of Pell taught her son to read the wind from the shape of the gulls, and he never once checked a chart in forty years of sailing.",
  "The miller of Hask built a wheel that turned backwards in dry years, and the village still cannot agree whether it was a mistake or a joke.",
  "Every spring the ferry of Lunn waited one extra hour for a passenger who never came, and the captain wrote the reason in a sealed letter.",
  "The bell founder of Corra cast a bell too large for any tower, so the town built the tower around the bell instead of the other way round.",
];

function linkStub(over: { draftStatus?: number; draftTracks?: "open" | "locked" | "none" } = {}) {
  const calls: string[] = [];
  const fetcher = async (url: string) => {
    calls.push(url);
    const ok = (body: string) => ({ ok: true, status: 200, text: async () => body });
    if (url.includes(`watch?v=${DRAFT_ID}`)) return over.draftStatus ? { ok: false, status: over.draftStatus, text: async () => "" } : ok(watchOf(DRAFT_ID, TITLE, { unlisted: true, tracks: over.draftTracks }));
    if (url.includes("watch?v=pubVell0001")) return ok(watchOf(pid(1), "A public story"));
    const w = url.match(/watch\?v=(pubVell\d{4})/);
    if (w) return ok(watchOf(w[1]!, `Story ${w[1]}`));
    const t = url.match(/timedtext\?v=([\w-]+)/);
    if (t) return ok(json3(t[1] === DRAFT_ID ? PARAS.join(" ") : PUBLISHED[Number(t[1]!.slice(-4)) % PUBLISHED.length]!));
    if (url.includes("feeds/videos.xml"))
      return ok(`<feed><yt:channelId>${CH.slice(2)}</yt:channelId><title>Vell Stories</title>${PUBLISHED.map((_, i) => `<entry><yt:videoId>${pid(i)}</yt:videoId><title>Story ${pid(i)}</title><published>2026-10-0${i + 1}T10:00:00+00:00</published></entry>`).join("")}</feed>`);
    return { ok: false, status: 404, text: async () => "" };
  };
  return { fetcher, calls };
}
const offline = { noHistory: true, noFrames: true, noComments: true, noBrowser: true, noCache: true };

test("target detection: channels stay channel checks, local paths are drafts, flags override (#84 test 9)", async () => {
  const { fetcher, calls } = linkStub();
  assert.deepEqual(await detectTarget("@vellstories", undefined, fetcher), { check: "channel", reason: "@vellstories is a channel", because: { key: "detect.channel", params: { target: "@vellstories" } } });
  assert.equal((await detectTarget(CH, undefined, fetcher)).check, "channel");
  assert.equal((await detectTarget("https://www.youtube.com/@vellstories", undefined, fetcher)).check, "channel");
  assert.equal(calls.length, 0);
  const dir = folderWith({ "script.md": "x" });
  assert.deepEqual(await detectTarget(dir, undefined, fetcher), { check: "draft", reason: `${dir} is a folder`, because: { key: "detect.folder", params: { target: dir } } });
  assert.deepEqual(await detectTarget(dir, "channel", fetcher), { check: "channel", reason: "--channel was given", because: { key: "detect.channelFlag" } });
  const pub = await detectTarget(`https://www.youtube.com/watch?v=${pid(1)}`, undefined, fetcher);
  assert.equal(pub.check, "channel");
  assert.match(pub.reason, /is a public video, so its channel is checked/);
  assert.equal((await detectTarget(`https://youtu.be/${pid(1)}`, "draft", fetcher)).reason, "--draft was given");
  const unl = await detectTarget(`https://youtu.be/${DRAFT_ID}`, undefined, fetcher);
  assert.equal(unl.check, "draft");
  assert.equal(unl.reason, `https://youtu.be/${DRAFT_ID} is an unlisted video`);
  await assert.rejects(detectTarget("./no/such/folder", "draft", fetcher), /Not found/);
});

test("an unlisted link whose captions repeat a published script is Low risk; a refusal is not readable, with no retry (#84 test 10)", async () => {
  const { fetcher } = linkStub();
  const link = `https://youtu.be/${DRAFT_ID}`;
  const detected = await detectTarget(link, undefined, fetcher);
  const r = await draftCheck({ target: link, page: detected.page, fetcher, images: async () => null, channel: offline });
  assert.equal(r.inputs.link, link);
  assert.deepEqual(r.inputs.title, { value: TITLE, from: "video page" });
  assert.equal(r.inputs.script, `captions of ${DRAFT_ID}`);
  assert.equal(check(r, "script.repetition")!.status, "warn");
  assert.equal(check(r, "script.repetition")!.evidence[0]!.ref, pid(0));
  assert.equal(r.verdict, "Needs fixing");
  assert.ok(r.counts.low > 0);
  assert.match(r.limits.join(" "), /read from its public page on this machine/);
  // Caption times come through (#92): the draft's segments are not estimated, and the fix names the published video.
  assert.ok(r.segments!.length && r.segments!.every((s) => !s.estimated));
  assert.equal(r.topFixes.find((f) => f.signalId === "script.repetition")!.where!.match!.ref, pid(0));

  const refused = linkStub({ draftStatus: 429 });
  await assert.rejects(detectTarget(link, undefined, refused.fetcher), /is not readable: YouTube answered HTTP 429\. Nothing else was tried\./);
  assert.equal(refused.calls.length, 1);
});

test("an unlisted link with captions served only to a browser is read through the browser, or says why not (#84)", async () => {
  const link = `https://youtu.be/${DRAFT_ID}`;
  const locked = linkStub({ draftTracks: "locked" });
  const page = (await detectTarget(link, undefined, locked.fetcher)).page;
  const off = await draftCheck({ target: link, page, fetcher: locked.fetcher, images: async () => null, channel: offline });
  assert.equal(off.stages[1]!.verdict, "Not checked");
  assert.match(off.stages[1]!.reason!, /only to a browser, and the browser route is off/);
  const browser = { read: async () => ({ text: PARAS.join(" ") }), close: async () => {} };
  const on = await draftCheck({ target: link, page, fetcher: locked.fetcher, images: async () => null, channel: { ...offline, noBrowser: false, openBrowser: async () => browser } });
  assert.equal(on.inputs.script, `captions of ${DRAFT_ID}`);
  assert.equal(check(on, "script.repetition")!.status, "warn");

  const none = linkStub({ draftTracks: "none" });
  const fresh = await draftCheck({ target: link, page: (await detectTarget(link, undefined, none.fetcher)).page, fetcher: none.fetcher, images: async () => null, channel: offline });
  assert.match(fresh.stages[1]!.reason!, /no captions yet/);
});

test("the script is kept in segments: .srt with its times, .md with ~ times; the title line is not narration (#92)", () => {
  const fromSrt = run(folderWith({ "script.srt": srt(PARAS) }), { title: TITLE });
  assert.ok(fromSrt.segments!.length >= 1 && fromSrt.segments!.every((s) => !s.estimated));
  assert.equal(fromSrt.segments![0]!.start, 0);
  const fromMd = run(folderWith({ "script.md": `# ${TITLE}\n\n${PARAS.join("\n\n")}\n` }));
  assert.equal(fromMd.segments!.length, PARAS.length);
  assert.ok(fromMd.segments!.every((s) => s.estimated));
  assert.ok(!fromMd.segments!.some((s) => s.text.includes(TITLE)));
  assert.equal(fromMd.measures!.compared, 0);
  assert.equal(fromMd.measures!.sharedShare, null);
  assert.deepEqual(fromMd.strengths, []);
  // No script: no segments.
  assert.equal(run(folderWith({ "draft.yaml": "idea: Why the keeper kept two clocks.\n" })).segments, undefined);
});

test("a repeated script: the fix points at the first shared passage and the earlier script it matches (#92)", () => {
  const prev = tmp();
  writeFileSync(join(prev, "old-episode.srt"), srt(PARAS));
  const r = run(folderWith({ "script.md": `# ${TITLE}\n\n${PARAS.join("\n\n")}\n` }), { previousDir: prev });
  const fix = r.topFixes.find((f) => f.signalId === "script.repetition")!;
  assert.equal(fix.where!.seg, 0);
  assert.equal(fix.where!.estimated, true);
  assert.equal(fix.where!.match!.ref, "old-episode");
  assert.ok(r.marks!.filter((m) => m.kind === "shared").length >= 1);
  assert.ok(r.measures!.sharedShare! > 0.8);
  assert.ok(!r.strengths!.some((s) => s.id === "new-phrasing"));
});

test("answers to the reviewer questions are shown but never change the verdict or add fixes (#92 decision 1)", () => {
  const dir = folderWith({ "script.md": `# ${TITLE}\n\n${PARAS.join("\n\n")}\n` });
  const plain = run(dir);
  assert.equal(plain.verdict, "No flags");
  const id = plain.judgments[0]!.id;
  const answered = checkDraft(loadDraftFiles(dir), DEFAULT_CONFIG, [{ id, verdict: "fail", note: "Any channel could post this.", assessor: "agent" }]);
  assert.equal(answered.verdict, "No flags");
  assert.deepEqual(answered.topFixes, plain.topFixes);
  assert.equal(answered.judgments[0]!.verdict!.note, "Any channel could post this.");
});

import { readdirSync, readFileSync, rmSync } from "node:fs";
import { historyHeadline } from "../src/gate/history.ts";

test("a rerun of the same draft shows before and after, fixed and open fixes and the run number; the history holds no script text (#92)", async () => {
  const cache = tmp();
  process.env.UNSLOP_CACHE_DIR = cache;
  try {
    const prev = tmp();
    const swapped = PARAS.map((p) => p.replace(/Vell/g, "Orrin").replace(/keeper/g, "warden").replace(/clocks?/g, "bell"));
    writeFileSync(join(prev, "orrin.md"), `# Old\n\n${swapped.join("\n\n")}\n`);
    const dir = folderWith({ "script.md": `# ${TITLE}\n\n${PARAS.join("\n\n")}\n` });
    const first = await draftCheck({ target: dir, previousDir: prev, noSearch: true, now: new Date("2026-12-05T10:00:00Z") });
    assert.equal(first.history, undefined);
    assert.equal(first.verdict, "Needs fixing");

    // The creator rewrites the script in their own words.
    const rewritten = [
      "Nobody on the island trusted one clock, so the old keeper of the lamp hung two side by side above his bunk.",
      "Sailors set their departures by the left one, which followed the town bell to the minute.",
      "The right one he set back a quarter hour, an old habit from his years at sea, to keep his nerves steady after sundown.",
      "During the great gale the town's mechanism froze, and it was the lagging dial that decided when the lamp was lit.",
      "Both now hang in the square, and every school trip ends in a debate over which dial was honest.",
    ];
    writeFileSync(join(dir, "script.md"), `# ${TITLE}\n\n${rewritten.join("\n\n")}\n`);
    const second = await draftCheck({ target: dir, previousDir: prev, noSearch: true, now: new Date("2026-12-07T10:00:00Z") });
    const h = second.history!;
    assert.equal(h.run, 2);
    assert.equal(h.firstRun, "2026-12-05T10:00:00.000Z");
    assert.equal(h.firstVerdict, "Needs fixing");
    assert.ok(h.before.sharedShare! > h.after.sharedShare!);
    assert.ok(h.fixed.some((f) => f.id === "script.repetition"));
    assert.ok(!h.open.some((f) => f.id === "script.repetition"));
    assert.match(historyHeadline(h), /^(Nothing left to fix|\d+ of \d+ fix(es)? left)$/);
    // Unchanged metrics are not shown.
    assert.ok(!("stockPhrases" in h.before));

    const files = readdirSync(join(cache, "draft-history"));
    assert.equal(files.length, 1);
    const stored = readFileSync(join(cache, "draft-history", files[0]!), "utf8");
    for (const p of [...PARAS, ...rewritten]) assert.ok(!stored.includes(p.slice(0, 30)), "no script text in the history");
    assert.ok(!stored.includes(dir), "no path in the history file");

    // --no-cache: the first-run page, nothing written. --fresh: a new history.
    const off = await draftCheck({ target: dir, previousDir: prev, noSearch: true, channel: { noCache: true } });
    assert.equal(off.history, undefined);
    const fresh = await draftCheck({ target: dir, previousDir: prev, noSearch: true, history: "fresh" });
    assert.equal(fresh.history, undefined);
    const after = await draftCheck({ target: dir, previousDir: prev, noSearch: true });
    assert.equal(after.history!.run, 2);
  } finally {
    delete process.env.UNSLOP_CACHE_DIR;
    rmSync(cache, { recursive: true, force: true });
  }
});

test("the result sheet headline never promises anything", () => {
  const base = { run: 2, firstRun: "", lastRun: "", before: {}, after: {}, firstVerdict: "Needs fixing" as const };
  assert.equal(historyHeadline({ ...base, fixed: [{ id: "a", title: "a" }], open: [], new: [] }), "Nothing left to fix");
  assert.equal(historyHeadline({ ...base, fixed: [{ id: "a", title: "a" }, { id: "b", title: "b" }], open: [{ id: "c", title: "c" }], new: [] }), "1 of 3 fixes left");
});

import { renderDraftHtml, renderDraftFragment, fixListMarkdown } from "../src/report-draft-html.ts";

test("the draft HTML report: self-contained, marks in the script, answers labelled, no promises (#92)", () => {
  const prev = tmp();
  writeFileSync(join(prev, "old.md"), `# Old\n\n${PARAS.slice(0, 3).join(" ")}\n`);
  const dir = folderWith({ "script.md": `# ${TITLE}\n\n${PARAS.join("\n\n")}\n\nLet that sink in. In 1910 the harbour logged 140 ships.\n` });
  const r = checkDraft(loadDraftFiles(dir, { previousDir: prev }), DEFAULT_CONFIG, [{ id: "script-promise-payoff", verdict: "pass", note: "The opening question is answered.", assessor: "agent" }]);
  const html = renderDraftHtml(r, { date: "2026-12-07" });
  assert.doesNotMatch(html, /<(img|script|link)[^>]+(src|href)="https?:/i);
  assert.doesNotMatch(html, /\b(ready to publish|safe to publish|approved|guaranteed)\b/i);
  assert.match(html, /class="sh"/);
  assert.match(html, /class="fig"/);
  assert.match(html, /class="stk"/);
  assert.match(html, /id="s0"/);
  assert.match(html, /Agent&#39;s judgment/);
  assert.match(html, /Not answered/);
  assert.match(html, /~00:00/);
  const md = render(r, "md");
  assert.match(md, /Agent's judgment/);
  // A shared passage is quoted with at most 20 words.
  for (const line of md.split("\n").filter((l) => l.includes("also in"))) assert.ok(line.split('"')[1]!.split(/\s+/).length <= 21, line);
  assert.match(fixListMarkdown(r), /^- \[ \] ~\d\d:\d\d /m);
  assert.match(renderDraftFragment(r), /Open full report/);
});

test("figures are counted once per value in every place the report counts them (live run on #92)", () => {
  const facts = PARAS.map((p, i) => `${p} In 1910 the harbour logged ${120 + i} ships.`);
  const r = run(folderWith({ "script.md": `# ${TITLE}\n\n${facts.join("\n\n")}\n` }));
  assert.equal(r.measures!.figures.total, 6);
  assert.equal(r.marks!.filter((m) => m.kind === "figure").length, 10);
  const md = render(r, "md");
  assert.match(md, /- 6 figure\(s\) or date\(s\) with no source/);
  assert.match(md, /The script has 6 figures or dates\./);
  assert.doesNotMatch(md, /\n\n\n/);
  assert.match(renderDraftHtml(r), /6 figures or dates with no source/);
});
