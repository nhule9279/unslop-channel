import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DEFAULT_CONFIG, resolveConfig } from "../src/config.ts";
import { adSuitability, listItems, outlineShare, promisedCount, sameTemplateCheck, stripSharedFrame, titleChecks } from "../src/gate/content.ts";
import { checkDraft } from "../src/gate/draft.ts";
import type { ChannelSnapshot } from "../src/types.ts";

// Fictional channels and drafts only.
const templated = JSON.parse(readFileSync(new URL("../examples/channels/templated-channel.json", import.meta.url), "utf8")) as ChannelSnapshot;
const original = JSON.parse(readFileSync(new URL("../examples/channels/original-channel.json", import.meta.url), "utf8")) as ChannelSnapshot;
const docs = (s: ChannelSnapshot) => s.videos.filter((v) => v.transcript).map((v) => ({ ref: v.id, label: v.title, text: v.transcript! }));

test("same template: the newest planet video against the rest is Low risk, naming the closest videos (#90 test 1)", () => {
  const [draft, ...rest] = docs(templated);
  const c = sameTemplateCheck(draft!.text, rest, DEFAULT_CONFIG)!;
  assert.equal(c.status, "warn");
  assert.ok((c.metrics!.alikeVideos as number) >= 3);
  assert.ok((c.metrics!.maxOutlineShare as number) > 0.5);
  assert.equal(c.evidence.length, 3);
  assert.match(c.fix!, /Build it from its own question and research/);
  // Low risk at most until calibration: never High risk with scored off.
  assert.notEqual(c.status, "block");
});

test("same template: an original channel's videos do not share an outline (#90)", () => {
  const [draft, ...rest] = docs(original);
  const c = sameTemplateCheck(draft!.text, rest, DEFAULT_CONFIG)!;
  assert.equal(c.status, "pass", JSON.stringify(c.metrics));
});

const INTRO = "Welcome to Harbour Notes, the show about small ports and the people who keep them running. I am your host, and this is another episode.";
const EPISODES = [
  "Gulls nest on the breakwater every April, and the harbour master marks each nest with chalk so the crane drivers can steer around them. Last spring one pair raised three chicks beside a stack of rusted chain. The crew named them after old tugboats and fed them sardine heads at lunch, which the master pretended not to notice.",
  "Ice closed the inner basin for nine days in the winter of the long frost. Fishermen walked out to their boats with kettles of hot water to free the ropes. A baker from the hill delivered bread by sled, and children skated rings around the moored trawlers until the thaw cracked the surface overnight.",
  "The old customs house still keeps a ledger of every cargo that landed before the railway arrived. Pages list barrels of salt, crates of oranges, a piano, and once a live bear bound for a travelling circus. Archivists now scan the brittle paper one sheet at a time, wearing cotton gloves and working by lamplight.",
  "A diver named Ruth inspects the harbour wall twice a year. She swims along the stones with a slate tied to her wrist, sketching cracks and noting where mussels have loosened the mortar. Her drawings guide the masons, who rebuild one section each summer when the water is calm and the tides are low.",
  "Ferries once ran to the island every hour, but now only two crossings remain each day. The captain knows every regular passenger by name: a nurse, a postman, two schoolteachers and a farmer who brings eggs to the market. On foggy mornings she sounds the horn three times before leaving the pier.",
];

test("a series with a recurring format and its own content per episode, and a shared intro, is not flagged (#90 tests 2 and 3)", () => {
  const eps = EPISODES.map((e, i) => ({ ref: `ep${i}`, label: `Episode ${i}`, text: `${INTRO} ${e} Thanks for listening, and see you at the next tide.` }));
  const [draft, ...rest] = eps;
  const c = sameTemplateCheck(draft!.text, rest, DEFAULT_CONFIG)!;
  assert.equal(c.status, "pass", JSON.stringify(c.metrics));
  const [d, r] = stripSharedFrame(eps.map((e) => e.text));
  assert.ok(outlineShare(d!, r!).share < 0.5);
});

