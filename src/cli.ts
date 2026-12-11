#!/usr/bin/env node
import { splitChannelFlag } from "./args.ts";
import "./platform-node.ts";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { autoHtml, openFile, reportPath } from "./cli-output.ts";
import { parseArgs } from "node:util";
import { channelCheck, compare, detectTarget, draftCheck, gate, readChannel, reportThumbnails } from "./actions.ts";
import { loadConfig } from "./config-file.ts";
import { parsePace } from "./config.ts";
import { explanationMarkdown, findExplanations } from "./explain.ts";
import { validateDeclarations } from "./gate/draft.ts";
import { historyLine, verdictWord } from "./report-draft-html.ts";
import { parseLang, reportLang, translator } from "./i18n.ts";
import { STAGES } from "./gate/index.ts";
import { draftHeadline, render } from "./report.ts";
import { renderChannelHtml, verdictLine } from "./report-html.ts";
import { TEMPLATES } from "./templates.ts";
import type { DraftReport, Stage } from "./types.ts";
import { VERSION } from "./version.ts";

const HELP = `unslop-channel ${VERSION}
Originality gate and channel check for faceless and AI-assisted YouTube channels.
Results are computed by code on your machine. No account, no telemetry.

Usage
  unslop-channel check <channel>            Check a public channel: @handle, channel ID,
                                            channel URL or a link to one of its videos
  unslop-channel check <folder|file>        Check a video draft: a folder or a script file
                                            (.md, .txt, .docx, .srt, .vtt). Nothing to fill in
  unslop-channel check <unlisted video link>
                                            Check an unlisted upload against its channel
  unslop-channel check --from <file.json>   Check a saved channel snapshot
  unslop-channel check pitch|script|cut <draft-folder>
                                            Gate one video draft at a production stage
  unslop-channel compare <file> <file>...   How alike are these scripts or transcripts?
  unslop-channel snapshot <channel>         Save a channel's public data as JSON
  unslop-channel explain [signal]           How a signal is computed, with thresholds
  unslop-channel init [folder]              Write starter files for a video draft
  unslop-channel setup                      How to get a free YouTube Data API key
  unslop-channel mcp                        Run as an MCP server (stdio)

Draft check (all optional; the check never asks anything)
  --draft | --channel     Force the kind of check when the target is ambiguous
  --channel <@handle>     The channel a local draft belongs to: the draft is compared with
                          its recent videos (or set channel.handle in unslop.config.yaml)
  --title <text>          The video's title (default: the script's first heading or line)
  --idea <sentence>       The video's question or point of view, to check the idea
  --vs <link>             A competing video, to check the idea against (repeatable)
  --voice human|ai|cloned
  --presenter none|self|ai-avatar|real-person
  --footage none|stock|third-party
  --ai-label on|off       Facts about the video. Each one stated hides its note and lets
                          the cut rules check it. The same keys can go under draft: in
                          unslop.config.yaml, or in draft.yaml next to the script
  --fresh                 Start a new history for this draft. A rerun of the same draft
                          otherwise shows what changed since its first check (kept on this
                          machine, without the script text; --no-cache keeps nothing)

Options
  --format md|json|html   Output format. In a terminal with neither --format nor --out, a
                          channel check writes an HTML report here and opens it; otherwise md
  --lang en|vi            Language of the report (default: lang in the config, else en).
                          Results are the same in every language. The HTML report holds
                          both, with an EN | VI switch; this sets which one shows first
  --out <file>            Write the report to a file instead of the terminal
  --no-open               Do not open the HTML report in the browser
  --deep                  Read the transcript of every closely checked video (about 30),
                          not a spread sample of about 12. Takes about a minute more
  --transcripts <folder>  Transcripts named <videoId>.txt|.md|.srt|.vtt (channel check)
  --previous <folder>     Earlier scripts of the channel (script stage)
  --judgments <file>      Reviewer verdicts to include (video gate only): [{ "id", "verdict", "note" }]
  --config <file>         Channel config (default: unslop.config.yaml if present)
  --max-videos <n>        How many videos to list (default: 50 with an API key, the whole
                          upload history without one)
  --no-history            Do not read the upload history page; newest ~15 videos only
  --no-frames             Do not read preview frames of the sampled videos
  --no-comments           Do not read viewer comments of the sampled videos
  --no-transcripts        Do not look for transcripts beyond the files you pass
  --no-browser            Never start Chrome to read a video's transcript panel
  --no-search             Draft check: do not search YouTube for competing videos
                          (only --vs links are compared)
  --show-browser          Start that Chrome with a visible window, to watch it or to
                          answer a check from YouTube by hand
  --no-cache              Do not read or write the cache on this machine
  --pace <seconds>        Least time between two requests to YouTube, 0.5 to 10 (default
                          0.5). Use 2 when checking many channels one after another
  --feed-only             Only the public feed and thumbnails: none of the reads above
  --genre factual|story|music
                          What kind of channel this is, when the detected genre is wrong.
                          Only factual channels are asked for sources

Environment
  YOUTUBE_API_KEY         Optional. With it the video list comes from the official API.

  --exit-code             Make the result the exit code: 1 for Needs fixing with low risk
                          only, 2 for Needs fixing with any high risk.
                          For CI steps that should fail on a flag

Results are No flags, Needs fixing or Not enough data; each finding that fired is
High risk or Low risk, and both need fixing. A run that finishes exits 0 whatever the
result; read the result from the report. With --exit-code: 0 No flags or Not enough data,
1 Needs fixing (low risk only), 2 Needs fixing (any high risk).
Exit code 3 always means the run itself failed.
`;

