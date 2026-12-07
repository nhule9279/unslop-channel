import type { Config } from "./config.ts";
import { CALIBRATION, DEFAULT_CONFIG } from "./config.ts";
import { checkComments } from "./checks/comments.ts";
import { checkFootage } from "./checks/footage.ts";
import { checkHumanSignals } from "./checks/human.ts";
import { creditHint, detectGenre } from "./genre.ts";
import { checkPersona } from "./checks/persona.ts";
import { checkProduction } from "./checks/production.ts";
import { checkScripts, MIN_SCRIPT_WORDS } from "./checks/scripts.ts";
import { checkThumbnails } from "./checks/thumbnails.ts";
import { checkTitles } from "./checks/titles.ts";
import { sampleVideos } from "./sample.ts";
import { verdictOf } from "./types.ts";
import type { ChannelReport, ChannelSnapshot, ChannelSummary, CheckResult, Fix, Level, SignalResult } from "./types.ts";
import { VERSION } from "./version.ts";

/** Signals with weak support in published policy. Alone, one of them is a note and never sets the result. */
export const WEAK_BASIS = new Set(["title-templating", "thumbnail-similarity", "visual-reuse", "viewer-complaints"]);

const SEVERITY: Record<Level, number> = { fail: 0, review: 1, info: 2, pass: 3, skipped: 4 };

export function rankFixes(signals: CheckResult[]): Fix[] {
  const candidates: Omit<Fix, "rank">[] = [];
  for (const s of signals) {
    if (!s.fix) continue;
    candidates.push({ signalId: s.id, title: s.title, kind: s.kind, level: s.level, fix: s.fix, evidence: s.evidence.slice(0, 3) });
  }
  const strengthOf = (id: string) => signals.find((s) => s.id === id)?.strength ?? 50;
  return candidates
    .sort((a, b) => SEVERITY[a.level] - SEVERITY[b.level] || strengthOf(a.signalId) - strengthOf(b.signalId) || a.signalId.localeCompare(b.signalId))
    .slice(0, 3)
    .map((f, i) => ({ rank: i + 1, ...f }));
}

