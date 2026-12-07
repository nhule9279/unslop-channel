import type { Config } from "../config.ts";
import type { Evidence, CheckResult, Video } from "../types.ts";
import { levelFromStrength, round, strengthFromRatio } from "../text.ts";

export const VIEWER_COMPLAINTS_ID = "viewer-complaints";

/**
 * What viewers complain about, grouped by the policy area the complaint points at.
 * These are viewers' words, not proof: a comment that says "AI voice" does not make
 * the voice AI, and an AI voice is not against any policy by itself.
 */
export const COMPLAINTS: Record<string, RegExp> = {
  "made by AI": /\b(ai[- ]?(voice|voiceover|generated|slop|narrat\w+|script|videos?|content|garbage|made|art|images?|channel)|(made|written|generated|narrated|voiced|created) (by|with|using) (an? )?ai|chat ?gpt|text[- ]to[- ]speech|tts voice|robot(ic)? voice)\b/i,
  "reuploaded or copied": /\b(re-?upload(ed|s|ing)?|stolen (video|content|footage|from)|stole (this|the|it)|rip(ped)?[- ]?off|copied (from|this|the)|plagiari[sz]\w+|same (footage|clips?) (again|as)|credit the (original|creator|owner))\b/i,
  "the same every time": /\b(every (video|episode|upload) is the same|same (script|video|story|thing) (every|again|over)|copy[- ]?pasted?|so repetitive|repeat(s|ing)? the same)\b/i,
  "misleading title": /\b(click ?bait(ed|y)?|mislead\w+|title is a lie|nothing to do with the (title|thumbnail)|not what the (title|thumbnail) (says|said|promised))\b/i,
};

export function complaintsIn(comment: string): string[] {
  return Object.entries(COMPLAINTS).filter(([, re]) => re.test(comment)).map(([name]) => name);
}

/**
 * Complaints in public viewer comments. The weakest signal here: comments are noisy,
 * can be wrong and can be brigaded, so this is a flag at most and, standing alone, only a note.
 * A video counts when at least minPerVideo of its comments complain.
 */
export function checkComments(videos: Video[], config: Config): CheckResult {
  const cfg = config.thresholds.viewerComplaints;
  const base = {
    id: VIEWER_COMPLAINTS_ID,
    title: "Viewer complaints",
    policyArea: "Several (what viewers say, not a policy test)",
    kind: "measured" as const,
  };
  const read = videos.filter((v) => (v.comments?.length ?? 0) >= 5);
  if (read.length < 5) {
    const off = videos.filter((v) => v.commentsOff).length;
    const pagesRead = videos.filter((v) => v.commentsOff || v.comments !== undefined).length;
    const why = off ? ` Comments are turned off on ${off} of ${pagesRead} videos read.` : "";
    return { ...base, level: "skipped", strength: null, summary: `Needs at least 5 videos with 5 or more public comments; read ${read.length}.${why}`, evidence: [], metrics: { videosWithComments: read.length, ...(off ? { videosCommentsOff: off } : {}) } };
  }
  const byKind: Record<string, number> = {};
  const evidence: Evidence[] = [];
  let total = 0;
  let complaints = 0;
  let flagged = 0;
  for (const v of read) {
    let here = 0;
    const quotes: Evidence[] = [];
    for (const c of v.comments!) {
      total++;
      const kinds = complaintsIn(c);
      if (!kinds.length) continue;
      here++;
      for (const k of kinds) byKind[k] = (byKind[k] ?? 0) + 1;
      if (quotes.length < 2) quotes.push({ ref: v.id, label: v.title, detail: `a viewer wrote: "${c.replace(/\s+/g, " ").slice(0, 140)}"` });
    }
    complaints += here;
    if (here >= cfg.minPerVideo) {
      flagged++;
      if (evidence.length < 5) evidence.push(...quotes.slice(0, 5 - evidence.length));
    }
  }
  const share = flagged / read.length;
  // Never below "Fix first": comments cannot fail a channel.
  const strength = Math.max(strengthFromRatio(share, cfg.reviewShare, 1), 41);
  const level = levelFromStrength(strength);
  const kinds = Object.entries(byKind).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const what = kinds.length ? ` Most common: ${kinds.slice(0, 2).map(([k, n]) => `${k} (${n})`).join(", ")}.` : "";
  return {
    ...base,
    level,
    strength,
    summary: `${flagged} of ${read.length} videos have ${cfg.minPerVideo} or more viewer comments that complain, out of ${total} comments read.${what} These are viewers' words, not proof.`,
    fix: level === "pass" ? undefined : "Read the quoted comments and decide whether viewers have a point. Where they do, fix the cause: a source for the claim, a title the video keeps, footage of your own. Do not delete or hide the comments.",
    evidence: level === "pass" ? [] : evidence,
    metrics: { videosWithComments: read.length, commentsRead: total, complaintComments: complaints, videosWithComplaints: flagged, complaintVideoShare: round(share), ...Object.fromEntries(kinds.map(([k, n]) => [`complaints: ${k}`, n])) },
  };
}
