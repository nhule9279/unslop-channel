import "./platform-node.ts";
import { RESOURCE_MIME_TYPE, registerAppResource, registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { channelCheck, compare, detectTarget, draftCheck, gate, reportThumbnails } from "./actions.ts";
import { localDate, openFile, reportPath } from "./cli-output.ts";
import { REPORT_VIEW_URI, reportViewHtml } from "./mcp-app.ts";
import { renderChannelFragment, renderChannelHtml, reportData } from "./report-html.ts";
import { loadConfig } from "./config-file.ts";
import { findExplanations } from "./explain.ts";
import { render } from "./report.ts";
import { VERSION } from "./version.ts";

type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean };

async function reply(fn: () => Promise<string> | string): Promise<ToolResult> {
  try {
    return { content: [{ type: "text", text: await fn() }] };
  } catch (err) {
    return { content: [{ type: "text", text: err instanceof Error ? err.message : String(err) }], isError: true };
  }
}

const format = z.enum(["json", "md"]).default("json").describe("json for the full report, md for a one-page summary");

/** A thin MCP shell over the same engine the CLI uses. Read-only: it never writes to a channel. */
export function createMcpServer(): McpServer {
  const server = new McpServer({ name: "unslop-channel", version: VERSION });
  const written = new Set<string>();

  registerAppTool(
    server,
    "audit_channel",
    {
      title: "Check a channel",
      description:
        "Check a YouTube channel against the published monetization policies on inauthentic and reused content. Results are computed by code and reproducible. Returns a compact summary to read first (verdict, rules flagged with evidence videos, fixes as checklist lines, what was read), then each rule's result, how far calibration backs it, and the top three fixes. There is no score: present the verdict, the flagged rules and the fixes, never a number out of 100 or a prediction of monetization. Works without an API key: the upload history, preview frames, viewer comments and transcripts for a sample of videos are read from public YouTube pages (transcripts through a hidden Chrome with a temporary profile when YouTube serves them to browsers only). Set feedOnly to read only the public feed. Also writes the full HTML report (with a share card the user fills) to a local file and returns its path; hosts with MCP Apps show the result inline.",
      inputSchema: {
        channel: z.string().optional().describe("@handle, channel ID (UC...), channel URL, or a link to one of the channel's videos"),
        snapshotPath: z.string().optional().describe("Path to a saved channel snapshot JSON, instead of fetching"),
        transcriptsDir: z.string().optional().describe("Folder of transcripts named <videoId>.txt|.md|.srt|.vtt"),
        configPath: z.string().optional(),
        feedOnly: z.boolean().optional().describe("Read only the public feed and thumbnails: no upload history page, no preview frames, no comments, no transcripts"),
        noBrowser: z.boolean().optional().describe("Never start the Chrome installed on this machine (hidden, temporary profile) to read transcript panels of public video pages"),
        genre: z.enum(["factual", "story", "music"]).optional().describe("Override the detected genre. Only factual channels are asked for sources"),
        format,
      },
      annotations: { readOnlyHint: true },
      _meta: { ui: { resourceUri: REPORT_VIEW_URI } },
    },
    async ({ feedOnly, ...a }) => {
      try {
        const report = await channelCheck({ ...a, noHistory: feedOnly, noFrames: feedOnly, noComments: feedOnly, noTranscripts: feedOnly });
        const text = { type: "text" as const, text: render(report, a.format) };
        // The report file and the inline view are extras: if they fail, the check result still comes back.
        try {
          const date = localDate();
          // feedOnly reads nothing beyond the public feed, so no thumbnails are fetched for the report either.
          const thumbnails = a.snapshotPath || feedOnly ? {} : await reportThumbnails(report);
          const file = reportPath(report.channel.title, tmpdir(), date);
          writeFileSync(file, renderChannelHtml(report, { thumbnails, date }));
          written.add(file);
          return {
            content: [text, { type: "text" as const, text: `Full HTML report, with a share card the user can fill: ${file}` }],
            structuredContent: { summary: report.summary, reportPath: file, card: reportData(report, date), html: renderChannelFragment(report, { thumbnails }) },
          };
        } catch {
          return { content: [text] };
        }
      } catch (err) {
        return { content: [{ type: "text" as const, text: err instanceof Error ? err.message : String(err) }], isError: true };
      }
    },
  );

  registerAppResource(server, "Unslop report", REPORT_VIEW_URI, { description: "The channel check result, inline" }, async () => ({
    contents: [{ uri: REPORT_VIEW_URI, mimeType: RESOURCE_MIME_TYPE, text: reportViewHtml() }],
  }));

  registerAppTool(
    server,
    "open_report",
    {
      title: "Open the full report",
      description: "Open an HTML report written by audit_channel in the user's browser. Only for the inline report view.",
      inputSchema: { path: z.string() },
      _meta: { ui: { resourceUri: REPORT_VIEW_URI, visibility: ["app"] } },
    },
    async ({ path }) => {
      // Only a file this server wrote in this session: the view cannot open anything else.
      if (!written.has(path)) return { content: [{ type: "text" as const, text: "Not a report written in this session." }], isError: true };
      openFile(path);
      return { content: [{ type: "text" as const, text: `Opened ${path}` }] };
    },
  );

  server.registerTool(
    "check_video_draft",
    {
      title: "Check a video draft",
      description:
        "Check a video draft before it is published. Give path: a draft folder, a script file (.md, .txt, .docx, .srt, .vtt) or a link to an unlisted YouTube video, which is compared with its channel's published videos. Nothing is required beyond the path: the title and sources are taken from the script, and what cannot be determined comes back as notes that never change the result. Pass vs only for competing videos you actually opened, and the declarations (voice, presenter, footage, aiLabel) only when the user already said them; never ask the user for them. Pass channel (the creator's @handle) when known, so a local draft's outline is compared with the channel's recent videos. Returns No flags, Fix first or Stop per stage, up to three fixes, notes, an ads section that never changes the result, and the judgment items for a second reviewer. With stage, runs that one stage of the old gate on a folder of pitch.yaml / script.md + sources.csv / manifest.yaml instead.",
      inputSchema: {
        path: z.string().optional().describe("Draft folder, script file or unlisted video link"),
        stage: z.enum(["pitch", "script", "cut"]).optional().describe("Run one stage of the old gate on dir instead"),
        dir: z.string().optional().describe("Draft folder, for stage"),
        title: z.string().optional(),
        idea: z.string().optional().describe("The video's question or point of view, in one sentence"),
        vs: z.array(z.string()).optional().describe("Links to 1-3 competing videos you opened"),
        voice: z.enum(["human", "ai", "cloned"]).optional(),
        presenter: z.enum(["none", "self", "ai-avatar", "real-person"]).optional(),
        footage: z.enum(["none", "stock", "third-party"]).optional(),
        aiLabel: z.enum(["on", "off"]).optional(),
        previousDir: z.string().optional().describe("Folder of earlier scripts, to catch a reused outline"),
        channel: z.string().optional().describe("The creator's channel (@handle or link), to compare a local draft's outline with its recent videos"),
        judgmentsPath: z.string().optional(),
        configPath: z.string().optional(),
        format,
      },
      annotations: { readOnlyHint: true },
    },
    (a) =>
      reply(async () => {
        if (a.stage) return render(gate({ stage: a.stage, dir: a.dir ?? a.path ?? ".", configPath: a.configPath, judgmentsPath: a.judgmentsPath, previousDir: a.previousDir }), a.format);
        const target = a.path ?? a.dir;
        if (!target) throw new Error("Give path: a draft folder, a script file or a link to an unlisted video.");
        const detected = await detectTarget(target, "draft");
        const report = await draftCheck({ target, page: detected.page, configPath: a.configPath, judgmentsPath: a.judgmentsPath, previousDir: a.previousDir, channelRef: a.channel, title: a.title, idea: a.idea, vs: a.vs, declared: { voice: a.voice, presenter: a.presenter, footage: a.footage, aiLabel: a.aiLabel } });
        report.detected.reason = detected.reason;
        return render(report, a.format);
      }),
  );

  server.registerTool(
    "compare_scripts",
    {
      title: "Compare scripts",
      description: "Measure how much phrasing two or more scripts or transcripts share once names and numbers are masked. Catches one outline reused with the subject swapped.",
      inputSchema: { paths: z.array(z.string()).min(2).describe("Paths to .txt, .md, .srt or .vtt files"), configPath: z.string().optional() },
      annotations: { readOnlyHint: true },
    },
    (a) => reply(() => JSON.stringify(compare(a.paths, a.configPath), null, 2)),
  );

  server.registerTool(
    "explain_signal",
    {
      title: "Explain a signal",
      description: "How a signal or gate stage is computed, its thresholds, and its known false positives. Call with no id to list all.",
      inputSchema: { id: z.string().optional(), configPath: z.string().optional() },
      annotations: { readOnlyHint: true },
    },
    (a) =>
      reply(() => {
        return JSON.stringify(findExplanations(loadConfig(a.configPath).config, a.id), null, 2);
      }),
  );
  return server;
}

export async function startMcpServer(): Promise<void> {
  await createMcpServer().connect(new StdioServerTransport());
}
