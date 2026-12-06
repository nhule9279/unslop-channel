import type { Config } from "../config.ts";
import type { GateCheck } from "../types.ts";
import { round } from "../text.ts";

export interface CutManifest {
  /** permission: who allowed the use, when kind is "cloned-real-person". */
  voice?: { kind?: "human" | "directed-ai" | "stock-ai" | "cloned-real-person" | string; name?: string; permission?: string };
  look?: { followsChannelStyle?: boolean };
  /**
   * Who presents on screen. For an AI avatar, likenessOf says whose face it is:
   * "none" (an invented face), "self" (the creator's own digital twin) or "real-person" (someone else).
   * permission: who agreed to the use, when likenessOf is "real-person".
   */
  presenter?: { kind?: "human" | "ai-avatar" | "none" | string; likenessOf?: "none" | "self" | "real-person" | string; permission?: string };
  /** Where the running time comes from. */
  /** transformed: true when the segment carries your own narration, commentary or substantive editing. */
  segments?: { source?: "original" | "ai-generated" | "stock" | "third-party" | string; seconds?: number; license?: string; label?: string; transformed?: boolean }[];
  /** "none", "licensed-archival" or "generated". */
  realPersonLikeness?: string;
  /** True when generated footage could be mistaken for real people, places or events. */
  realisticSyntheticContent?: boolean;
  aiDisclosureEnabled?: boolean;
  /** Sign-offs by the channel owner, kept as evidence of human review. */
  approvals?: { stage?: string; by?: string; date?: string }[];
}