/** Wording that promises a revelation. Used for a hint in the title finding, never for a result. */
export const STRONG_PROMISE =
  /\b(banned|made illegal|is now illegal|outlawed|censored|exposed|cover[- ]?up|they (don'?t|do not|didn'?t) want you to (know|see)|want(s)? this (banned|deleted|hidden)|before (it'?s|this is|they) delete[ds]?|the truth (they|about what they)|what they('re| are) hiding|doctors hate|won'?t believe|will shock you)\b/i;

/** The engine's view of a channel check: the public report plus each rule's internal strength, for calibration. */
export interface InternalChannelResult {
  report: ChannelReport;
  /** 0-100 per rule, higher means further from a flag. Never shown to users: it did not predict monetization on matched channels. */
  strengths: Record<string, number | null>;
}

/**
 * Check a channel snapshot. Pure and deterministic: the same snapshot and
 * config always give the same report.
 */
export function auditChannel(snapshot: ChannelSnapshot, config: Config = DEFAULT_CONFIG): ChannelReport {
  return auditChannelInternal(snapshot, config).report;
}

export function auditChannelInternal(snapshot: ChannelSnapshot, config: Config = DEFAULT_CONFIG): InternalChannelResult {
  // YouTube says its reviewers may focus on a channel's newest and most viewed videos, so sample both.
  const { newest, mostViewed } = sampleVideos(snapshot.videos, config);
  const recent = [...newest, ...mostViewed];
  const scoped: ChannelSnapshot = { ...snapshot, videos: recent };

  // Scripts are compared across every video that has a transcript, not only the sample: a reused outline shows between old and new uploads too.
  const withScript = snapshot.videos.filter((v) => v.transcript?.trim());
  const docs = withScript.map((v) => ({ ref: v.id, label: v.title, text: v.transcript! }));
  const scripts = checkScripts(docs, config);
  // Captions read from YouTube can be automatic: words misheard, names not always capitalised, so names are masked less reliably than in a script file.
  // Until the thresholds are checked against such text, a result built on it can ask for a fix but cannot say Stop.
  const fetched = withScript.filter((v) => v.transcriptSource && v.transcriptSource !== "file").length;
  if (fetched && scripts.level === "fail") {
    scripts.level = "review";
    scripts.strength = Math.max(scripts.strength ?? 0, 41);
    scripts.summary += " This was measured on captions read from YouTube, so it is shown as Fix first, not Stop: pass your own scripts with --transcripts for a firm result.";
  }
  const lookedFor = snapshot.videos.filter((v) => v.transcriptStatus);
  const notMeasured =
    scripts.level !== "skipped"
      ? undefined
      : lookedFor.length
        ? `Script repetition was not measured: ${scripts.metrics?.scripts ?? 0} usable transcript(s) were found and at least 2 are needed.${scripts.metrics?.tooShort ? ` ${scripts.metrics.tooShort} more were too short to compare (under ${MIN_SCRIPT_WORDS} words).` : ""} ${lookedFor.filter((v) => v.transcriptStatus === "no-captions").length} of the videos tried have no captions and ${lookedFor.filter((v) => v.transcriptStatus === "could-not-fetch").length} could not be read. This is not a "No flags" for scripts.`
        : undefined;
  if (notMeasured) scripts.summary = `${notMeasured} Pass transcripts with --transcripts to measure it.`;
  const titles = checkTitles(recent, config, scripts.level === "skipped" ? undefined : scripts.level, snapshot.channel.title);
  const thumbnails = checkThumbnails(recent, config, scripts.level === "skipped" ? undefined : scripts.level);
  const genre = detectGenre(recent, config.channel.genre);
  const footage = creditHint(checkFootage(recent, config), recent, genre.genre);
  const stillShare = footage.metrics.meanStillShare;
  const still: CheckResult = {
    id: "still-frames",
    title: "Still frames",
    policyArea: "Reused Content; Generic or Repetitive Content",
    kind: "measured",
    level: typeof stillShare === "number" ? "info" : "skipped",
    strength: null,
    summary:
      typeof stillShare === "number"
        ? `On average ${Math.round(stillShare * 100)}% of a video shows the same picture as the moment before. Reported only: it is not part of any result yet.`
        : "Needs preview frames of at least 5 videos.",
    evidence: [],
    metrics: typeof stillShare === "number" ? { meanStillShare: stillShare } : {},
  };
  const signals: CheckResult[] = [titles, thumbnails, footage, scripts, checkProduction(recent, config), checkPersona(recent, config), checkComments(recent, config), still, checkHumanSignals(scoped, config, genre)].map((s) => ({ ...s, verdict: verdictOf(s.level), ...(CALIBRATION[s.id] ? { calibration: CALIBRATION[s.id]!.label } : {}) }));

  // A hint in the title finding, never a result: code cannot tell whether a video keeps its promise.
  const promises = recent.filter((v) => STRONG_PROMISE.test(v.title));
  if (promises.length) {
    const t = signals.find((s) => s.id === "title-templating")!;
    t.summary += ` ${promises.length} of ${recent.length} recent titles make a strong promise, for example "${promises[0]!.title}": check that each video shows evidence for it.`;
    t.metrics = { ...t.metrics, strongPromiseTitles: promises.length };
  }

  // A weak-basis flag (titles, thumbnails) standing alone is a note, not a result: it does not set the verdict.
  // It counts when the scripts corroborate it, or when a second weak-basis signal flags the same videos' packaging.
  const scriptsCorroborate = scripts.level === "review" || scripts.level === "fail";
  const weakFlags = signals.filter((s) => WEAK_BASIS.has(s.id) && s.level === "review");
  if (!scriptsCorroborate && weakFlags.length === 1) {
    const lone = weakFlags[0]!;
    lone.level = "info";
    lone.verdict = verdictOf("info");
    lone.summary += " On its own this is a note: it does not change the result.";
  }
  // Missing sources on a factual channel can ask for a fix, but never set the result: YouTube's policies do not require sources.
  for (const s of signals)
    if (s.id === "human-signals" && s.level === "review") {
      s.level = "info";
      s.verdict = verdictOf("info");
      s.summary += " On its own this is a note: it does not change the result.";
    }
  const enough = snapshot.videos.length >= config.minVideos;
  const scored = enough ? signals.filter((s) => s.strength !== null && (s.level === "pass" || s.level === "review" || s.level === "fail")) : [];
  const worst = [...scored].sort((a, b) => a.strength! - b.strength! || a.id.localeCompare(b.id))[0];
  let level: Level = worst ? worst.level : "skipped";
  // When YouTube blocked or lost part of the reads, what was skipped could have been flagged: a clean result is never given on it.
  // A problem found in what was read still stands.
  const partialReasons = snapshot.incomplete?.length ? snapshot.incomplete : undefined;
  const partialClean = !!partialReasons && level === "pass";
  if (partialClean) level = "skipped";

  const limits = [
    "This report shows how closely the channel lines up with YouTube's published monetization policies. It is not a prediction, and only YouTube decides monetization.",
    "The result is set by the most serious flag, not an average: one policy area is enough to lose monetization. A weak signal standing alone (titles, thumbnails, shared footage, viewer complaints) is shown as a note and does not set the result.",
    "Each rule says how far calibration backs it. On 59 popularity-matched pairs of demonetized and monetized channels (2026-12-07), only mass-production told them apart clearly; look-alike thumbnails pointed the right way; the other rules did not separate yet.",
  ];
  if (partialReasons) limits.unshift(`Partial check: YouTube blocked or lost part of the reads (${partialReasons.join(" ")}) ${partialClean ? "No result is given on part of the data." : "The problems below were found in what was read; more may be in the rest."} Run again later.`);
  if (!enough) limits.unshift(`Not enough data: ${snapshot.videos.length} public video(s) were found and at least ${config.minVideos} are needed. No result is given.`);
  if (mostViewed.length) limits.push(`The sample is the ${newest.length} newest videos plus the ${mostViewed.length} most viewed older ones, because those are what YouTube says its reviewers may focus on.`);
  limits.push("YouTube publishes no numeric thresholds for any of this. Every threshold here is Unslop's own and can be changed in the config.");
  if (snapshot.source === "rss") limits.push("Only the newest videos from the public feed were read (about 15), without durations or the About page.");
  if (snapshot.source === "public-pages") limits.push(`No API key was used. ${snapshot.videos.length} videos were listed from the channel's public pages; exact dates, frames and comments were read for the sampled videos only, and the About page was not read.`);
  for (const note of snapshot.notes ?? []) limits.push(note);
  if (scripts.level === "skipped") limits.push(notMeasured ? `${notMeasured} Title templating can only be a flag.` : "No transcripts were supplied, so script repetition was not measured and title templating can only be a flag.");
  else if (fetched) limits.push(`Script repetition compared ${docs.length} transcripts, ${fetched} of them captions read from YouTube for videos spread over the channel's history. Captions can be automatic, with words misheard and names left uncapitalised, so swapped names are masked less well than in a script file, and a result built on them stops at Fix first.`);
  if (thumbnails.level === "skipped") limits.push("Thumbnails were not compared: fewer than 5 could be read. They are read when a channel is fetched, so a snapshot saved by an older version has none.");

  const notes = signals.filter((s) => (WEAK_BASIS.has(s.id) || s.id === "human-signals") && s.level === "info" && /On its own this is a note/.test(s.summary));
  const summary = !enough
    ? `Not enough data: ${snapshot.videos.length} video(s) found, at least ${config.minVideos} needed. This is not a "No flags" result.`
    : partialClean
    ? `This channel could not be checked fully because YouTube blocked or lost part of the reads. Nothing was flagged in what was read, but that is not a "No flags" result. Run again later.`
    : !worst
    ? "Not enough data for a result. See the limits below."
    : level === "pass"
      ? `None of the measured rules fired. That is not a guarantee of monetization: it only covers what was checked here.${notes.length ? ` One note to read: ${notes[0]!.title.toLowerCase()}.` : ""}`
      : `Most serious: ${worst.title.toLowerCase()}.`;

  const topFixes = rankFixes(signals);
  const publicSignals: SignalResult[] = signals.map(({ strength: _strength, ...s }) => s);
  const measured = enough ? signals.filter((s) => s.strength !== null && s.level !== "skipped") : [];
  const flagged = measured.filter((s) => s.level === "review" || s.level === "fail");
  const videoUrl = (ref: string) => (/^[\w-]{11}$/.test(ref) ? `https://youtu.be/${ref}` : undefined);
  const summaryObj: ChannelSummary = {
    verdict: verdictOf(level),
    ...(partialReasons ? { partial: partialReasons } : {}),
    rulesMeasured: measured.length,
    rulesFlagged: flagged.length,
    flagged: flagged.map((s) => ({ rule: s.id, title: s.title, result: verdictOf(s.level), ...(CALIBRATION[s.id] ? { calibration: CALIBRATION[s.id]!.label } : {}), evidence: s.evidence.slice(0, 3).map((e) => ({ ...e, ...(videoUrl(e.ref) ? { url: videoUrl(e.ref) } : {}) })) })),
    fixes: topFixes.map((f) => `${f.title}: ${f.fix}`),
    read: {
      videosListed: snapshot.videos.length,
      videosChecked: recent.length,
      transcripts: docs.length,
      comments: recent.reduce((n, v) => n + (v.comments?.length ?? 0), 0),
      apiKey: snapshot.source === "youtube-data-api",
    },
  };
  const report: ChannelReport = {
    tool: "unslop-channel",
    version: VERSION,
    type: "channel-check",
    verdict: verdictOf(level),
    channel: snapshot.channel,
    dataSource: snapshot.source,
    videosAnalyzed: recent.length,
    transcriptsAnalyzed: docs.length,
    overall: { verdict: verdictOf(level), level, worstSignal: worst?.id ?? null, summary },
    summary: summaryObj,
    signals: publicSignals,
    topFixes,
    ...(partialReasons ? { partial: true, partialReasons } : {}),
    genre,
    limits,
  };
  return { report, strengths: Object.fromEntries(signals.map((s) => [s.id, s.strength])) };
}