test("title count: 'Top 10 facts' with 7 numbered items is Low risk, with 10 nothing (#90 test 7)", () => {
  assert.equal(promisedCount("Top 10 Facts About Venus"), 10);
  assert.equal(promisedCount("Why the 1990s changed radio"), undefined);
  const items = (n: number) => Array.from({ length: n }, (_, i) => `Number ${i + 1}. Venus fact ${i + 1} about clouds and heat.`).join(" ");
  assert.equal(listItems(items(7)), 7);
  const seven = titleChecks("Top 10 Facts About Venus", `Venus is hot. ${items(7)}`);
  assert.equal(seven.checks.find((c) => c.id === "script.title-count")!.status, "warn");
  const ten = titleChecks("Top 10 Facts About Venus", `Venus is hot. ${items(10)}`);
  assert.equal(ten.checks.find((c) => c.id === "script.title-count")!.status, "pass");
  assert.equal(ten.checks.find((c) => c.id === "script.title-topic")!.status, "pass");
});

test("title topic: a title naming something the script never mentions is Low risk (#90)", () => {
  const r = titleChecks("The Pyramids of Giza Were Built by Sailors", "Harbour gulls nest on the breakwater every April and the crane drivers steer around them.");
  const c = r.checks.find((x) => x.id === "script.title-topic")!;
  assert.equal(c.status, "warn");
  assert.match(c.message, /"pyramids"/);
});

