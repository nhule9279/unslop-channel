// Locks the text of every report a person reads, so moving strings into the message catalog (#98)
// cannot change a word by accident. Regenerate on purpose with UPDATE_SNAPSHOTS=1 npm test.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { auditChannel } from "../src/channel.ts";
import { DEFAULT_CONFIG } from "../src/config.ts";
import { gateCut, type CutManifest } from "../src/gate/cut.ts";
import { checkDraft, loadDraftFiles } from "../src/gate/draft.ts";
import { buildGateReport } from "../src/gate/index.ts";
import { channelReportMarkdown, draftReportMarkdown, gateReportMarkdown, markdownToHtml } from "../src/report.ts";
import { renderChannelHtml } from "../src/report-html.ts";
import { renderDraftHtml } from "../src/report-draft-html.ts";
import type { ChannelSnapshot } from "../src/types.ts";
import { VERSION } from "../src/version.ts";

const DATE = "2026-01-01";
const dir = new URL("./fixtures/report-snapshots/", import.meta.url);
const update = process.env.UPDATE_SNAPSHOTS === "1";
const stable = (s: string) => s.split(VERSION).join("<version>");

interface Case { id: string; kind: "channel" | "cut"; snapshot?: ChannelSnapshot; manifest?: CutManifest }

function cases(): [string, () => Record<string, string>][] {
  const out: [string, () => Record<string, string>][] = [];
  for (const group of ["allowed", "not-allowed"]) {
    const g = new URL(`../golden/${group}/`, import.meta.url);
    for (const f of readdirSync(g).filter((x) => x.endsWith(".json")).sort()) {
      const c = JSON.parse(readFileSync(new URL(f, g), "utf8")) as Case;
      if (c.kind === "channel") out.push([`golden-${group}-${c.id}`, () => channel(c.snapshot!)]);
      else out.push([`golden-${group}-${c.id}`, () => {
        const r = buildGateReport("cut", c.id, gateCut(c.manifest!, DEFAULT_CONFIG));
        const md = gateReportMarkdown(r);
        return { md, json: JSON.stringify(r, null, 2), html: markdownToHtml(md, `Unslop video gate: ${r.draft}`) };
      }]);
    }
  }
  const ex = new URL("../examples/channels/", import.meta.url);
  for (const f of readdirSync(ex).filter((x) => x.endsWith(".json")).sort())
    out.push([`example-${f.replace(/\.json$/, "")}`, () => channel(JSON.parse(readFileSync(new URL(f, ex), "utf8")) as ChannelSnapshot)]);
  const dr = new URL("../examples/drafts/", import.meta.url);
  for (const d of readdirSync(dr).sort())
    out.push([`draft-${d}`, () => {
      const r = checkDraft(loadDraftFiles(new URL(d, dr).pathname, { reason: "snapshot" }), DEFAULT_CONFIG);
      return { md: draftReportMarkdown(r), json: JSON.stringify(r, null, 2), html: renderDraftHtml(r, { date: DATE }) };
    }]);
  return out;
}

function channel(s: ChannelSnapshot): Record<string, string> {
  const r = auditChannel(s);
  return { md: channelReportMarkdown(r), json: JSON.stringify(r, null, 2), html: renderChannelHtml(r, { date: DATE }) };
}

for (const [name, make] of cases()) {
  test(`report text unchanged: ${name}`, () => {
    for (const [fmt, text] of Object.entries(make())) {
      const file = new URL(`${name}.${fmt}`, dir);
      // A missing snapshot is written locally, so a new case is easy to add, but fails in CI, where it would hide a deleted fixture.
      if (!update && !existsSync(file) && process.env.CI) assert.fail(`${name}.${fmt} has no snapshot. Run UPDATE_SNAPSHOTS=1 npm test and commit it.`);
      if (update || !existsSync(file)) { writeFileSync(file, stable(text)); continue; }
      assert.equal(stable(text), readFileSync(file, "utf8"), `${name}.${fmt} changed`);
    }
  });
}
