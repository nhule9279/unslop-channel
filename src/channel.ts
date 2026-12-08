import type { Config } from "./config.ts";
import { CALIBRATION, DEFAULT_CONFIG } from "./config.ts";
import { checkComments } from "./checks/comments.ts";
import { checkFootage } from "./checks/footage.ts";
import { checkHumanSignals } from "./checks/human.ts";
import { creditHint, detectGenre } from "./genre.ts";
import { checkPersona } from "./checks/persona.ts";
import { checkProduction } from "./checks/production.ts";
import { checkStills } from "./checks/stills.ts";
import { checkScripts, MIN_SCRIPT_WORDS } from "./checks/scripts.ts";
import { checkThumbnails } from "./checks/thumbnails.ts";
import { checkTitles } from "./checks/titles.ts";
import { sampleVideos } from "./sample.ts";
import { countSeverity, resultOf, severityOf, verdictOf } from "./types.ts";
import type { CalibrationLabel, ChannelReport, ChannelSnapshot, ChannelSummary, CheckResult, Fix, Level, SignalResult } from "./types.ts";
import { VERSION } from "./version.ts";
import { tr, withLang } from "./i18n.ts";

/** Signals with weak support in published policy. Alone, one of them is a note and never sets the result. */
export const WEAK_BASIS = new Set(["title-templating", "thumbnail-similarity", "visual-reuse", "still-frames", "viewer-complaints"]);

/** Calibration labels that allow High risk: backed by the last calibration run, or a hard rule taken from the policy text. */
export const HIGH_RISK_LABELS: ReadonlySet<CalibrationLabel> = new Set<CalibrationLabel>(["backed", "policy-rule"]);

/**
 * Only calibrated rules checked by code can be High risk (PRD principle 1, #107). A rule whose calibration label does
 * not allow it stays flagged and still needs fixing, but at Low risk. A rule with no calibration entry is treated the
 * same way (today only human-signals, which never reaches High risk): a new rule cannot be High risk until it is labelled. Its internal strength is kept as measured, so the
 * calibration runs can still show whether the rule separates channels.
 */
export function capUncalibrated(s: CheckResult, t: ReturnType<typeof tr>["t"]): CheckResult {
  const label = CALIBRATION[s.id]?.label;
  if (s.level !== "fail" || (label && HIGH_RISK_LABELS.has(label))) return s;
  return { ...s, level: "review", summary: `${s.summary} ${t("channel.uncalibratedCap", { low: t("severity.low"), high: t("severity.high") })}` };
}

const SEVERITY: Record<Level, number> = { fail: 0, review: 1, info: 2, pass: 3, skipped: 4 };

