import "./platform-node.ts";
import { RESOURCE_MIME_TYPE, registerAppResource, registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { channelCheck, compare, detectTarget, draftCheck, gate, reportThumbnails } from "./actions.ts";
import { localDate, openFile, reportPath } from "./cli-output.ts";
import { REPORT_VIEW_URI, reportViewHtml, viewWords } from "./mcp-app.ts";
import { renderChannelFragment, renderChannelHtml, reportData } from "./report-html.ts";
import { loadConfig } from "./config-file.ts";
import { findExplanations } from "./explain.ts";
import { render } from "./report.ts";
import { draftHeadlineText, fixListMarkdown, renderDraftFragment, renderDraftHtml } from "./report-draft-html.ts";

const DRAFT_LEVEL = { pass: "pass", warn: "review", block: "fail", skipped: "skipped" } as const;
import { VERSION } from "./version.ts";
import { inLang, LANGS, parseLang, reportLang, translator, type Lang } from "./i18n.ts";

/** One value per language, for the inline view: each language copy uses its own (#98). */
const perLang = <T>(f: (lang: Lang) => T): Record<Lang, T> => Object.fromEntries(LANGS.map((l) => [l, f(l)])) as Record<Lang, T>;
const words = perLang(viewWords);

type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean };

async function reply(fn: () => Promise<string> | string): Promise<ToolResult> {
  try {
    return { content: [{ type: "text", text: await fn() }] };
  } catch (err) {
    return { content: [{ type: "text", text: err instanceof Error ? err.message : String(err) }], isError: true };
  }
}

