import { bannedPhrases, type Config } from "../config.ts";
import { EXPERT_CLAIM, sensitiveTopicsIn } from "../checks/persona.ts";
import { compareScripts, type Doc } from "../checks/scripts.ts";
import type { GateCheck } from "../types.ts";
import { domainOf, plainTokens, round, sentences, shingles, words } from "../text.ts";
import type { SourceRow } from "./sources.ts";

export interface Section {
  name: string;
  narration: string;
}

/**
 * Read a Markdown script. Sections start with "## ". Inside a section, text
 * after "**Narration:**" (label configurable) up to the next "**Label:**" is
 * narration. A script with no labels is treated as all narration.
 */
/** Narration labels recognised without any config, so scripts in other languages work out of the box. */
export const NARRATION_LABELS = ["Narration", "Narrator", "Voiceover", "Voice-over", "Voice over", "VO", "Script", "Lời đọc", "Lời dẫn", "Lời thoại", "Narración", "Narrador", "Locución", "Narração", "Narrateur", "Voix off", "Erzähler", "Sprecher", "Narasi", "ナレーション", "旁白", "내레이션"];

export function parseScript(markdown: string, narrationLabel: string | string[] = []): Section[] {
  const body = markdown.replace(/^---\n[\s\S]*?\n---\n/, "");
  const blocks = /^## /m.test(body) ? body.split(/^## /m).slice(1) : [`Script\n${body.replace(/^# .*$/m, "")}`];
  const own = (Array.isArray(narrationLabel) ? narrationLabel : [narrationLabel]).filter((l) => typeof l === "string" && l.trim());
  const label = `(?:${[...new Set([...own, ...NARRATION_LABELS])].map((l) => l.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`;
  const labelled = new RegExp(`\\*\\*${label}:?\\*\\*:?`, "i").test(body);
  return blocks.map((block) => {
    const [first = "", ...rest] = block.split("\n");
    const text = rest.join("\n");
    let narration = text;
    if (labelled) {
      const parts = [...text.matchAll(new RegExp(`\\*\\*${label}:?\\*\\*:?([\\s\\S]*?)(?=\\n\\*\\*[^*\\n]+:?\\*\\*|$)`, "gi"))];
      narration = parts.map((m) => m[1]!.trim()).join("\n");
    }
    // Lines in [square brackets] are edit notes, not spoken text.
    return { name: first.trim(), narration: narration.replace(/^\s*\[[^\]\n]*\]\s*$/gm, "").replace(/^#+ .*$/gm, "").replace(/[*_`>]/g, "").trim() };
  });
}

const ENCYCLOPEDIA = /(^|\.)(wikipedia\.org|britannica\.com|wikimedia\.org|fandom\.com)$/;

export function figuresIn(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/\d[\d,]*(?:\.\d+)?%?/g)) {
    const raw = m[0].replace(/,/g, "");
    const n = parseFloat(raw);
    if (raw.endsWith("%") || n >= 10) out.add(raw.replace(/%$/, ""));
  }
  return [...out];
}

/** A test for whether a figure appears in the source table. The source name counts too: a year often lives there, as in "O'Regan et al. (2000)". */
export function figureSourcedIn(rows: SourceRow[]): (figure: string) => boolean {
  const haystack = rows.map((r) => `${r.claim} ${r.quote} ${r.source}`).join(" ").replace(/,/g, "");
  return (f) => new RegExp(`(^|[^\\d.])${f.replace(/,/g, "").replace(/%$/, "").replace(".", "\\.")}([^\\d]|$)`).test(haystack);
}

export interface ScriptInput {
  markdown: string;
  sources: SourceRow[] | null;
  /** Earlier scripts from the same channel, to catch a reused outline. */
  previous?: Doc[];
}