export function rankFixes(signals: CheckResult[]): Fix[] {
  const candidates: Omit<Fix, "rank">[] = [];
  for (const s of signals) {
    if (!s.fix) continue;
    candidates.push({ signalId: s.id, title: s.title, kind: s.kind, level: s.level, ...(severityOf(s.level) ? { severity: severityOf(s.level) } : {}), fix: s.fix, evidence: s.evidence.slice(0, 3) });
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
  return withLang(auditChannelInternal(snapshot, config).report, config.lang, (lang) => auditChannel(snapshot, { ...config, lang }));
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
  const { t } = tr(config);
  const noFlags = t("verdict.noFlags");
  // Captions read from YouTube can be automatic: words misheard, names not always capitalised, so names are masked less reliably than in a script file.
  // Until the thresholds are checked against such text, a result built on it can ask for a fix but cannot be High risk.
  const fetched = withScript.filter((v) => v.transcriptSource && v.transcriptSource !== "file").length;
  if (fetched && scripts.level === "fail") {
    scripts.level = "review";
    scripts.strength = Math.max(scripts.strength ?? 0, 41);
    scripts.summary += " " + t("channel.captionsCap", { low: t("severity.low"), high: t("severity.high") });
  }
  const lookedFor = snapshot.videos.filter((v) => v.transcriptStatus);
  const notMeasured =
    scripts.level !== "skipped"
      ? undefined
      : lookedFor.length
        ? [
            t("channel.scriptsNotMeasured", { n: Number(scripts.metrics?.scripts ?? 0) }),
            ...(scripts.metrics?.tooShort ? [t("channel.scriptsTooShort", { n: Number(scripts.metrics.tooShort), min: MIN_SCRIPT_WORDS })] : []),
            t("channel.scriptsTried", { none: lookedFor.filter((v) => v.transcriptStatus === "no-captions").length, failed: lookedFor.filter((v) => v.transcriptStatus === "could-not-fetch").length, noFlags }),
          ].join(" ")
        : undefined;
  if (notMeasured) scripts.summary = `${notMeasured} ${t("channel.passTranscripts")}`;
  const titles = checkTitles(recent, config, scripts.level === "skipped" ? undefined : scripts.level, snapshot.channel.title);
  const thumbnails = checkThumbnails(recent, config, scripts.level === "skipped" ? undefined : scripts.level);
  const genre = detectGenre(recent, config.channel.genre, config.lang);
  const footage = creditHint(checkFootage(recent, config), recent, genre.genre, config.lang);
  const signals: CheckResult[] = [titles, thumbnails, footage, checkStills(recent, config, genre.genre), scripts, checkProduction(recent, config), checkPersona(recent, config), checkComments(recent, config), checkHumanSignals(scoped, config, genre)].map((s) => capUncalibrated(s, t)).map((s) => ({ ...s, verdict: verdictOf(s.level), ...(severityOf(s.level) ? { severity: severityOf(s.level) } : {}), ...(CALIBRATION[s.id] ? { calibration: CALIBRATION[s.id]!.label } : {}) }));

  // A hint in the title finding, never a result: code cannot tell whether a video keeps its promise.
  const promises = recent.filter((v) => STRONG_PROMISE.test(v.title));
  if (promises.length) {
    const s = signals.find((x) => x.id === "title-templating")!;
    s.summary += " " + t("channel.promises", { k: promises.length, n: recent.length, example: promises[0]!.title });
    s.metrics = { ...s.metrics, strongPromiseTitles: promises.length };
  }

  // A weak-basis flag (titles, thumbnails) standing alone is a note, not a result: it does not set the verdict.
  // It counts when the scripts corroborate it, or when a second weak-basis signal flags the same videos' packaging.
  const scriptsCorroborate = scripts.level === "review" || scripts.level === "fail";
  const weakFlags = signals.filter((s) => WEAK_BASIS.has(s.id) && s.level === "review");
  const asNote = new Set<string>();
  if (!scriptsCorroborate && weakFlags.length === 1) {
    const lone = weakFlags[0]!;
    lone.level = "info";
    lone.verdict = verdictOf("info");
    delete lone.severity;
    lone.summary += " " + t("channel.noteOnly");
    asNote.add(lone.id);
  }
  // Missing sources on a factual channel can ask for a fix, but never set the result: YouTube's policies do not require sources.
  for (const s of signals)
    if (s.id === "human-signals" && s.level === "review") {
      s.level = "info";
      s.verdict = verdictOf("info");
      delete s.severity;
      s.summary += " " + t("channel.noteOnly");
      asNote.add(s.id);
    }
  const enough = snapshot.videos.length >= config.minVideos;
  const scored = enough ? signals.filter((s) => s.strength !== null && (s.level === "pass" || s.level === "review" || s.level === "fail")) : [];
  // Level first: an uncalibrated rule held at Low risk keeps its strength, which can be below a High risk finding's.
  const worst = [...scored].sort((a, b) => SEVERITY[a.level] - SEVERITY[b.level] || a.strength! - b.strength! || a.id.localeCompare(b.id))[0];
  let level: Level = worst ? worst.level : "skipped";
  // When part of the reads did not complete (YouTube refused, or a local cause such as no YouTube tab), what was skipped could have been flagged: a clean result is never given on it.
  // A problem found in what was read still stands.
  const partialReasons = snapshot.incomplete?.length ? snapshot.incomplete : undefined;
  const partialClean = !!partialReasons && level === "pass";
  if (partialClean) level = "skipped";
  // Script repetition is the strongest signal. When fewer than two transcripts were read at all (not supplied, not
  // attempted, or none came back), a clean result on the other rules is not "No flags" (#123). Transcripts that were read
  // but are too short to compare (jingles, one-line shorts) keep "No flags". A problem found without transcripts still stands.
  const noScriptsClean = enough && !partialClean && level === "pass" && docs.length < 2;
  if (noScriptsClean) level = "skipped";
  const notEnough = !enough ? "few-videos" : partialClean ? "partial" : noScriptsClean ? "no-scripts" : undefined;

  const limits = [t("channel.limit.alignment"), t("channel.limit.mostSerious"), t("channel.limit.calibration")];
  if (partialReasons) limits.unshift(t(partialClean ? "channel.limit.partialClean" : "channel.limit.partial", { reasons: partialReasons.join(" ") }));
  if (!enough) limits.unshift(t("channel.limit.notEnough", { n: snapshot.videos.length, min: config.minVideos }));
  if (mostViewed.length) limits.push(t("channel.limit.sample", { newest: newest.length, viewed: mostViewed.length }));
  limits.push(t("channel.limit.thresholds"));
  if (snapshot.source === "rss") limits.push(t("channel.limit.rss"));
  if (snapshot.source === "public-pages") limits.push(t("channel.limit.publicPages", { n: snapshot.videos.length }));
  for (const note of snapshot.notes ?? []) limits.push(note);
  if (scripts.level === "skipped") limits.push(notMeasured ? `${notMeasured} ${t("channel.limit.titlesFlagOnly")}` : t("channel.limit.noTranscripts"));
  else if (fetched) limits.push(t("channel.limit.captions", { n: docs.length, k: fetched, low: t("severity.low") }));
  if (thumbnails.level === "skipped") limits.push(t("channel.limit.noThumbnails"));

  const notes = signals.filter((s) => asNote.has(s.id) && s.level === "info");
  const summary = !enough
    ? t("channel.summary.notEnough", { n: snapshot.videos.length, min: config.minVideos, noFlags })
    : partialClean
    ? t("channel.summary.partial", { noFlags })
    : noScriptsClean
    ? t("channel.summary.noScripts", { noFlags }) + (notes.length ? " " + t("channel.summary.oneNote", { title: notes[0]!.title.toLowerCase() }) : "")
    : !worst
    ? t("channel.summary.noResult")
    : level === "pass"
      ? t("channel.summary.pass") + (notes.length ? " " + t("channel.summary.oneNote", { title: notes[0]!.title.toLowerCase() }) : "")
      : t("channel.summary.worst", { title: worst.title.toLowerCase() });

  const topFixes = rankFixes(signals);
  const publicSignals: SignalResult[] = signals.map(({ strength: _strength, ...s }) => s);
  const measured = enough ? signals.filter((s) => s.strength !== null && s.level !== "skipped") : [];
  const flagged = measured.filter((s) => s.level === "review" || s.level === "fail");
  const videoUrl = (ref: string) => (/^[\w-]{11}$/.test(ref) ? `https://youtu.be/${ref}` : undefined);
  const counts = countSeverity(flagged);
  const summaryObj: ChannelSummary = {
    verdict: resultOf(level),
    counts,
    ...(partialReasons ? { partial: partialReasons } : {}),
    rulesMeasured: measured.length,
    rulesFlagged: flagged.length,
    flagged: flagged.map((s) => ({ rule: s.id, title: s.title, result: verdictOf(s.level), severity: severityOf(s.level)!, ...(CALIBRATION[s.id] ? { calibration: CALIBRATION[s.id]!.label } : {}), evidence: s.evidence.slice(0, 3).map((e) => ({ ...e, ...(videoUrl(e.ref) ? { url: videoUrl(e.ref) } : {}) })) })),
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
    verdict: resultOf(level),
    counts,
    channel: snapshot.channel,
    dataSource: snapshot.source,
    videosAnalyzed: recent.length,
    transcriptsAnalyzed: docs.length,
    overall: { verdict: resultOf(level), level, worstSignal: worst?.id ?? null, summary, ...(notEnough ? { notEnough } : {}) },
    summary: summaryObj,
    signals: publicSignals,
    topFixes,
    ...(partialReasons ? { partial: true, partialReasons } : {}),
    genre,
    limits,
  };
  return { report, strengths: Object.fromEntries(signals.map((s) => [s.id, s.strength])) };
}
