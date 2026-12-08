// Spec test 3 (#98): a report rendered in Vietnamese keeps no sentence from the English catalog.
// Markdown only: the HTML file holds both languages on purpose (step 4 adds the switch).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { auditChannel } from "../src/channel.ts";
import { DEFAULT_CONFIG, type Config } from "../src/config.ts";
import { gateCut, type CutManifest } from "../src/gate/cut.ts";
import { checkDraft, loadDraftFiles } from "../src/gate/draft.ts";
import { buildGateReport } from "../src/gate/index.ts";
import { en, vi, type MsgKey } from "../src/i18n.ts";
import { channelReportMarkdown, draftReportMarkdown, gateReportMarkdown } from "../src/report.ts";
import type { ChannelSnapshot } from "../src/types.ts";

const VI: Config = { ...DEFAULT_CONFIG, lang: "vi" };

/**
 * The fixed pieces of every English entry that Vietnamese changed: the text between parameters, three words or more.
 * A piece the Vietnamese entry keeps on purpose (a policy name in brackets, a flag, a file name) is allowed.
 */
const ENGLISH_PIECES: { key: MsgKey; piece: string }[] = (Object.keys(en) as MsgKey[])
  .filter((k) => vi[k] !== en[k])
  .flatMap((k) =>
    en[k]
      .split(/\{[^}]*\}/)
      .map((p) => p.trim().replace(/^[\s,.;:()"']+|[\s,.;:()"']+$/g, ""))
      .filter((p) => p.split(/\s+/).length >= 3 && !vi[k]!.includes(p))
      .map((piece) => ({ key: k, piece })),
  );

function reports(): [string, string][] {
  const out: [string, string][] = [];
  for (const group of ["allowed", "not-allowed"]) {
    const g = new URL(`../golden/${group}/`, import.meta.url);
    for (const f of readdirSync(g).filter((x) => x.endsWith(".json")).sort()) {
      const c = JSON.parse(readFileSync(new URL(f, g), "utf8")) as { id: string; kind: string; snapshot?: ChannelSnapshot; manifest?: CutManifest };
      if (c.kind === "channel") out.push([`golden ${c.id}`, channelReportMarkdown(auditChannel(c.snapshot!, VI), "vi")]);
      else out.push([`golden ${c.id}`, gateReportMarkdown(buildGateReport("cut", c.id, gateCut(c.manifest!, VI), [], "vi"), "vi")]);
    }
  }
  const ex = new URL("../examples/channels/", import.meta.url);
  for (const f of readdirSync(ex).filter((x) => x.endsWith(".json")).sort())
    out.push([`example ${f}`, channelReportMarkdown(auditChannel(JSON.parse(readFileSync(new URL(f, ex), "utf8")) as ChannelSnapshot, VI), "vi")]);
  const dr = new URL("../examples/drafts/", import.meta.url);
  for (const d of readdirSync(dr).sort())
    out.push([`draft ${d}`, draftReportMarkdown(checkDraft(loadDraftFiles(new URL(d, dr).pathname, { reason: "snapshot", lang: "vi" }), VI), "vi")]);
  return out;
}

test("the English pieces list is not empty, so the check below checks something", () => {
  assert.ok(ENGLISH_PIECES.length > 300, String(ENGLISH_PIECES.length));
});

for (const [name, md] of reports()) {
  test(`no leftover English in the Vietnamese report: ${name}`, () => {
    const left = ENGLISH_PIECES.filter(({ piece }) => md.includes(piece));
    assert.deepEqual(left.map((l) => `${l.key}: ${l.piece}`), []);
  });
}
