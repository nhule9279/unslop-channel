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
import { formatOf, samplePlan, splitFormats, type Sample, type VideoFormat } from "./sample.ts";
import { countSeverity, resultOf, severityOf, verdictOf } from "./types.ts";
import type { CalibrationLabel, ChannelReport, ChannelSnapshot, ChannelSummary, CheckResult, Fix, Level, SignalResult, Video } from "./types.ts";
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
  const candidates: { fix: Omit<Fix, "rank">; strength: number }[] = [];
  for (const s of signals) {
    if (!s.fix) continue;
    candidates.push({ fix: { signalId: s.id, title: s.title, kind: s.kind, level: s.level, ...(severityOf(s.level) ? { severity: severityOf(s.level) } : {}), fix: s.fix, evidence: s.evidence.slice(0, 3) }, strength: s.strength ?? 50 });
  }
  return candidates
    .sort((a, b) => SEVERITY[a.fix.level] - SEVERITY[b.fix.level] || a.strength - b.strength || a.fix.signalId.localeCompare(b.fix.signalId) || a.fix.title.localeCompare(b.fix.title))
    .slice(0, 3)
    .map((c, i) => ({ rank: i + 1, ...c.fix }));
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

/** Rules about the channel as a whole, not about one format: they run on the whole-channel sample even when Shorts are checked apart (#46). */
export const CHANNEL_WIDE = new Set(["mass-production", "human-signals"]);

/** One part of a channel check: the whole channel, or one format of it. */
interface PartResult {
  format?: VideoFormat;
  newest: Video[];
  mostViewed: Video[];
  recent: Video[];
  docs: { ref: string; label: string; text: string }[];
  fetched: number;
  scripts: CheckResult;
  notMeasured?: string;
  thumbnails: CheckResult;
  genre: ReturnType<typeof detectGenre>;
  signals: CheckResult[];
  /** Signals turned into notes: a lone weak-basis flag, or missing sources. */
  asNote: Set<CheckResult>;
}

function checkPart(snapshot: ChannelSnapshot, videos: Video[], sample: Sample, config: Config, format?: VideoFormat): PartResult {
  const { newest, mostViewed } = sample;
  const recent = [...newest, ...mostViewed];
  const scoped: ChannelSnapshot = { ...snapshot, videos: recent };

  // Scripts are compared across every video that has a transcript, not only the sample: a reused outline shows between old and new uploads too.
  const withScript = videos.filter((v) => v.transcript?.trim());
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
  const lookedFor = videos.filter((v) => v.transcriptStatus);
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
  const asNote = new Set<CheckResult>();
  if (!scriptsCorroborate && weakFlags.length === 1) {
    const lone = weakFlags[0]!;
    lone.level = "info";
    lone.verdict = verdictOf("info");
    delete lone.severity;
    lone.summary += " " + t("channel.noteOnly");
    asNote.add(lone);
  }
  // Missing sources on a factual channel can ask for a fix, but never set the result: YouTube's policies do not require sources.
  for (const s of signals)
    if (s.id === "human-signals" && s.level === "review") {
      s.level = "info";
      s.verdict = verdictOf("info");
      delete s.severity;
      s.summary += " " + t("channel.noteOnly");
      asNote.add(s);
    }
  // In a split check each finding says which format it is about.
  if (format) for (const s of signals) Object.assign(s, { format, title: `${t(`format.${format}`)} · ${s.title}` });
  return { ...(format ? { format } : {}), newest, mostViewed, recent, docs, fetched, scripts, ...(notMeasured ? { notMeasured } : {}), thumbnails, genre, signals, asNote };
}