test("a dramatic promise in the title goes to the judgment item with evidence, not to a measured flag (#90 test 8)", () => {
  const script = "Fog banks form over the bay when warm air meets the cold current. Sailors learned to read them from the colour of the water.";
  const r = titleChecks("The Truth They Hide About Fog", script);
  assert.match(r.promise!, /strong promise \("The Truth They"/i);
  assert.ok(r.checks.every((c) => c.status !== "warn" || c.id === "script.title-topic"));
  const report = checkDraft({ name: "fog", reason: "test", script: { name: "s.md", text: `# The Truth They Hide About Fog\n\n${script}\n`, captions: false } }, DEFAULT_CONFIG);
  const j = report.judgments.find((x) => x.id === "script-packaging-delivers")!;
  assert.match(j.trigger!, /strong promise/);
  assert.equal(report.verdict, "No flags");
});

test("ads: strong profanity in the title is Likely limited; once deep in the script is Likely full ads; the draft verdict never moves (#90 test 9)", () => {
  const body = Array.from({ length: 40 }, (_, i) => `The keeper polished lens number ${i} until it shone across the bay.`).join(" ");
  assert.equal(adSuitability({ title: "What the fuck happened to the lighthouse", script: body, factual: false }).level, "Likely limited");
  const deep = adSuitability({ title: "What happened to the lighthouse", script: `${body} Then he said, oh shit, the lamp is out. ${body}`, factual: false });
  assert.equal(deep.level, "Likely full ads");
  assert.equal(deep.lines[0]!.category, "occasional profanity");
  assert.equal(adSuitability({ title: "Damn, what a storm", script: body, factual: false }).level, "Likely full ads");
  const r = checkDraft({ name: "x", reason: "test", script: { name: "s.md", text: `# What the fuck happened to the lighthouse\n\n${body}\n`, captions: false } }, DEFAULT_CONFIG);
  assert.equal(r.ads!.level, "Likely limited");
  assert.equal(r.verdict, "No flags");
  assert.ok(!r.topFixes.some((f) => /ads/i.test(f.title)));
});

test("ads: a factual documentary about a war with a neutral title is Likely full ads, categories listed (#90 test 10)", () => {
  const script = "Historians describe the bombing of the port in 1941. Survivors recall the hostage crisis that followed, and the war crimes trials years later. Archive letters show how the town rebuilt its docks. The killing of civilians is documented in the court records.";
  const a = adSuitability({ title: "How the port town rebuilt after 1941", script, factual: true });
  assert.equal(a.level, "Likely full ads");
  assert.ok(a.lines.some((l) => l.category === "sensitive events"));
  assert.match(a.note, /not a prediction/);
  const notFactual = adSuitability({ title: "How the port town rebuilt after 1941", script, factual: false });
  assert.equal(notFactual.level, "May be limited");
});

test("ads: a script in another language is Not checked (language) (#90)", () => {
  const vi = "Ngọn hải đăng trên đảo đã sáng suốt một trăm năm. Người giữ đèn lau kính mỗi sáng và ghi nhật ký thủy triều. Khi bão đến, ông thắp đèn sớm hơn và ngồi canh đến sáng. Dân làng vẫn kể chuyện ông cho con cháu nghe mỗi mùa gió.";
  assert.equal(adSuitability({ title: "Ngọn hải đăng", script: vi, factual: false }).level, "Not checked");
});

test("a local draft with no channel says how to name one; the outline check never stops by default (#90)", () => {
  const r = checkDraft({ name: "x", reason: "test", script: { name: "s.md", text: `# A harbour story\n\n${EPISODES[0]}\n`, captions: false } }, DEFAULT_CONFIG);
  const c = r.checks.find((x) => x.id === "script.outline")!;
  assert.equal(c.status, "skipped");
  assert.match(c.message, /--channel @handle/);
  const [draft, ...rest] = docs(templated);
  const withChannel = checkDraft({ name: "x", reason: "test", script: { name: "s.txt", text: draft!.text, captions: true }, title: draft!.label, previous: rest }, resolveConfig({ thresholds: { scriptRepetition: { review: 1.01, fail: 1.01 } } }));
  assert.equal(withChannel.checks.find((x) => x.id === "script.outline")!.status, "warn");
  assert.equal(withChannel.verdict, "Needs fixing");
  assert.equal(withChannel.counts.high, 0);
});

test("captions without sentence punctuation are not compared by outline, never flagged (#90 calibration)", () => {
  const flat = (t: string) => t.replace(/[.?!]/g, "").toLowerCase();
  const [draft, ...rest] = docs(templated);
  const c = sameTemplateCheck(flat(draft!.text), rest, DEFAULT_CONFIG)!;
  assert.equal(c.status, "skipped");
  const others = sameTemplateCheck(draft!.text, rest.map((d) => ({ ...d, text: flat(d.text) })), DEFAULT_CONFIG)!;
  assert.equal(others.status, "skipped");
});

test("title count: a stray 'number 5' or a short run of ordinals in prose is not a list, so nothing is compared (#93 review)", () => {
  const prose = "Venus is hot. We took the number 5 bus to the observatory. First we looked at the clouds, second at the heat, third at the sky.";
  assert.equal(listItems("We took the number 5 bus to the observatory and stayed late."), 0);
  const c = titleChecks("7 Reasons Venus Is Hot", prose).checks.find((x) => x.id === "script.title-count")!;
  assert.equal(c.status, "info");
});

test("--channel takes a value only when it looks like a channel; otherwise it still forces a channel check (#93 review)", async () => {
  const { splitChannelFlag } = await import("../src/args.ts");
  assert.deepEqual(splitChannelFlag(["check", "--channel", "script.md"]), ["check", "--channel-check", "script.md"]);
  assert.deepEqual(splitChannelFlag(["check", "draft/", "--channel"]), ["check", "draft/", "--channel-check"]);
  assert.deepEqual(splitChannelFlag(["check", "draft/", "--channel", "@harbournotes"]), ["check", "draft/", "--channel", "@harbournotes"]);
  assert.deepEqual(splitChannelFlag(["check", "--channel", "https://www.youtube.com/@harbournotes"]), ["check", "--channel", "https://www.youtube.com/@harbournotes"]);
});

test("a channel with no transcripts says so instead of leaving the outline out (#93 review)", () => {
  const r = checkDraft({ name: "x", reason: "test", script: { name: "s.md", text: `# A harbour story\n\n${EPISODES[0]}\n`, captions: false }, previous: [] }, DEFAULT_CONFIG);
  const c = r.checks.find((x) => x.id === "script.outline")!;
  assert.equal(c.status, "skipped");
  assert.match(c.message, /No earlier scripts or channel transcripts/);
});