const SETUP = `A YouTube Data API key is free and optional.

Without a key   unslop-channel lists the channel's videos from its public pages
                (feed and uploads playlist).
With a key      the list, the video lengths and the About page come from the official API.
Either way, preview frames, comments and transcripts come from public video pages.

1. Open https://console.cloud.google.com/ and create a project.
2. In "APIs & Services" > "Library", enable "YouTube Data API v3".
3. In "APIs & Services" > "Credentials", choose "Create credentials" > "API key".
4. Restrict the key to the YouTube Data API v3.
5. Put it in your shell, not in a file inside your repo:

     export YOUTUBE_API_KEY=your-key

A channel check costs about 3 quota units per 50 videos, out of 10,000 free units a day.
The key stays on your machine and is only sent to googleapis.com.
`;


/** A draft report: HTML opened from a terminal, as for a channel; otherwise the asked format. */
function emitDraft(report: DraftReport, format: "md" | "json" | "html", values: { format?: string; out?: string; "no-open"?: boolean }) {
  const { t } = translator(reportLang(report));
  if (autoHtml(values, process.stdout.isTTY)) {
    const file = reportPath(report.inputs.title?.value ?? report.draft);
    writeFileSync(file, render(report, "html"));
    process.stdout.write(`${verdictWord(report.verdict, t)}. ${t("cli.report", { file })}\n`);
    if (!values["no-open"]) openFile(file);
    return;
  }
  emit(render(report, format), values.out);
  if (format === "html" && values.out && process.stdout.isTTY && !values["no-open"]) openFile(values.out);
}

function emit(text: string, out?: string) {
  if (out) {
    writeFileSync(out, text);
    process.stderr.write(`Wrote ${out}\n`);
  } else process.stdout.write(text);
}