export function auditChannelInternal(snapshot: ChannelSnapshot, config: Config = DEFAULT_CONFIG): InternalChannelResult {
  // YouTube says its reviewers may focus on a channel's newest and most viewed videos, so sample both.
  // When the channel has enough Shorts and long videos, each format is also sampled and checked on its own (#46).
  const plan = samplePlan(snapshot.videos, config);
  const whole = checkPart(snapshot, snapshot.videos, plan.whole, config);
  const split = plan.parts ? splitFormats(snapshot.videos, config.shorts) : null;
  const parts = plan.parts && split ? [checkPart(snapshot, split.long, plan.parts.long, config, "long"), checkPart(snapshot, split.shorts, plan.parts.shorts, config, "shorts")] : [whole];
  const signals = plan.parts ? [...whole.signals.filter((s) => CHANNEL_WIDE.has(s.id)), ...parts.flatMap((p) => p.signals.filter((s) => !CHANNEL_WIDE.has(s.id)))] : whole.signals;
  const asNote = new Set([...whole.asNote, ...parts.flatMap((p) => [...p.asNote])]);
  const recent = [...new Set([...whole.recent, ...(plan.parts ? parts.flatMap((p) => p.recent) : [])])];
  const { newest, mostViewed, docs, genre } = whole;
  const { t } = tr(config);
  const noFlags = t("verdict.noFlags");

  const enough = snapshot.videos.length >= config.minVideos;
  const scored = enough ? signals.filter((s) => s.strength !== null && (s.level === "pass" || s.level === "review" || s.level === "fail")) : [];
  // Level first: an uncalibrated rule held at Low risk keeps its strength, which can be below a High risk finding's.
  const worst = [...scored].sort((a, b) => SEVERITY[a.level] - SEVERITY[b.level] || a.strength! - b.strength! || a.id.localeCompare(b.id) || (a.format ?? "").localeCompare(b.format ?? ""))[0];
  let level: Level = worst ? worst.level : "skipped";
  // When part of the reads did not complete (YouTube refused, or a local cause such as no YouTube tab), what was skipped could have been flagged: a clean result is never given on it.
  // A problem found in what was read still stands.
  const partialReasons = snapshot.incomplete?.length ? snapshot.incomplete : undefined;
  const partialClean = !!partialReasons && level === "pass";
  if (partialClean) level = "skipped";
  // Script repetition is the strongest signal. When fewer than two transcripts were read at all (not supplied, not
  // attempted, or none came back), a clean result on the other rules is not "No flags" (#123). Transcripts that were read
  // but are too short to compare (jingles, one-line shorts) keep "No flags". A problem found without transcripts still stands.
  // In a split check this holds only when neither format had two transcripts (#46).
  const noScriptsClean = enough && !partialClean && level === "pass" && parts.every((p) => p.docs.length < 2);
  if (noScriptsClean) level = "skipped";
  const notEnough = !enough ? "few-videos" : partialClean ? "partial" : noScriptsClean ? "no-scripts" : undefined;

  const limits = [t("channel.limit.alignment"), t("channel.limit.mostSerious"), t("channel.limit.calibration")];
  if (partialReasons) limits.unshift(t(partialClean ? "channel.limit.partialClean" : "channel.limit.partial", { reasons: partialReasons.join(" ") }));
  if (!enough) limits.unshift(t("channel.limit.notEnough", { n: snapshot.videos.length, min: config.minVideos }));
  if (split) limits.push(t("channel.limit.split", { shorts: split.shorts.length, long: split.long.length, max: config.shorts.maxSeconds, newest: config.shorts.recentVideos, viewed: config.shorts.mostViewedVideos }));
  else if (mostViewed.length) limits.push(t("channel.limit.sample", { newest: newest.length, viewed: mostViewed.length }));
  const shortsCount = snapshot.videos.filter((v) => formatOf(v, config.shorts) === "shorts").length;
  if (!split && shortsCount * 2 >= snapshot.videos.length && snapshot.videos.length) limits.push(t("channel.limit.mostlyShorts", { max: config.shorts.maxSeconds }));
  limits.push(t("channel.limit.thresholds"));
  if (snapshot.source === "rss") limits.push(t("channel.limit.rss"));
  if (snapshot.source === "public-pages") limits.push(t("channel.limit.publicPages", { n: snapshot.videos.length }));
  for (const note of snapshot.notes ?? []) limits.push(note);
  for (const p of parts) {
    const label = (text: string) => (p.format ? `${t(`format.${p.format}`)}: ${text}` : text);
    if (p.scripts.level === "skipped") limits.push(label(p.notMeasured ? `${p.notMeasured} ${t("channel.limit.titlesFlagOnly")}` : t("channel.limit.noTranscripts")));
    else if (p.fetched) limits.push(label(t("channel.limit.captions", { n: p.docs.length, k: p.fetched, low: t("severity.low") })));
    if (p.thumbnails.level === "skipped") limits.push(label(t("channel.limit.noThumbnails")));
  }

  const notes = signals.filter((s) => asNote.has(s) && s.level === "info");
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
    ...(split ? { formats: { shorts: { uploads: split.shorts.length, sampled: parts[1]!.recent.length }, long: { uploads: split.long.length, sampled: parts[0]!.recent.length } } } : {}),
    limits,
  };
  return { report, strengths: Object.fromEntries(signals.map((s) => [s.format === "shorts" ? `${s.id}:shorts` : s.id, s.strength])) };
}
