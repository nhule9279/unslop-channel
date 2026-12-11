import assert from "node:assert/strict";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMcpServer } from "../src/mcp.ts";

const path = (p: string) => new URL(`../examples/${p}`, import.meta.url).pathname;

test("the MCP server exposes the engine and returns the same verdicts as the CLI", async () => {
  const [a, b] = InMemoryTransport.createLinkedPair();
  const server = createMcpServer();
  const client = new Client({ name: "test", version: "0" });
  await Promise.all([server.connect(a), client.connect(b)]);

  const tools = await client.listTools();
  assert.deepEqual(tools.tools.map((t) => t.name).sort(), ["audit_channel", "check_video_draft", "compare_scripts", "explain_signal", "open_report"]);

  const text = (r: unknown) => ((r as { content: { text: string }[] }).content[0]!.text);
  const audit = JSON.parse(text(await client.callTool({ name: "audit_channel", arguments: { snapshotPath: path("channels/templated-channel.json") } })));
  assert.equal(audit.overall.level, "fail");

  const gate = JSON.parse(text(await client.callTool({ name: "check_video_draft", arguments: { stage: "script", dir: path("drafts/good-draft") } })));
  assert.equal(gate.result, "pass");

  // Without a stage it is the draft check: only a path, no questions, declarations hide their notes (#84).
  const draft = JSON.parse(text(await client.callTool({ name: "check_video_draft", arguments: { path: path("drafts/good-draft"), voice: "human", noSearch: true } })));
  assert.equal(draft.type, "video-draft");
  assert.equal(draft.verdict, "No flags");
  assert.equal(draft.detected.reason, `${path("drafts/good-draft")} is a folder`);

  const bad = await client.callTool({ name: "check_video_draft", arguments: { stage: "cut", dir: path("drafts/nope") } });
  assert.equal(bad.isError, true);
  await client.close();
});

test("audit_channel returns a summary, the report path and an inline view for hosts with MCP Apps", async () => {
  const { existsSync, readFileSync } = await import("node:fs");
  const [a, b] = InMemoryTransport.createLinkedPair();
  const server = createMcpServer();
  const client = new Client({ name: "test", version: "0" });
  await Promise.all([server.connect(a), client.connect(b)]);
  const tools = await client.listTools();
  const audit = tools.tools.find((t) => t.name === "audit_channel")!;
  assert.equal((audit._meta as { ui: { resourceUri: string } }).ui.resourceUri, "ui://unslop/report.html");
  assert.deepEqual((tools.tools.find((t) => t.name === "open_report")!._meta as { ui: { visibility: string[] } }).ui.visibility, ["app"]);
  assert.doesNotMatch(audit.description!, /per-signal scores|Scores are computed/i);

  const r = (await client.callTool({ name: "audit_channel", arguments: { snapshotPath: path("channels/templated-channel.json") } })) as { structuredContent: { summary: { verdict: string; rulesFlagged: number }; reportPath: string; html: string; card: { headline: string } }; content: { text: string }[] };
  assert.equal(r.structuredContent.summary.verdict, "Needs fixing");
  assert.ok(existsSync(r.structuredContent.reportPath));
  assert.match(readFileSync(r.structuredContent.reportPath, "utf8"), /Share your result/);
  assert.match(r.content[1]!.text, /Full HTML report/);
  assert.ok(r.structuredContent.reportPath.endsWith(`-${(r.structuredContent.card as unknown as { date: string }).date}.html`));
  assert.match(r.structuredContent.html, /Fix first: Mass-produced uploads/);
  assert.doesNotMatch(r.structuredContent.html, /\/100|<script/i);

  const view = await client.readResource({ uri: "ui://unslop/report.html" });
  const c = view.contents[0] as { mimeType: string; text: string };
  assert.equal(c.mimeType, "text/html;profile=mcp-app");
  assert.match(c.text, /window\.McpApps=/);
  assert.doesNotMatch(c.text, /<script[^>]+src=/i);

  // The view can only open files this server wrote.
  const refused = await client.callTool({ name: "open_report", arguments: { path: "/etc/passwd" } });
  assert.equal(refused.isError, true);
  await client.close();
});