const NOT_A_LICENSE = /\b(no copyright (infringement )?intended|i do(n't| not) own|all rights? (go|belong) to|credit(s)? to (the )?(owner|artist|creator)|fair use|for educational purposes)\b/i;

/** Stage 3: does the cut look and sound like this channel, and is it clean to publish? */
export function gateCut(m: CutManifest, config: Config): GateCheck[] {
  const checks: GateCheck[] = [];
  const segs = (m.segments ?? []).filter((s) => (s.seconds ?? 0) > 0);
  const total = segs.reduce((s, x) => s + x.seconds!, 0);

  if (total === 0) {
    checks.push({ id: "cut.reuse", title: "Share of reused footage", kind: "measured", status: "warn", message: "The manifest lists no segments, so reuse could not be measured.", fix: "List each segment with its source (original, ai-generated, stock, third-party) and length in seconds.", evidence: [] });
  } else {
    // Licensed stock is not a problem by itself. What the reused content policy targets is outside footage
    // shown without narration, commentary or substantive editing of your own.
    const outside = segs.filter((s) => s.source === "stock" || s.source === "third-party");
    const reused = outside.filter((s) => s.transformed !== true);
    const share = reused.reduce((s, x) => s + x.seconds!, 0) / total;
    const outsideShare = outside.reduce((s, x) => s + x.seconds!, 0) / total;
    const cfg = config.thresholds.reuse;
    checks.push({
      id: "cut.reuse",
      title: "Share of reused footage",
      kind: "measured",
      status: share >= cfg.blockShare ? "block" : share >= cfg.warnShare ? "warn" : "pass",
      message: `${Math.round(share * 100)}% of the running time is stock or third-party footage with no narration, commentary or substantive editing of your own (${Math.round(outsideShare * 100)}% is outside footage in total).`,
      fix: share >= cfg.warnShare ? "Put your own narration or commentary over the footage, edit it substantively, or replace it with original material, then mark those segments transformed: true. A license does not change this: the reused content policy applies even when you have permission." : undefined,
      evidence: reused.slice(0, 3).map((s) => ({ ref: s.label ?? s.source!, label: s.label ?? s.source!, detail: `${s.seconds} s, ${s.source}` })),
      metrics: { reusedShare: round(share), outsideShare: round(outsideShare), totalSeconds: total },
    });
    // Giving credit or writing "no copyright intended" is not a license.
    const noLicense = (s: (typeof segs)[number]) => !(s.license ?? "").trim() || NOT_A_LICENSE.test(s.license ?? "");
    const unlicensed = segs.filter((s) => s.source === "third-party" && noLicense(s));
    const stockNoLicense = segs.filter((s) => s.source === "stock" && noLicense(s));
    checks.push({
      id: "cut.rights",
      title: "Rights to outside material",
      kind: "hard-rule",
      status: unlicensed.length ? "block" : stockNoLicense.length ? "warn" : "pass",
      message: unlicensed.length ? `${unlicensed.length} third-party segment(s) have no license or permission recorded.` : stockNoLicense.length ? `${stockNoLicense.length} stock segment(s) have no license recorded.` : "Every outside segment has a license recorded.",
      fix: unlicensed.length || stockNoLicense.length ? "Record the license or permission for each segment, or remove it." : undefined,
      evidence: [...unlicensed, ...stockNoLicense].slice(0, 3).map((s) => ({ ref: s.label ?? s.source!, label: s.label ?? s.source!, detail: `${s.seconds} s` })),
    });
  }

  const likeness = (m.realPersonLikeness ?? "").toLowerCase();
  checks.push({
    id: "cut.likeness",
    title: "No generated likeness of a real person",
    kind: "hard-rule",
    status: likeness === "generated" ? "block" : likeness ? "pass" : "warn",
    message: likeness === "generated" ? "The cut contains a generated likeness of a real person." : likeness ? `Real-person likeness: ${likeness}.` : "The manifest does not say whether a real person's likeness appears.",
    fix: likeness === "generated" ? "Use rights-checked archival material, or hide or turn away the face." : likeness ? undefined : 'Set realPersonLikeness to "none", "licensed-archival" or "generated".',
    evidence: [],
  });

  const realistic = m.realisticSyntheticContent;
  const disclosed = m.aiDisclosureEnabled;
  let dStatus: GateCheck["status"] = "pass";
  let dMsg = "No realistic synthetic content declared.";
  let dFix: string | undefined;
  if (realistic === undefined) {
    dStatus = "warn";
    dMsg = "The manifest does not say whether the video has realistic synthetic content.";
    dFix = "Set realisticSyntheticContent to true or false. Clearly stylized animation is false.";
  } else if (realistic && !disclosed) {
    dStatus = "block";
    dMsg = "The video has realistic synthetic content, and the altered-content disclosure is not turned on.";
    dFix = "Turn on the altered or synthetic content disclosure when you upload.";
  } else if (realistic) dMsg = "Realistic synthetic content is disclosed.";
  checks.push({ id: "cut.disclosure", title: "Synthetic content disclosure", kind: "hard-rule", status: dStatus, message: dMsg, fix: dFix, evidence: [] });

  if (m.presenter?.kind === "ai-avatar") {
    const of = (m.presenter.likenessOf ?? "").toLowerCase();
    const allowed = (m.presenter.permission ?? "").trim().length > 0;
    let status: GateCheck["status"] = "pass";
    let message = "The presenter is an AI avatar with an invented face.";
    let fix: string | undefined;
    if (!of) {
      status = "warn";
      message = "The presenter is an AI avatar, and the manifest does not say whose face it is.";
      fix = 'Set presenter.likenessOf to "none" (invented face), "self" (your own digital twin) or "real-person".';
    } else if (of === "real-person" && !allowed) {
      status = "block";
      message = "The AI avatar uses a real person's likeness and no permission is recorded.";
      fix = "Use an invented face or your own, or record the person's written permission in presenter.permission.";
    } else if (of === "real-person" && !disclosed) {
      status = "block";
      message = "The AI avatar makes a real person appear to say things they did not say, and the altered-content disclosure is not turned on.";
      fix = "Turn on the altered or synthetic content disclosure when you upload.";
    } else if (of === "self" && !disclosed) {
      status = "warn";
      message = "The presenter is your own digital twin and the altered-content disclosure is off. YouTube exempts cloning your own voice, but does not list a video twin as exempt.";
      fix = "Turn on the altered or synthetic content disclosure, or confirm on the disclosure help page that your case does not need it.";
    } else if (of === "real-person") message = `The AI avatar uses a real person's likeness, with permission recorded (${m.presenter.permission}) and disclosure turned on.`;
    else if (of === "self") message = "The presenter is your own digital twin, and disclosure is turned on.";
    checks.push({ id: "cut.avatar", title: "AI avatar presenter", kind: "hard-rule", status, message, fix, evidence: [] });
  }

  const voice = m.voice?.kind ?? "";
  if (voice === "cloned-real-person") {
    const allowed = (m.voice?.permission ?? "").trim().length > 0;
    checks.push({
      id: "cut.voice-clone",
      title: "No cloned voice of a real person without permission",
      kind: "hard-rule",
      status: allowed ? "pass" : "block",
      message: allowed ? `The narration clones a real person's voice, with permission recorded: ${m.voice!.permission}.` : "The narration clones a real person's voice and no permission is recorded.",
      fix: allowed ? undefined : "Use your own voice, a licensed voice, or a designed voice that imitates nobody. Record written permission if the person agreed.",
      evidence: [],
    });
  }
  checks.push({
    id: "cut.voice",
    title: "The channel's own voice",
    kind: "measured",
    status: voice === "human" || voice === "directed-ai" || voice === "cloned-real-person" ? "pass" : "warn",
    message: voice === "stock-ai" ? "The narration uses a default stock AI voice." : voice ? `Voice: ${voice}${m.voice?.name ? ` (${m.voice.name})` : ""}.` : "The manifest does not say which voice is used.",
    fix: voice === "human" || voice === "directed-ai" || voice === "cloned-real-person" ? undefined : "Use a human narrator or a voice directed for this channel (chosen, tuned and used consistently), not an out-of-the-box default.",
    evidence: [],
  });

  const look = m.look?.followsChannelStyle;
  checks.push({
    id: "cut.look",
    title: "The channel's own look",
    kind: "measured",
    status: look === true ? "pass" : "warn",
    message: look === true ? "The cut follows the channel's style guide." : look === false ? "The cut does not follow the channel's style guide." : "The manifest does not say whether the cut follows the channel's style guide.",
    fix: look === true ? undefined : "Check palette, style and thumbnail language against the channel's style guide before the full render.",
    evidence: [],
  });

  const approvals = (m.approvals ?? []).filter((a) => a.stage && a.by && a.date);
  checks.push({
    id: "cut.approvals",
    title: "Recorded human sign-offs",
    kind: "measured",
    status: "info",
    message: approvals.length ? `${approvals.length} sign-off(s) recorded: ${approvals.map((a) => `${a.stage} by ${a.by} on ${a.date}`).join("; ")}.` : "No sign-offs recorded. A dated approval at each stage is the simplest proof that a person is accountable for the video.",
    evidence: [],
    metrics: { approvals: approvals.length },
  });
  return checks;
}
