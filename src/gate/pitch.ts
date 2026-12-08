import type { Config } from "../config.ts";
import { tr } from "../i18n.ts";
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
export function gatePitch(pitch: Pitch, config: Config): GateCheck[] {
  const { t } = tr(config);
  const checks: GateCheck[] = [];
  const idea = (pitch.idea ?? "").trim();
  const title = (pitch.workingTitle ?? "").trim();

  if (!idea) {
    checks.push({ id: "pitch.idea", title: t("pitch.idea.title"), kind: "measured", status: "block", message: t("pitch.idea.none"), fix: t("pitch.idea.noneFix"), evidence: [] });
  } else {
    const n = sentences(idea).length;
    const w = words(idea).length;
    const ok = n === 1 && w <= 40;
    checks.push({
      id: "pitch.idea",
      title: t("pitch.idea.title"),
      kind: "measured",
      status: ok ? "pass" : "warn",
      message: ok ? t("pitch.idea.ok") : t("pitch.idea.long", { n, w }),
      fix: ok ? undefined : t("pitch.idea.fix"),
      evidence: [],
      metrics: { sentences: n, words: w },
    });
  }

  const recapHit = [title, idea].find((s) => s && RECAP.some((re) => re.test(s)));
  checks.push({
    id: "pitch.recap",
    title: t("pitch.recap.title"),
    kind: "measured",
    // A wording pattern is a heuristic, so it can only warn. A list format with its own argument is allowed.
    status: recapHit ? "warn" : "pass",
    message: recapHit ? t("pitch.recap.hit", { text: recapHit }) : t("pitch.recap.ok"),
    fix: recapHit ? t("pitch.recap.fix") : undefined,
    evidence: [],
  });

  const linked = (pitch.competitors ?? []).filter((c) => /^https?:\/\//.test(c.url ?? ""));
  checks.push({
    id: "pitch.competitors",
    title: t("pitch.competitors.title"),
    kind: "measured",
    status: linked.length >= 1 ? "pass" : "block",
    message: linked.length >= 1 ? t("pitch.competitors.ok", { n: linked.length }) : t("pitch.competitors.none"),
    fix: linked.length >= 1 ? undefined : t("pitch.competitors.fix"),
    evidence: linked.slice(0, 3).map((c) => ({ ref: c.url!, label: c.title ?? c.url!, detail: c.note })),
    metrics: { competitors: linked.length },
  });

  const adv = pitch.advantage ?? {};
  const statement = (adv.statement ?? "").trim();
  const typeOk = ADVANTAGE_TYPES.includes(adv.type ?? "");
  const stWords = words(statement).length;
  let status: GateCheck["status"] = "pass";
  let message = t("pitch.advantage.ok", { type: String(adv.type) });
  let fix: string | undefined;
  if (!statement || !typeOk) {
    status = "block";
    message = !statement ? t("pitch.advantage.none") : t("pitch.advantage.badType", { types: ADVANTAGE_TYPES.join(", ") });
    fix = t("pitch.advantage.noneFix");
  } else if (stWords < 8 || (VAGUE.test(statement) && stWords < 15)) {
    status = "warn";
    message = t("pitch.advantage.vague", { text: statement });
    fix = t("pitch.advantage.vagueFix");
  }
  checks.push({ id: "pitch.advantage", title: t("pitch.advantage.title"), kind: "measured", status, message, fix, evidence: [], metrics: { words: stWords } });

  const swap = (pitch.swapTest ?? "").trim();
  checks.push({
    id: "pitch.swap-test",
    title: t("pitch.swap.title"),
    kind: "measured",
    status: words(swap).length >= 5 ? "pass" : "warn",
    message: words(swap).length >= 5 ? t("pitch.swap.ok") : t("pitch.swap.none"),
    fix: words(swap).length >= 5 ? undefined : t("pitch.swap.fix"),
    evidence: [],
  });
  return checks;
}