test("audit_channel still returns the check when the report file cannot be written", async () => {
  const [a, b] = InMemoryTransport.createLinkedPair();
  const server = createMcpServer();
  const client = new Client({ name: "test", version: "0" });
  await Promise.all([server.connect(a), client.connect(b)]);
  const saved = process.env.TMPDIR;
  process.env.TMPDIR = "/nonexistent/unslop-test";
  try {
    const r = (await client.callTool({ name: "audit_channel", arguments: { snapshotPath: path("channels/templated-channel.json") } })) as { isError?: boolean; structuredContent?: unknown; content: { text: string }[] };
    assert.notEqual(r.isError, true);
    assert.equal(r.content.length, 1);
    assert.equal(JSON.parse(r.content[0]!.text).overall.level, "fail");
    assert.equal(r.structuredContent, undefined);
  } finally {
    if (saved === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = saved;
    await client.close();
  }
});

test("check_video_draft takes the agent's answers, shows them labelled, never changes the result, and returns an inline view (#92)", async () => {
  const { existsSync, mkdtempSync, readFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const cache = mkdtempSync(join(tmpdir(), "unslop-mcp-"));
  process.env.UNSLOP_CACHE_DIR = cache;
  try {
    const [a, b] = InMemoryTransport.createLinkedPair();
    const server = createMcpServer();
    const client = new Client({ name: "test", version: "0" });
    await Promise.all([server.connect(a), client.connect(b)]);
    const tool = (await client.listTools()).tools.find((t) => t.name === "check_video_draft")!;
    assert.equal((tool._meta as { ui: { resourceUri: string } }).ui.resourceUri, "ui://unslop/report.html");
    type R = { structuredContent: { reportPath: string; html: string; card: { level: string; fixes: string[] } }; content: { text: string }[] };
    const first = (await client.callTool({ name: "check_video_draft", arguments: { path: path("drafts/good-draft"), voice: "human", noSearch: true } })) as R;
    const plain = JSON.parse(first.content[0]!.text);
    const answers = plain.judgments.map((j: { id: string }) => ({ id: j.id, verdict: "fail", note: "Fictional answer." }));
    const second = (await client.callTool({ name: "check_video_draft", arguments: { path: path("drafts/good-draft"), voice: "human", answers, noSearch: true } })) as R;
    const answered = JSON.parse(second.content[0]!.text);
    assert.equal(answered.verdict, plain.verdict);
    assert.deepEqual(answered.topFixes, plain.topFixes);
    assert.ok(answered.judgments.every((j: { verdict?: { assessor: string } }) => j.verdict?.assessor === "agent"));
    // Passing answers is the same check shown again, not a new run in the draft's history.
    assert.equal(answered.history, undefined);
    assert.ok(existsSync(second.structuredContent.reportPath));
    assert.match(readFileSync(second.structuredContent.reportPath, "utf8"), /Agent&#39;s judgment/);
    assert.match(second.structuredContent.html, /Open full report/);
    assert.doesNotMatch(second.structuredContent.html, /id="save"/);
  } finally {
    delete process.env.UNSLOP_CACHE_DIR;
    rmSync(cache, { recursive: true, force: true });
  }
});

test("lang on the MCP tools gives the words in that language and the same result (#98)", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const cache = mkdtempSync(join(tmpdir(), "unslop-lang-"));
  process.env.UNSLOP_CACHE_DIR = cache;
  const [a, b] = InMemoryTransport.createLinkedPair();
  const server = createMcpServer();
  const client = new Client({ name: "test", version: "0" });
  await Promise.all([server.connect(a), client.connect(b)]);
  const text = (r: unknown) => ((r as { content: { text: string }[] }).content[0]!.text);
  const snapshotPath = path("channels/templated-channel.json");
  const enJson = JSON.parse(text(await client.callTool({ name: "audit_channel", arguments: { snapshotPath } })));
  const viJson = JSON.parse(text(await client.callTool({ name: "audit_channel", arguments: { snapshotPath, lang: "vi" } })));
  assert.equal(viJson.overall.level, enJson.overall.level);
  assert.notEqual(viJson.overall.summary, enJson.overall.summary);
  const viMd = text(await client.callTool({ name: "check_video_draft", arguments: { path: path("drafts/good-draft"), voice: "human", lang: "vi", format: "md", fresh: true, noSearch: true } }));
  assert.match(viMd, /Chưa thấy lỗi/);
  const explained = JSON.parse(text(await client.callTool({ name: "explain_signal", arguments: { id: "mass-production", lang: "vi" } })));
  assert.notEqual(explained[0].how, JSON.parse(text(await client.callTool({ name: "explain_signal", arguments: { id: "mass-production" } })))[0].how);
  // The inline view: each language copy copies, draws and speaks in its own language, whatever lang was asked.
  type View = { structuredContent: { cards: Record<string, { fixes: string[] }>; words: Record<string, { copied: string }>; html: string } };
  const view = ((await client.callTool({ name: "audit_channel", arguments: { snapshotPath } })) as View).structuredContent;
  assert.match(view.cards.en!.fixes[0]!, /Mass-produced uploads/);
  assert.match(view.cards.vi!.fixes[0]!, /Đăng hàng loạt/);
  assert.equal(view.words.vi!.copied, "Đã sao chép.");
  assert.match(view.html, /id="vi-copyfix"/);
  const draftView = ((await client.callTool({ name: "check_video_draft", arguments: { path: path("drafts/slop-draft"), fresh: true, noSearch: true } })) as View).structuredContent;
  assert.notDeepEqual(draftView.cards.vi!.fixes, draftView.cards.en!.fixes);
  const wrong = await client.callTool({ name: "audit_channel", arguments: { snapshotPath, lang: "fr" } });
  assert.equal(wrong.isError, true);
  await client.close();
  delete process.env.UNSLOP_CACHE_DIR;
  rmSync(cache, { recursive: true, force: true });
});
