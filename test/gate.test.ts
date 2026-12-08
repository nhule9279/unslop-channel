import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_CONFIG, resolveConfig } from "../src/config.ts";
import { gateCut } from "../src/gate/cut.ts";
import { runGate } from "../src/gate/index.ts";
import { gatePitch } from "../src/gate/pitch.ts";
import { gateScript, parseScript } from "../src/gate/script.ts";
import { parseCsv, parseSources } from "../src/gate/sources.ts";
import { render } from "../src/report.ts";

const dir = (name: string) => new URL(`../examples/drafts/${name}`, import.meta.url).pathname;
const status = (checks: { id: string; status: string }[], id: string) => checks.find((c) => c.id === id)?.status;

test("the good example draft passes all three stages", () => {
  for (const stage of ["pitch", "script", "cut"] as const) {
    const r = runGate(stage, dir("good-draft"));
    assert.equal(r.result, "pass", `${stage}: ${JSON.stringify(r.checks.filter((c) => c.status !== "pass" && c.status !== "info"))}`);
    assert.equal(r.topFixes.length, 0);
  }
});

test("the slop example draft is blocked at all three stages with fixes", () => {
  for (const stage of ["pitch", "script", "cut"] as const) {
    const r = runGate(stage, dir("slop-draft"));
    assert.equal(r.result, "block");
    assert.ok(r.topFixes.length > 0 && r.topFixes.length <= 3);
    assert.equal(r.verdict, "Needs fixing");
    assert.match(render(r, "md"), /\*\*Needs fixing · \d+ high risk/);
    assert.doesNotMatch(render(r, "md"), /\bPASS\b|\bpass\b/);
  }
});

test("pitch: a recap pattern only warns, a question passes", () => {
  const base = { competitors: [{ url: "https://video.example/a" }], advantage: { type: "new-angle", statement: "We ask what the others skipped: who measured it first and how." }, swapTest: "It uses our own experiment format every time." };
  assert.equal(status(gatePitch({ ...base, workingTitle: "7 Things You Didn't Know About Bees", idea: "Seven things about bees." }, DEFAULT_CONFIG), "pitch.recap"), "warn");
  const ok = gatePitch({ ...base, workingTitle: "Why Do Bees Dance?", idea: "How does a bee tell the hive where the flowers are?" }, DEFAULT_CONFIG);
  assert.ok(ok.every((c) => c.status === "pass"));
});

test("pitch: 'ours will be better' is not an advantage", () => {
  const c = gatePitch({ idea: "How does a bee tell the hive where the flowers are?", competitors: [{ url: "https://video.example/a" }], advantage: { type: "better-craft", statement: "Ours will be better." }, swapTest: "x" }, DEFAULT_CONFIG);
  assert.equal(status(c, "pitch.advantage"), "warn");
});

test("script: narration is separated from on-screen notes", () => {
  const s = parseScript("# T\n\n## One\n\n**Narration:**\nHello there.\n\n**On screen:** BIG TEXT\n\n## Two\n\n**Narration:**\nBye now.\n", "Narration");
  assert.deepEqual(s.map((x) => x.narration), ["Hello there.", "Bye now."]);
  assert.equal(parseScript("Just plain text with no headings.", "Narration")[0]!.narration, "Just plain text with no headings.");
});

const sources = parseSources(
  'claim,source,url,tier,status,quote\n"Ships sat for 21 days","Log","https://archive.example/log","A","full-text","We lay becalmed one and twenty days."\n"Buoys recorded 3 squalls","Data","https://data.example/buoy","A","full-text","Three squalls were recorded."\n"The belt moves north in summer","Paper","https://journal.example/itcz","A","abstract only","The convergence zone migrates."\n',
  "csv",
);

test("script: figures missing from the source table are a warning, sourced ones are not", () => {
  const md = "## A\n\nThe ship sat for 21 days, and 480 sailors waited.\n";
  const c = gateScript({ markdown: md, sources }, DEFAULT_CONFIG);
  const fig = c.find((x) => x.id === "script.figures")!;
  assert.equal(fig.status, "warn");
  assert.match(fig.message, /480/);
  assert.doesNotMatch(fig.message, /21/);
});

test("script: reading a source out word for word is blocked, a rewrite is not", () => {
  const quote = "The convergence zone is a belt of low pressure that circles the planet near the equator where the trade winds of both hemispheres meet and rise";
  const rows = sources.map((r, i) => (i === 2 ? { ...r, quote } : r));
  const copied = gateScript({ markdown: `## A\n\n${quote}.\n`, sources: rows }, DEFAULT_CONFIG);
  assert.equal(status(copied, "script.verbatim"), "block");
  const rewritten = gateScript({ markdown: "## A\n\nNear the equator two wind systems collide, and the air has nowhere to go but up. Sailors called the result the doldrums.\n", sources: rows }, DEFAULT_CONFIG);
  assert.equal(status(rewritten, "script.verbatim"), "pass");
});

test("script: no source table blocks; encyclopedia-only research blocks", () => {
  assert.equal(status(gateScript({ markdown: "## A\n\nSome narration here.\n", sources: null }, DEFAULT_CONFIG), "script.sources"), "block");
  const wiki = sources.map((r) => ({ ...r, url: "https://en.wikipedia.org/wiki/Doldrums" }));
  assert.equal(status(gateScript({ markdown: "## A\n\nSome narration here.\n", sources: wiki }, DEFAULT_CONFIG), "script.sources.depth"), "block");
});