const format = z.enum(["json", "md"]).default("json").describe("json for the full report, md for a one-page summary");
const lang = z.enum(LANGS as [Lang, ...Lang[]]).optional().describe("Language of the report's words: en (default) or vi. Results are the same in every language; the HTML report and the inline view hold both, with a switch");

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
        "Check a YouTube channel against the published monetization policies on inauthentic and reused content. Results are computed by code and reproducible. Returns a compact summary to read first (the result: No flags, Needs fixing or Not enough data; counts of high-risk and low-risk findings; rules flagged with evidence videos, fixes as checklist lines, what was read), then each rule's result, how far calibration backs it, and the top three fixes. There is no score: present the verdict, the flagged rules and the fixes, never a number out of 100 or a prediction of monetization. Low risk still needs fixing: never present it as safe or optional. Works without an API key: the upload history, preview frames, viewer comments and transcripts for a sample of videos are read from public YouTube pages (transcripts through a hidden Chrome with a temporary profile when YouTube serves them to browsers only). Set feedOnly to read only the public feed. Also writes the full HTML report (with a share card the user fills) to a local file and returns its path; hosts with MCP Apps show the result inline.",
      inputSchema: {
        channel: z.string().optional().describe("@handle, channel ID (UC...), channel URL, or a link to one of the channel's videos"),
        snapshotPath: z.string().optional().describe("Path to a saved channel snapshot JSON, instead of fetching"),
        transcriptsDir: z.string().optional().describe("Folder of transcripts named <videoId>.txt|.md|.srt|.vtt"),
        configPath: z.string().optional(),
        lang,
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
            structuredContent: { summary: report.summary, reportPath: file, card: reportData(report, date, translator(reportLang(report)).t), cards: perLang((l) => reportData(inLang(report, l), date, translator(l).t)), words, html: renderChannelFragment(report, { thumbnails }) },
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
      description: "Open an HTML report written by audit_channel or check_video_draft in the user's browser. Only for the inline report view.",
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

  registerAppTool(
    server,
    "check_video_draft",
    {
      title: "Check a video draft",
      description:
        "Check a video draft before it is published. Give path: a draft folder, a script file (.md, .txt, .docx, .srt, .vtt) or a link to an unlisted YouTube video, which is compared with its channel's published videos. Nothing is required beyond the path: the title and sources are taken from the script, and what cannot be determined comes back as notes that never change the result. Pass vs only for competing videos you actually opened, and the declarations (voice, presenter, footage, aiLabel) only when the user already said them; never ask the user for them. Pass channel (the creator's @handle) when known, so a local draft's outline is compared with the channel's recent videos. Returns No flags, Needs fixing or Not enough data, with each finding marked High risk or Low risk (both need fixing), the result per stage, up to three fixes (each with its time in the script and the earlier video it matches), what is the creator's own (measured), notes, an ads section that never changes the result, the script in timed segments with marks, and the 10 questions for a reviewer. On a rerun of the same draft it also returns history: before and after, fixed, open and new fixes. Present the fixes with their times and suggest a rewrite for each in your own words; the tool writes none. Then answer the 10 questions yourself from the script and call again with answers: they are shown as the agent's judgment and never change the result. Never call the result a pass, safe or a guarantee. Low risk still needs fixing: never present it as safe or optional. Also writes the full HTML report to a local file and returns its path; hosts with MCP Apps show it inline. With stage, runs that one stage of the old gate on a folder of pitch.yaml / script.md + sources.csv / manifest.yaml instead.",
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
        noSearch: z.boolean().optional().describe("Do not search YouTube for competing videos; only vs links are compared"),
        judgmentsPath: z.string().optional(),
        answers: z
          .array(z.object({ id: z.string(), verdict: z.enum(["pass", "review", "fail"]), note: z.string() }))
          .optional()
          .describe("Your answers to the 10 reviewer questions, by id from judgments: pass (yes), review (unsure) or fail (no), with a one-line reason. Shown labelled as the agent's judgment; never change the result"),
        fresh: z.boolean().optional().describe("Start a new history for this draft instead of comparing with earlier checks"),
        configPath: z.string().optional(),
        lang,
        format,
      },
      annotations: { readOnlyHint: true },
      _meta: { ui: { resourceUri: REPORT_VIEW_URI } },
    },
    async (a) => {
      try {
        if (a.stage) return { content: [{ type: "text" as const, text: render(gate({ stage: a.stage, dir: a.dir ?? a.path ?? ".", configPath: a.configPath, judgmentsPath: a.judgmentsPath, previousDir: a.previousDir, lang: a.lang }), a.format) }] };
        const target = a.path ?? a.dir;
        if (!target) throw new Error("Give path: a draft folder, a script file or a link to an unlisted video.");
        const detected = await detectTarget(target, "draft", undefined, a.lang ? parseLang(a.lang) : "en");
        const answers = (a.answers ?? []).map((x) => ({ ...x, assessor: "agent" }));
        // Answers come on a second call for the same draft: that call is not a new check in its history.
        const report = await draftCheck({ target, page: detected.page, configPath: a.configPath, judgmentsPath: a.judgmentsPath, previousDir: a.previousDir, channelRef: a.channel, noSearch: a.noSearch, title: a.title, idea: a.idea, vs: a.vs, declared: { voice: a.voice, presenter: a.presenter, footage: a.footage, aiLabel: a.aiLabel }, answers, history: a.fresh ? "fresh" : answers.length ? "peek" : "on", reason: detected.because, lang: a.lang });
        const text = { type: "text" as const, text: render(report, a.format) };
        try {
          const file = reportPath(report.inputs.title?.value ?? report.draft, tmpdir(), localDate());
          writeFileSync(file, renderDraftHtml(report));
          written.add(file);
          return {
            content: [text, { type: "text" as const, text: `Full HTML report, with the annotated script: ${file}` }],
            structuredContent: { summary: { verdict: report.verdict, headline: draftHeadlineText(report) }, reportPath: file, card: { level: DRAFT_LEVEL[report.result], fixes: fixListMarkdown(report).split("\n").filter(Boolean) }, cards: perLang((l) => ({ level: DRAFT_LEVEL[report.result], fixes: fixListMarkdown(inLang(report, l), l).split("\n").filter(Boolean) })), words, html: renderDraftFragment(report) },
          };
        } catch {
          return { content: [text] };
        }
      } catch (err) {
        return { content: [{ type: "text" as const, text: err instanceof Error ? err.message : String(err) }], isError: true };
      }
    },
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
      inputSchema: { id: z.string().optional(), configPath: z.string().optional(), lang },
      annotations: { readOnlyHint: true },
    },
    (a) =>
      reply(() => {
        const loaded = loadConfig(a.configPath).config;
        return JSON.stringify(findExplanations(a.lang ? { ...loaded, lang: parseLang(a.lang) } : loaded, a.id), null, 2);
      }),
  );
  return server;
}

export async function startMcpServer(): Promise<void> {
  await createMcpServer().connect(new StdioServerTransport());
}
