// Regressions found by running the tool on a real channel and a real draft.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse as parseYaml } from "yaml";
import { auditChannel } from "../src/channel.ts";
import { DEFAULT_CONFIG, resolveConfig } from "../src/config.ts";
import { findExplanations } from "../src/explain.ts";
import { gateScript, parseScript } from "../src/gate/script.ts";
import { runGate } from "../src/gate/index.ts";
import { parseSources } from "../src/gate/sources.ts";
import { loadSnapshot } from "../src/ingest/files.ts";
import { fetchChannel } from "../src/ingest/youtube.ts";
import { TEMPLATES } from "../src/templates.ts";

const root = (p: string) => new URL(`../${p}`, import.meta.url).pathname;

test("the plugin and the skills run the published npm package", () => {
  const plugin = JSON.parse(readFileSync(root(".claude-plugin/plugin.json"), "utf8"));
  const pkg = JSON.parse(readFileSync(root("package.json"), "utf8"));
  // Pinned to the exact release: plugin directories refuse a launcher that runs "@latest".
  assert.deepEqual(plugin.mcpServers["unslop-channel"].args, ["-y", `@udify-hq/unslop-channel@${pkg.version}`, "mcp"]);
  assert.equal(plugin.version, pkg.version);
  const server = JSON.parse(readFileSync(root("server.json"), "utf8"));
  assert.equal(server.name, pkg.mcpName);
  assert.equal(server.version, pkg.version);
  assert.equal(server.packages[0].identifier, pkg.name);
  assert.equal(server.packages[0].version, pkg.version);
  assert.ok(server.description.length <= 100, "the MCP Registry limits the description to 100 characters");
  for (const f of ["skills/channel-check/SKILL.md", "skills/video-gate/SKILL.md", "examples/AGENTS-snippet.md", "README.md"])
    assert.doesNotMatch(readFileSync(root(f), "utf8"), /github:nhule9279/, f);
});

test("the config file that init writes is accepted by check", () => {
  const cfg = resolveConfig(parseYaml(TEMPLATES["unslop.config.yaml"]!));
  assert.equal(cfg.channel.hostIsCredentialedHuman, false);
  assert.equal(resolveConfig({ channel: { name: "Tidepool Atlas", niche: "ocean science" } }).channel.name, "Tidepool Atlas");
  assert.throws(() => resolveConfig({ channel: { nmae: "typo" } }), /Unknown config key "channel.nmae"/);
});

test("a wrong handle explains what to check instead of a bare HTTP 404", async () => {
  const notFound = async () => ({ ok: false, status: 404, text: async () => "" });
  await assert.rejects(fetchChannel("@tidepool-atlas", { fetcher: notFound }), (e: Error) => {
    assert.match(e.message, /No YouTube channel found for @tidepool-atlas/);
    assert.match(e.message, /Check the spelling/);
    assert.doesNotMatch(e.message, /HTTP 404/);
    return true;
  });
  const empty = async () => ({ ok: true, status: 200, text: async () => "{}" });
  await assert.rejects(fetchChannel("@tidepool-atlas", { apiKey: "k", fetcher: empty }), /Check the spelling/);
});

test("false positive guard: a year in the source name counts as sourced", () => {
  const sources = parseSources('claim,source,url,tier,status,quote\n"Eel larvae drift for months","O\'Regan et al. (2000)",https://journal.example/a,primary,full-text,"larvae drift"\n"Tagging confirmed the route","Hale and Moss (2004)",https://journal.example/b,primary,full-text,"tags confirmed"\n"Spawning is unseen","Field survey report 2002",https://journal.example/c,primary,full-text,"never observed"\n', "csv");
  const md = "## One\n\nIn 2000 a team showed that larvae drift for months. A 2002 survey never saw spawning. In 2004 tagging confirmed the route. About 7,300 eels were tagged.\n";
  const check = gateScript({ markdown: md, sources }, DEFAULT_CONFIG).find((c) => c.id === "script.figures")!;
  assert.equal(check.status, "warn");
  assert.deepEqual(check.evidence.map((e) => e.ref), ["7300"]);
  assert.match(check.evidence[0]!.detail!, /eels were tagged/);
});

test("explain accepts a single gate check and points to its stage", () => {
  assert.deepEqual(findExplanations(DEFAULT_CONFIG, "script.figures").map((e) => e.id), ["gate.script"]);
  assert.deepEqual(findExplanations(DEFAULT_CONFIG, "cut.avatar").map((e) => e.id), ["gate.cut"]);
  assert.deepEqual(findExplanations(DEFAULT_CONFIG, "title-templating").map((e) => e.id), ["title-templating"]);
  assert.throws(() => findExplanations(DEFAULT_CONFIG, "nope"), /Unknown signal/);
});

test("narration labels in other languages work without config, and custom ones through config", () => {
  const vi = parseScript("## Mở đầu\n\n**Lời đọc:**\nXin chào các bạn.\n\n**Hình ảnh:** bản đồ\n");
  assert.equal(vi[0]!.narration, "Xin chào các bạn.");
  const custom = parseScript("## A\n\n**Host:**\nHello.\n\n**B-roll:** harbour\n", ["Host"]);
  assert.equal(custom[0]!.narration, "Hello.");
  assert.equal(resolveConfig({ script: { narrationLabel: ["Host", "Guest"] } }).script.narrationLabel.length, 2);
});

test("both report types expose verdict the same way", () => {
  const channel = auditChannel(loadSnapshot(root("examples/channels/templated-channel.json")));
  const gate = runGate("cut", root("examples/drafts/slop-draft"));
  assert.equal(channel.verdict, channel.overall.verdict);
  assert.equal(channel.verdict, "Needs fixing");
  assert.equal(gate.verdict, "Needs fixing");
  assert.ok(channel.signals.every((s) => s.verdict) && gate.checks.every((c) => c.verdict));
});