test("script: channel phrases and pacing limits come from the config", () => {
  const config = resolveConfig({ bannedPhrases: ["mind-blowing"], script: { wordRange: [100, 200] } });
  const c = gateScript({ markdown: "## A\n\nThis is a mind-blowing story.\n", sources }, config);
  assert.equal(status(c, "script.stock-phrases"), "warn");
  assert.equal(status(c, "script.length"), "warn");
});

test("false positive guard: stock phrases match whole words only", () => {
  const c = gateScript({ markdown: "## A\n\nThe tapestries in the hall were delivered late.\n", sources }, DEFAULT_CONFIG);
  assert.equal(status(c, "script.stock-phrases"), "pass");
});

test("script: a reused outline is caught against earlier scripts, at Low risk until calibration backs the rule", () => {
  const t = (p: string) => `Welcome back. Today we count down the facts about ${p} that will amaze you. First, ${p} is one of the most fascinating objects in the sky and people have studied it for hundreds of years. Second, a day on ${p} is very different from a day here, which surprises most people who hear it. Third, many missions went to ${p} and each one revealed something new.`;
  const c = gateScript({ markdown: `## A\n\n${t("Saturn")}\n`, sources, previous: [{ ref: "mars", label: "mars", text: t("Mars") }] }, DEFAULT_CONFIG);
  assert.equal(status(c, "script.repetition"), "warn");
});

test("cut: stylized animation with licensed archive material passes; missing fields only warn", () => {
  assert.ok(gateCut({}, DEFAULT_CONFIG).every((c) => c.status === "warn" || c.status === "info"));
  const c = gateCut({ segments: [{ source: "stock", seconds: 60, license: "Stock site standard license" }, { source: "original", seconds: 40 }] }, DEFAULT_CONFIG);
  assert.equal(status(c, "cut.reuse"), "warn");
  assert.equal(status(c, "cut.rights"), "pass");
});

test("csv parser handles quotes, commas and newlines inside fields", () => {
  assert.deepEqual(parseCsv('a,b\n"x, y","he said ""hi""\nthere"\n'), [["a", "b"], ["x, y", 'he said "hi"\nthere']]);
});

test("cut: a cloned real voice needs recorded permission", () => {
  assert.equal(status(gateCut({ voice: { kind: "cloned-real-person" } }, DEFAULT_CONFIG), "cut.voice-clone"), "block");
  assert.equal(status(gateCut({ voice: { kind: "cloned-real-person", permission: "Written consent from the narrator, 2026-10-01" } }, DEFAULT_CONFIG), "cut.voice-clone"), "pass");
  assert.equal(status(gateCut({ voice: { kind: "directed-ai" } }, DEFAULT_CONFIG), "cut.voice-clone"), undefined);
});

test("cut gate: an AI avatar is fine unless it borrows a real face without permission or disclosure", () => {
  const avatar = (presenter: object, aiDisclosureEnabled = false) => status(gateCut({ presenter: { kind: "ai-avatar", ...presenter }, aiDisclosureEnabled }, DEFAULT_CONFIG), "cut.avatar");
  assert.equal(avatar({ likenessOf: "none" }), "pass");
  assert.equal(avatar({}), "warn");
  assert.equal(avatar({ likenessOf: "real-person" }, true), "block");
  assert.equal(avatar({ likenessOf: "real-person", permission: "Signed release, 2026-09-01" }), "block");
  assert.equal(avatar({ likenessOf: "real-person", permission: "Signed release, 2026-09-01" }, true), "pass");
  assert.equal(avatar({ likenessOf: "self" }), "warn");
  assert.equal(avatar({ likenessOf: "self" }, true), "pass");
  assert.equal(status(gateCut({ presenter: { kind: "human" } }, DEFAULT_CONFIG), "cut.avatar"), undefined);
});

test("cut: a disclaimer or credit line is not a license", () => {
  const c = gateCut({ segments: [{ source: "third-party", seconds: 10, license: "No copyright intended, all rights go to the owner" }, { source: "original", seconds: 90 }] }, DEFAULT_CONFIG);
  assert.equal(status(c, "cut.rights"), "block");
});

test("false positive guard: licensed stock with your own narration over it is not reused content", () => {
  const c = gateCut({ segments: [{ source: "stock", seconds: 540, license: "Stock site standard license", transformed: true }, { source: "original", seconds: 60 }] }, DEFAULT_CONFIG);
  assert.equal(status(c, "cut.reuse"), "pass");
  const raw = gateCut({ segments: [{ source: "stock", seconds: 540, license: "Stock site standard license" }, { source: "original", seconds: 60 }] }, DEFAULT_CONFIG);
  assert.equal(status(raw, "cut.reuse"), "block");
});

test("script: bracketed edit notes are not narration", () => {
  assert.equal(parseScript("## A\n\nSpoken line.\n[cut to map]\n", "Narration")[0]!.narration, "Spoken line.");
});

test("a reviewer's judgment can warn but never block", () => {
  const r = runGate("pitch", dir("good-draft"), { verdicts: [{ id: "pitch-swap-test", verdict: "fail", note: "Any channel could post this." }] });
  assert.equal(r.result, "warn");
  assert.equal(r.topFixes[0]!.kind, "judgment");
});