/** "--channel" alone forces a channel check; "--channel @handle" names a draft's channel. */
async function main(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: splitChannelFlag(argv),
    allowPositionals: true,
    options: {
      format: { type: "string" },
      "no-open": { type: "boolean" },
      deep: { type: "boolean" },
      out: { type: "string" },
      from: { type: "string" },
      transcripts: { type: "string" },
      previous: { type: "string" },
      judgments: { type: "string" },
      config: { type: "string" },
      "max-videos": { type: "string" },
      "exit-code": { type: "boolean" },
      "no-history": { type: "boolean" },
      "no-frames": { type: "boolean" },
      "no-comments": { type: "boolean" },
      "feed-only": { type: "boolean" },
      "no-transcripts": { type: "boolean" },
      "no-browser": { type: "boolean" },
      "no-search": { type: "boolean" },
      "show-browser": { type: "boolean" },
      "no-cache": { type: "boolean" },
      pace: { type: "string" },
      fresh: { type: "boolean" },
      genre: { type: "string" },
      draft: { type: "boolean" },
      channel: { type: "string" },
      "channel-check": { type: "boolean" },
      title: { type: "string" },
      idea: { type: "string" },
      vs: { type: "string", multiple: true },
      voice: { type: "string" },
      presenter: { type: "string" },
      footage: { type: "string" },
      "ai-label": { type: "string" },
      lang: { type: "string" },
      help: { type: "boolean", short: "h" },
      version: { type: "boolean", short: "v" },
    },
  });
  const [cmd, ...rest] = positionals;
  // A finished run is a success. The result only becomes the exit code when asked for.
  const reads = {
    noHistory: values["no-history"] || values["feed-only"],
    noFrames: values["no-frames"] || values["feed-only"],
    noComments: values["no-comments"] || values["feed-only"],
    noTranscripts: values["no-transcripts"] || values["feed-only"],
    noBrowser: values["no-browser"],
    showBrowser: values["show-browser"],
    noCache: values["no-cache"],
    ...(values.pace !== undefined ? { paceSeconds: parsePace(values.pace) } : {}),
    // Progress goes to stderr so that a report piped from stdout stays clean.
    onProgress: process.stderr.isTTY ? (m: string) => process.stderr.write(`\r\x1b[K${m}`) : undefined,
  };
  const resultCode = (code: 0 | 1 | 2): number => (values["exit-code"] ? code : 0);
  if (values.version) return emit(`${VERSION}\n`), 0;
  if (values.help || !cmd || cmd === "help") return emit(HELP), 0;
  const format = (values.format ?? "md") as "md" | "json" | "html";
  // Checked before anything is read, so a wrong code fails fast with the list of supported ones.
  if (values.lang !== undefined) parseLang(values.lang);
  const lang = values.lang;
  if (!["md", "json", "html"].includes(format)) throw new Error("--format must be md, json or html.");

  if (cmd === "check" || cmd === "gate") {
    const isStage = STAGES.includes(rest[0] as Stage);
    if (cmd === "gate" || isStage) {
      if (!isStage) throw new Error("Usage: unslop-channel check pitch|script|cut <draft-folder>");
      const report = gate({ stage: rest[0] as Stage, dir: rest[1] ?? ".", configPath: values.config, judgmentsPath: values.judgments, previousDir: values.previous, lang });
      emit(render(report, format), values.out);
      return resultCode(report.result === "pass" ? 0 : report.result === "warn" ? 1 : 2);
    }
    if (values.draft && values["channel-check"]) throw new Error("Use --draft or --channel, not both.");
    const channelTarget = rest[0] ?? values.channel;
    if (!values.from && rest[0]) {
      const said = translator(lang !== undefined ? parseLang(lang) : loadConfig(values.config).config.lang ?? "en");
      const detected = await detectTarget(rest[0], values.draft ? "draft" : values["channel-check"] ? "channel" : undefined, undefined, said.lang);
      if (detected.check === "draft") {
        const report = await draftCheck({
          target: rest[0],
          page: detected.page,
          channelRef: values.channel,
          noSearch: values["no-search"],
          configPath: values.config,
          judgmentsPath: values.judgments,
          previousDir: values.previous,
          title: values.title,
          idea: values.idea,
          vs: values.vs,
          declared: validateDeclarations({ voice: values.voice, presenter: values.presenter, footage: values.footage, aiLabel: values["ai-label"] }, "flags"),
          channel: { maxVideos: values["max-videos"] ? Number(values["max-videos"]) : undefined, deep: values.deep, ...reads },
          history: values.fresh ? "fresh" : "on",
          reason: detected.because,
          lang,
        });
        if (reads.onProgress) process.stderr.write("\r\x1b[K");
        process.stderr.write(`${draftHeadline(report)}\n`);
        if (report.history) process.stderr.write(`${historyLine(report.history, reportLang(report))}\n`);
        emitDraft(report, format, values);
        return resultCode(report.result === "block" ? 2 : report.result === "warn" ? 1 : 0);
      }
      process.stderr.write(`${said.t("cli.channelCheck", { reason: detected.reason })}\n`);
    } else if (values.draft) throw new Error("Give a folder, a script file or a link to an unlisted video to check as a draft.");
    if (values.judgments) throw new Error("--judgments works with the video gate only. Judgment answers are no longer part of the channel check: it reports what code measures.");
    const report = await channelCheck({
      channel: channelTarget,
      snapshotPath: values.from,
      transcriptsDir: values.transcripts,
      configPath: values.config,
      maxVideos: values["max-videos"] ? Number(values["max-videos"]) : undefined,
      genre: values.genre,
      deep: values.deep,
      lang,
      ...reads,
    });
    const { t } = translator(reportLang(report));
    if (reads.onProgress) process.stderr.write("\r\x1b[K");
    const thumbnails = values.from || !(format === "html" || autoHtml(values, process.stdout.isTTY)) ? {} : await reportThumbnails(report);
    if (autoHtml(values, process.stdout.isTTY)) {
      const file = reportPath(report.channel.title);
      writeFileSync(file, renderChannelHtml(report, { thumbnails }));
      process.stdout.write(`${verdictLine(report, t)}. ${t("cli.report", { file })}\n`);
      if (!values["no-open"]) openFile(file);
    } else {
      emit(format === "html" ? renderChannelHtml(report, { thumbnails }) : render(report, format), values.out);
      if (process.stderr.isTTY) process.stderr.write(`${verdictLine(report, t)}.${values.out ? ` ${t("cli.report", { file: values.out })}` : ""}\n`);
      if (format === "html" && values.out && process.stdout.isTTY && !values["no-open"]) openFile(values.out);
    }
    return resultCode(report.overall.level === "fail" ? 2 : report.overall.level === "review" ? 1 : 0);
  }

  if (cmd === "compare") {
    const result = compare(rest, values.config);
    if (format === "json") emit(JSON.stringify(result, null, 2) + "\n", values.out);
    else {
      const lines = result.pairs.map((p) => `${String(Math.round(p.similarity * 100)).padStart(3)}%  ${p.a}  <->  ${p.b}`);
      emit(`Shared phrasing after masking names and numbers (review at ${result.thresholds.review * 100}%, fail at ${result.thresholds.fail * 100}%):\n${lines.join("\n")}\n`, values.out);
    }
    const max = result.pairs[0]?.similarity ?? 0;
    return resultCode(max >= result.thresholds.fail ? 2 : max >= result.thresholds.review ? 1 : 0);
  }

  if (cmd === "snapshot") {
    if (!rest[0]) throw new Error("Usage: unslop-channel snapshot <channel> [--out file.json]");
    const { config } = loadConfig(values.config);
    const snap = await readChannel({ channel: rest[0], transcriptsDir: values.transcripts, maxVideos: values["max-videos"] ? Number(values["max-videos"]) : undefined, ...reads }, config);
    if (reads.onProgress) process.stderr.write("\r\x1b[K");
    emit(JSON.stringify(snap, null, 2) + "\n", values.out);
    return 0;
  }

  if (cmd === "explain") {
    const loaded = loadConfig(values.config).config;
    const config = lang === undefined ? loaded : { ...loaded, lang: parseLang(lang) };
    const picked = findExplanations(config, rest[0]);
    if (format === "json") emit(JSON.stringify(picked, null, 2) + "\n", values.out);
    else
      emit(
        picked.map((e) => explanationMarkdown(e, config.lang)).join("\n"),
        values.out,
      );
    return 0;
  }

  if (cmd === "init") {
    const dir = rest[0] ?? ".";
    mkdirSync(dir, { recursive: true });
    for (const [name, body] of Object.entries(TEMPLATES)) {
      const p = join(dir, name);
      if (existsSync(p)) process.stderr.write(`Kept existing ${p}\n`);
      else {
        writeFileSync(p, body);
        process.stderr.write(`Created ${p}\n`);
      }
    }
    return 0;
  }

  if (cmd === "setup") return emit(SETUP), 0;

  if (cmd === "mcp") {
    const { startMcpServer } = await import("./mcp.ts");
    await startMcpServer();
    return -1;
  }

  throw new Error(`Unknown command "${cmd}". Run "unslop-channel help".`);
}

main(process.argv.slice(2)).then(
  (code) => {
    if (code >= 0) process.exitCode = code;
  },
  (err: unknown) => {
    process.stderr.write(`unslop-channel: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exitCode = 3;
  },
);
