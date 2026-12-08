import type { Config } from "../config.ts";
import { tr } from "../i18n.ts";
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
  const { t } = tr(config);
  const checks: GateCheck[] = [];
  const segs = (m.segments ?? []).filter((s) => (s.seconds ?? 0) > 0);
  const total = segs.reduce((s, x) => s + x.seconds!, 0);

  if (total === 0) {
    checks.push({ id: "cut.reuse", title: t("cut.reuse.title"), kind: "measured", status: "warn", message: t("cut.reuse.none"), fix: t("cut.reuse.noneFix"), evidence: [] });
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
      title: t("cut.reuse.title"),
      kind: "measured",
      status: share >= cfg.blockShare ? "block" : share >= cfg.warnShare ? "warn" : "pass",
      message: t("cut.reuse.message", { pct: Math.round(share * 100), outside: Math.round(outsideShare * 100) }),
      fix: share >= cfg.warnShare ? t("cut.reuse.fix") : undefined,
      evidence: reused.slice(0, 3).map((s) => ({ ref: s.label ?? s.source!, label: s.label ?? s.source!, detail: `${s.seconds} s, ${s.source}` })),
      metrics: { reusedShare: round(share), outsideShare: round(outsideShare), totalSeconds: total },
    });
    // Giving credit or writing "no copyright intended" is not a license.
    const noLicense = (s: (typeof segs)[number]) => !(s.license ?? "").trim() || NOT_A_LICENSE.test(s.license ?? "");
    const unlicensed = segs.filter((s) => s.source === "third-party" && noLicense(s));
    const stockNoLicense = segs.filter((s) => s.source === "stock" && noLicense(s));
    checks.push({
      id: "cut.rights",
      title: t("cut.rights.title"),
      kind: "hard-rule",
      status: unlicensed.length ? "block" : stockNoLicense.length ? "warn" : "pass",
      message: unlicensed.length ? t("cut.rights.thirdParty", { n: unlicensed.length }) : stockNoLicense.length ? t("cut.rights.stock", { n: stockNoLicense.length }) : t("cut.rights.ok"),
      fix: unlicensed.length || stockNoLicense.length ? t("cut.rights.fix") : undefined,
      evidence: [...unlicensed, ...stockNoLicense].slice(0, 3).map((s) => ({ ref: s.label ?? s.source!, label: s.label ?? s.source!, detail: `${s.seconds} s` })),
    });
  }

  const likeness = (m.realPersonLikeness ?? "").toLowerCase();
  checks.push({
    id: "cut.likeness",
    title: t("cut.likeness.title"),
    kind: "hard-rule",
    status: likeness === "generated" ? "block" : likeness ? "pass" : "warn",
    message: likeness === "generated" ? t("cut.likeness.generated") : likeness ? t("cut.likeness.stated", { value: likeness }) : t("cut.likeness.unknown"),
    fix: likeness === "generated" ? t("cut.likeness.fix") : likeness ? undefined : t("cut.likeness.unknownFix"),
    evidence: [],
  });

  const realistic = m.realisticSyntheticContent;
  const disclosed = m.aiDisclosureEnabled;
  let dStatus: GateCheck["status"] = "pass";
  let dMsg = t("cut.disclosure.none");
  let dFix: string | undefined;
  if (realistic === undefined) {
    dStatus = "warn";
    dMsg = t("cut.disclosure.unknown");
    dFix = t("cut.disclosure.unknownFix");
  } else if (realistic && !disclosed) {
    dStatus = "block";
    dMsg = t("cut.disclosure.off");
    dFix = t("cut.disclosure.fix");
  } else if (realistic) dMsg = t("cut.disclosure.ok");
  checks.push({ id: "cut.disclosure", title: t("cut.disclosure.title"), kind: "hard-rule", status: dStatus, message: dMsg, fix: dFix, evidence: [] });

  if (m.presenter?.kind === "ai-avatar") {
    const of = (m.presenter.likenessOf ?? "").toLowerCase();
    const allowed = (m.presenter.permission ?? "").trim().length > 0;
    let status: GateCheck["status"] = "pass";
    let message = t("cut.avatar.invented");
    let fix: string | undefined;
    if (!of) {
      status = "warn";
      message = t("cut.avatar.unknown");
      fix = t("cut.avatar.unknownFix");
    } else if (of === "real-person" && !allowed) {
      status = "block";
      message = t("cut.avatar.noPermission");
      fix = t("cut.avatar.noPermissionFix");
    } else if (of === "real-person" && !disclosed) {
      status = "block";
      message = t("cut.avatar.notDisclosed");
      fix = t("cut.disclosure.fix");
    } else if (of === "self" && !disclosed) {
      status = "warn";
      message = t("cut.avatar.twinOff");
      fix = t("cut.avatar.twinOffFix");
    } else if (of === "real-person") message = t("cut.avatar.permitted", { permission: String(m.presenter.permission) });
    else if (of === "self") message = t("cut.avatar.twinOk");
    checks.push({ id: "cut.avatar", title: t("cut.avatar.title"), kind: "hard-rule", status, message, fix, evidence: [] });
  }

  const voice = m.voice?.kind ?? "";
  if (voice === "cloned-real-person") {
    const allowed = (m.voice?.permission ?? "").trim().length > 0;
    checks.push({
      id: "cut.voice-clone",
      title: t("cut.clone.title"),
      kind: "hard-rule",
      status: allowed ? "pass" : "block",
      message: allowed ? t("cut.clone.ok", { permission: String(m.voice!.permission) }) : t("cut.clone.none"),
      fix: allowed ? undefined : t("cut.clone.fix"),
      evidence: [],
    });
  }
  checks.push({
    id: "cut.voice",
    title: t("cut.voice.title"),
    kind: "measured",
    status: voice === "human" || voice === "directed-ai" || voice === "cloned-real-person" ? "pass" : "warn",
    message: voice === "stock-ai" ? t("cut.voice.stock") : voice ? (m.voice?.name ? t("cut.voice.named", { voice, name: m.voice.name }) : t("cut.voice.stated", { voice })) : t("cut.voice.unknown"),
    fix: voice === "human" || voice === "directed-ai" || voice === "cloned-real-person" ? undefined : t("cut.voice.fix"),
    evidence: [],
  });

  const look = m.look?.followsChannelStyle;
  checks.push({
    id: "cut.look",
    title: t("cut.look.title"),
    kind: "measured",
    status: look === true ? "pass" : "warn",
    message: look === true ? t("cut.look.ok") : look === false ? t("cut.look.no") : t("cut.look.unknown"),
    fix: look === true ? undefined : t("cut.look.fix"),
    evidence: [],
  });

  const approvals = (m.approvals ?? []).filter((a) => a.stage && a.by && a.date);
  checks.push({
    id: "cut.approvals",
    title: t("cut.approvals.title"),
    kind: "measured",
    status: "info",
    message: approvals.length ? t("cut.approvals.ok", { n: approvals.length, list: approvals.map((a) => t("cut.approvals.item", { stage: a.stage!, by: a.by!, date: a.date! })).join("; ") }) : t("cut.approvals.none"),
    evidence: [],
    metrics: { approvals: approvals.length },
  });
  return checks;
}
