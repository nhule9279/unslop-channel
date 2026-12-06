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
  assert.deepEqual(tools.tools.map((t) => t.name).sort(), ["audit_channel", "check_video_draft", "compare_scripts", "explain_signal"]);

  const text = (r: unknown) => ((r as { content: { text: string }[] }).content[0]!.text);
  const audit = JSON.parse(text(await client.callTool({ name: "audit_channel", arguments: { snapshotPath: path("channels/templated-channel.json") } })));
  assert.equal(audit.overall.level, "fail");

  const gate = JSON.parse(text(await client.callTool({ name: "check_video_draft", arguments: { stage: "script", dir: path("drafts/good-draft") } })));
  assert.equal(gate.result, "pass");

  const bad = await client.callTool({ name: "check_video_draft", arguments: { stage: "cut", dir: path("drafts/nope") } });
  assert.equal(bad.isError, true);
  await client.close();
});
