import type { Config } from "../config.ts";
import type { GateCheck } from "../types.ts";
import { sentences, words } from "../text.ts";

export interface Pitch {
  workingTitle?: string;
  /** The video's question or point of view, in one sentence. */
  idea?: string;
  competitors?: { url?: string; title?: string; note?: string }[];
  advantage?: { type?: string; statement?: string };
  /** Why a viewer would notice if this ran on another channel. */
  swapTest?: string;
}

export const ADVANTAGE_TYPES = ["new-angle", "stronger-content", "better-craft", "newer-information"];

const RECAP = [
  /^\s*(top\s+)?\d+\s+(\w+\s+){0,2}(facts|things|reasons|secrets|tips|ways|moments|mysteries)\b/i,
  /\b(facts|everything you need to know|all you need to know|things you didn'?t know) about\b/i,
  /\bexplained in \d+ minutes\b/i,
  /^\s*(the )?(complete|full|entire) (history|story|guide) (of|to)\b/i,
];
const VAGUE = /\b(better|higher quality|more engaging|more interesting|more detailed|more entertaining|best|improved|nicer|cooler)\b/i;

/** Stage 1: is the topic worth making? Checked before any script exists. */
export function gatePitch(pitch: Pitch, _config: Config): GateCheck[] {
  const checks: GateCheck[] = [];
  const idea = (pitch.idea ?? "").trim();
  const title = (pitch.workingTitle ?? "").trim();

  if (!idea) {
    checks.push({ id: "pitch.idea", title: "One clear idea", kind: "measured", status: "block", message: "The pitch has no idea statement.", fix: "State the video's question or point of view in one sentence.", evidence: [] });
  } else {
    const n = sentences(idea).length;
    const w = words(idea).length;
    const ok = n === 1 && w <= 40;
    checks.push({
      id: "pitch.idea",
      title: "One clear idea",
      kind: "measured",
      status: ok ? "pass" : "warn",
      message: ok ? "The idea fits in one sentence." : `The idea runs to ${n} sentence(s) and ${w} words. It should fit in one sentence of 40 words or fewer.`,
      fix: ok ? undefined : "Cut the idea down to one question or one claim.",
      evidence: [],
      metrics: { sentences: n, words: w },
    });
  }

  const recapHit = [title, idea].find((t) => t && RECAP.some((re) => re.test(t)));
  checks.push({
    id: "pitch.recap",
    title: "Not a plain recap",
    kind: "measured",
    // A wording pattern is a heuristic, so it can only warn. A list format with its own argument is allowed.
    status: recapHit ? "warn" : "pass",
    message: recapHit ? `"${recapHit}" reads as a list or recap. That format is allowed when each video has its own focus, and it is also the easiest one to make interchangeable.` : "The pitch is not framed as a list or recap.",
    fix: recapHit ? "Pick the one question inside this topic that the video will answer, and pitch that. If the list is the point, say what yours argues that the others do not." : undefined,
    evidence: [],
  });

  const linked = (pitch.competitors ?? []).filter((c) => /^https?:\/\//.test(c.url ?? ""));
  checks.push({
    id: "pitch.competitors",
    title: "Closest existing videos are listed",
    kind: "measured",
    status: linked.length >= 1 ? "pass" : "block",
    message: linked.length >= 1 ? `${linked.length} competitor link(s) listed.` : "No competitor links. Without them nobody can tell whether this video adds anything.",
    fix: linked.length >= 1 ? undefined : "Search with 3-5 keyword variants, look at the top results from the last two years, and list links to the 1-3 closest videos.",
    evidence: linked.slice(0, 3).map((c) => ({ ref: c.url!, label: c.title ?? c.url!, detail: c.note })),
    metrics: { competitors: linked.length },
  });

  const adv = pitch.advantage ?? {};
  const statement = (adv.statement ?? "").trim();
  const typeOk = ADVANTAGE_TYPES.includes(adv.type ?? "");
  const stWords = words(statement).length;
  let status: GateCheck["status"] = "pass";
  let message = `Advantage named: ${adv.type}.`;
  let fix: string | undefined;
  if (!statement || !typeOk) {
    status = "block";
    message = !statement ? "No advantage over the competing videos is named." : `Advantage type must be one of: ${ADVANTAGE_TYPES.join(", ")}.`;
    fix = "Name one concrete way this video beats the closest ones: a new angle, stronger content, clearly better craft, or newer information. If you cannot, drop the topic or change the angle.";
  } else if (stWords < 8 || (VAGUE.test(statement) && stWords < 15)) {
    status = "warn";
    message = `The advantage statement is vague: "${statement}".`;
    fix = "Say exactly what is new: which question the others did not ask, which source they missed, or what changed since they published.";
  }
  checks.push({ id: "pitch.advantage", title: "A concrete advantage is named", kind: "measured", status, message, fix, evidence: [], metrics: { words: stWords } });

  const swap = (pitch.swapTest ?? "").trim();
  checks.push({
    id: "pitch.swap-test",
    title: "Swap test is answered",
    kind: "measured",
    status: words(swap).length >= 5 ? "pass" : "warn",
    message: words(swap).length >= 5 ? "The pitch says why this video belongs to this channel." : "The swap test is not answered.",
    fix: words(swap).length >= 5 ? undefined : "Write one line on what would make a viewer notice if this exact video appeared on another channel in the niche.",
    evidence: [],
  });
  return checks;
}