/** Stage 2: is the content real and clean? Checked when the script is finished. */
export function gateScript(input: ScriptInput, config: Config): GateCheck[] {
  const checks: GateCheck[] = [];
  const sections = parseScript(input.markdown, config.script.narrationLabel);
  const narration = sections.map((s) => s.narration).join("\n");
  const total = words(narration).length;
  if (total === 0) {
    return [{ id: "script.narration", title: "Script has narration", kind: "measured", status: "block", message: "No narration text was found in the script.", fix: `Put the spoken text under "## Section" headings, optionally after a "**${config.script.narrationLabel}:**" label.`, evidence: [] }];
  }

  // --- Real research -------------------------------------------------------
  const rows = input.sources ?? [];
  const min = config.script.minSources;
  const linked = rows.filter((r) => /^https?:\/\//.test(r.url));
  const linkShare = rows.length ? linked.length / rows.length : 0;
  const tooFew = rows.length < min;
  checks.push({
    id: "script.sources",
    title: "Source table",
    kind: "measured",
    status: tooFew || linkShare < 0.5 ? "block" : linkShare < 1 ? "warn" : "pass",
    message:
      input.sources === null
        ? "No source table (sources.csv or sources.json) was found next to the script."
        : `${rows.length} sourced fact(s), ${linked.length} with a link${tooFew ? `; at least ${min} are expected` : ""}.`,
    fix: tooFew ? "Keep one row per fact: the claim, the source, a link, whether you read the full text, and the original wording." : linkShare < 1 ? "Add a link for every row, so a reviewer can open it." : undefined,
    evidence: rows.filter((r) => !/^https?:\/\//.test(r.url)).slice(0, 3).map((r) => ({ ref: r.source || "(no source)", label: r.claim, detail: "no link" })),
    metrics: { rows: rows.length, linkShare: round(linkShare) },
  });
  if (rows.length > 0) {
    const domains = new Set(linked.map((r) => domainOf(r.url)).filter((d): d is string => d !== null));
    const allEncyclopedia = domains.size > 0 && [...domains].every((d) => ENCYCLOPEDIA.test(d));
    checks.push({
      id: "script.sources.depth",
      title: "Research goes beyond the obvious page",
      kind: "measured",
      status: allEncyclopedia ? "block" : domains.size === 1 ? "warn" : "pass",
      message: allEncyclopedia ? "Every source is a general encyclopedia page." : domains.size === 1 ? `Every source comes from one site (${[...domains][0]}).` : `Sources come from ${domains.size} different sites.`,
      fix: allEncyclopedia || domains.size === 1 ? "Follow the references to the primary material: papers, datasets, archives, interviews, official records." : undefined,
      evidence: [],
      metrics: { domains: domains.size },
    });

    const full = rows.filter((r) => r.status === "full-text").length;
    checks.push({
      id: "script.sources.verified",
      title: "Sources were read in full",
      kind: "measured",
      status: full / rows.length >= 0.5 ? "pass" : "warn",
      message: `${full} of ${rows.length} sources are marked as checked against the full text.`,
      fix: full / rows.length >= 0.5 ? undefined : "Read the full text of the sources the main claims rest on, and mark each row full-text or summary-only.",
      evidence: rows.filter((r) => r.status !== "full-text").slice(0, 3).map((r) => ({ ref: r.url || r.source, label: r.claim, detail: r.status })),
      metrics: { fullTextShare: round(full / rows.length) },
    });

    const sourcedFigure = figureSourcedIn(rows);
    const figureRe = (f: string) => new RegExp(`(^|[^\\d.])${f.replace(".", "\\.")}([^\\d]|$)`);
    const unsourced = figuresIn(narration).filter((f) => !sourcedFigure(f));
    const plain = narration.replace(/,(?=\d)/g, "");
    const lines = sentences(plain);
    checks.push({
      id: "script.figures",
      title: "Figures in the script appear in the source table",
      kind: "measured",
      status: unsourced.length ? "warn" : "pass",
      message: unsourced.length ? `${unsourced.length} figure(s) in the narration are not in any source row: ${unsourced.slice(0, 8).join(", ")}.` : "Every figure in the narration appears in the source table.",
      fix: unsourced.length ? "Add a source row for each figure, or take the figure out." : undefined,
      evidence: unsourced.slice(0, 5).map((f) => ({ ref: f, label: f, detail: (lines.find((l) => figureRe(f).test(l)) ?? "").trim().slice(0, 200) })),
      metrics: { unsourcedFigures: unsourced.length },
    });

    // --- Heavily rewritten, never read near-verbatim -----------------------
    const v = config.thresholds.verbatim;
    const scriptTokens = plainTokens(narration);
    const quoteGrams = new Set<string>();
    for (const r of rows) for (const g of shingles(plainTokens(r.quote), v.runWords)) quoteGrams.add(g);
    const covered = new Array<boolean>(scriptTokens.length).fill(false);
    for (let i = 0; i + v.runWords <= scriptTokens.length; i++)
      if (quoteGrams.has(scriptTokens.slice(i, i + v.runWords).join(" "))) for (let k = i; k < i + v.runWords; k++) covered[k] = true;
    const share = covered.filter(Boolean).length / scriptTokens.length;
    const firstHit = covered.indexOf(true);
    checks.push({
      id: "script.verbatim",
      title: "Sources are rewritten, not read out",
      kind: "measured",
      status: share >= v.blockShare ? "block" : share >= v.warnShare ? "warn" : "pass",
      message: share === 0 ? `No run of ${v.runWords}+ words is copied from a source quote.` : `${Math.round(share * 100)}% of the narration is copied word for word from source quotes.`,
      fix: share >= v.warnShare ? "Rewrite the copied passages in the channel's own words and structure. Keep a short quotation only when it is attributed on screen or in the narration." : undefined,
      evidence: firstHit >= 0 ? [{ ref: "script", label: scriptTokens.slice(firstHit, firstHit + v.runWords).join(" ") + " ...", detail: "copied passage" }] : [],
      metrics: { verbatimShare: round(share, 3) },
    });
  }

  // --- No fake experts ------------------------------------------------------
  if (!config.channel.hostIsCredentialedHuman) {
    const claim = narration.match(EXPERT_CLAIM);
    const topics = sensitiveTopicsIn(narration);
    checks.push({
      id: "script.fake-expert",
      title: "No invented expert",
      kind: "hard-rule",
      status: claim ? "block" : "pass",
      message: claim ? `The narration speaks as a professional ("${claim[0].trim()}")${topics.length ? ` on a ${topics.join("/")} topic` : ""}.` : "The narration does not pose as a doctor, lawyer or financial adviser.",
      fix: claim ? "Remove the expert persona. Quote and cite real professionals instead. If a real credentialed person presents, set channel.hostIsCredentialedHuman in the config." : undefined,
      evidence: [],
    });
  }

  // --- Reused outline ---------------------------------------------------------
  if (input.previous?.length) {
    const cfg = config.thresholds.scriptRepetition;
    const { pairs } = compareScripts([{ ref: "this-script", label: "this script", text: narration }, ...input.previous], cfg);
    const mine = pairs.filter((p) => p.a === "this-script" || p.b === "this-script")[0];
    const sim = mine?.similarity ?? 0;
    const other = mine ? (mine.a === "this-script" ? mine.b : mine.a) : "";
    checks.push({
      id: "script.repetition",
      title: "Not a previous script with the subject swapped",
      kind: "measured",
      status: sim >= cfg.fail ? "block" : sim >= cfg.review ? "warn" : "pass",
      message: sim >= cfg.review ? `This script shares ${Math.round(sim * 100)}% of its phrasing with "${other}" once names and numbers are masked.` : `Closest earlier script shares ${Math.round(sim * 100)}% of its phrasing.`,
      fix: sim >= cfg.review ? "Change the structure and the argument, not just the nouns." : undefined,
      evidence: sim >= cfg.review ? [{ ref: other, label: other, detail: `${Math.round(sim * 100)}% shared` }] : [],
      metrics: { maxSimilarity: sim },
    });
  }

  // --- Style: warnings only ---------------------------------------------------
  const low = narration.toLowerCase().replace(/’/g, "'");
  const hits = bannedPhrases(config).filter((p) => new RegExp(`(^|[^\\p{L}])${p.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\p{L}]|$)`, "u").test(low));
  checks.push({
    id: "script.stock-phrases",
    title: "Stock phrases",
    kind: "measured",
    status: hits.length ? "warn" : "pass",
    message: hits.length ? `Stock phrases found: ${hits.map((h) => `"${h}"`).join(", ")}.` : "None of the listed stock phrases appear.",
    fix: hits.length ? "Replace each with the specific thing you mean. These phrases make scripts interchangeable." : undefined,
    evidence: [],
    metrics: { hits: hits.length },
  });

  const wpm = config.script.wpm;
  const lengthNotes: string[] = [];
  if (config.script.wordRange) {
    const [lo, hi] = config.script.wordRange;
    if (total < lo || total > hi) lengthNotes.push(`${total} words is outside the channel's range of ${lo}-${hi}`);
  }
  if (config.script.maxSentenceWords) {
    const longest = sentences(narration).sort((a, b) => words(b).length - words(a).length)[0] ?? "";
    if (words(longest).length > config.script.maxSentenceWords) lengthNotes.push(`longest sentence is ${words(longest).length} words (limit ${config.script.maxSentenceWords}): "${longest.slice(0, 80)}..."`);
  }
  if (config.script.maxSectionSeconds) {
    for (const s of sections) {
      const sec = (words(s.narration).length / wpm) * 60;
      if (sec > config.script.maxSectionSeconds) lengthNotes.push(`section "${s.name}" runs about ${Math.round(sec)} s (limit ${config.script.maxSectionSeconds})`);
    }
  }
  checks.push({
    id: "script.length",
    title: "Length and pacing",
    kind: "measured",
    status: lengthNotes.length ? "warn" : "info",
    message: lengthNotes.length ? `${lengthNotes.join("; ")}.` : `${total} words, about ${round(total / wpm, 1)} minutes at ${wpm} words per minute, in ${sections.length} section(s).`,
    evidence: [],
    metrics: { words: total, minutes: round(total / wpm, 1), sections: sections.length },
  });
  return checks;
}
