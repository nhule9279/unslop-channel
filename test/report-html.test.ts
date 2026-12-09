import assert from "node:assert/strict";
import { LANGS } from "../src/i18n.ts";
import { mkdtempSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { auditChannel } from "../src/channel.ts";
import { autoHtml, reportPath } from "../src/cli-output.ts";
import { loadSnapshot } from "../src/ingest/files.ts";
import { translator as translatorFor } from "../src/i18n.ts";
import { channelReportMarkdown } from "../src/report.ts";
import { SHARE_CARD_BANNED, headline, postText, renderChannelFragment, renderChannelHtml, verdictLine } from "../src/report-html.ts";

const snap = (file: string) => loadSnapshot(new URL(`../examples/channels/${file}`, import.meta.url).pathname);

test("the HTML report is one self-contained file that makes no network request", () => {
  for (const f of ["templated-channel.json", "original-channel.json"]) {
    const html = renderChannelHtml(auditChannel(snap(f)), { date: "2026-12-07" });
    assert.match(html, /^<!DOCTYPE html>/);
    // No remote script, stylesheet, font or picture: only links a reader clicks.
    assert.doesNotMatch(html, /<(script|link|img|iframe)[^>]+(src|href)="https?:/i);
    assert.doesNotMatch(html, /@import|url\(https?:/i);
    assert.match(html, /Not affiliated with YouTube/);
    assert.doesNotMatch(html, /\/100|policy alignment|Judgment/i);
  }
});

test("the verdict sets the page colour, and a clean channel says there is nothing to fix", () => {
  const stop = renderChannelHtml(auditChannel(snap("templated-channel.json")));
  assert.match(stop, /<body data-v="fail">/);
  assert.match(stop, /Fix these 3 first/);
  assert.match(stop, /High risk · Fix first/);
  const clean = renderChannelHtml(auditChannel(snap("original-channel.json")));
  assert.match(clean, /<body data-v="pass">/);
  assert.match(clean, /Nothing to fix first/);
  assert.match(clean, /No flags on 5 measured rules/);
  // With nothing flagged there are no findings below to point to.
  assert.doesNotMatch(clean, /Every finding below names the videos/);
  assert.match(stop, /Every finding below names the videos/);
});

test("a partial check says so under the verdict and never reads No flags, on the page or the share card (#44)", () => {
  const clean = snap("original-channel.json");
  const partial = auditChannel({ ...clean, incomplete: ["the upload history: YouTube answered HTTP 429."] });
  const html = renderChannelHtml(partial);
  assert.match(html, /<p class="partial"><b>Partial check:<\/b> Part of the reads did not complete \(the upload history: YouTube answered HTTP 429\.\)/);
  assert.equal(headline(partial), "Not enough data: part of the check could not be read");
  assert.doesNotMatch(verdictLine(partial) + postText(partial, { name: true, read: true, fixing: true }), /No flags/);
  assert.doesNotMatch(renderChannelHtml(auditChannel(clean)), /class="partial"/);
  assert.match(renderChannelFragment(partial), /<p class="partial"><b>Partial check:<\/b>/);
  const flagged = snap("templated-channel.json");
  assert.match(renderChannelHtml(auditChannel({ ...flagged, incomplete: ["comments: YouTube showed a consent page."] })), /Partial check:.*comments: YouTube showed a consent page\./);
});

test("report data embedded in the page cannot close its script block", () => {
  const s = snap("templated-channel.json");
  const r = auditChannel({ ...s, channel: { ...s.channel, title: "</script><script>alert(1)</script>" } });
  const html = renderChannelHtml(r);
  // Two script blocks per language copy (#98): the data and the page script.
  assert.equal(html.split("</script>").length - 1, 2 * LANGS.length);
  assert.match(html, /&lt;\/script&gt;/);
});

test("thumbnails are embedded only as data URIs", () => {
  const r = auditChannel(snap("templated-channel.json"));
  const id = r.topFixes[1]!.evidence[0]!.ref;
  const html = renderChannelHtml(r, { thumbnails: { [id]: "data:image/jpeg;base64,/9j/AA==" } });
  assert.match(html, /<img src="data:image\/jpeg;base64,\/9j\/AA=="/);
});

test("the share card and post text make no prediction and always disclaim YouTube", () => {
  for (const f of ["templated-channel.json", "original-channel.json"]) {
    const r = auditChannel(snap(f));
    for (const t of [headline(r), verdictLine(r), postText(r, { name: true, read: true, fixing: true }), postText(r, { name: false, read: false, fixing: false })]) assert.doesNotMatch(t, SHARE_CARD_BANNED);
    assert.match(postText(r, { name: false, read: false, fixing: false }), /^My channel: .*\nChecked with Unslop.*Not YouTube data, not affiliated with YouTube/);
  }
  assert.equal(headline(auditChannel(snap("templated-channel.json"))), "Needs fixing · 1 high risk, 3 low risk");
});

test("a terminal run without --format or --out writes and opens HTML; pipes and explicit formats do not", () => {
  assert.equal(autoHtml({}, true), true);
  assert.equal(autoHtml({}, false), false);
  assert.equal(autoHtml({}, undefined), false);
  assert.equal(autoHtml({ format: "md" }, true), false);
  assert.equal(autoHtml({ out: "r.md" }, true), false);
  assert.match(reportPath("Kurzgesagt – In a Nutshell", "/tmp"), /\/tmp\/unslop-kurzgesagt-in-a-nutshell-\d{4}-\d{2}-\d{2}\.html$/);
  const ro = mkdtempSync(join(tmpdir(), "ro-"));
  chmodSync(ro, 0o500);
  if (process.getuid?.() !== 0) assert.ok(!reportPath("X", ro).startsWith(ro));
});


test("the page script parses", () => {
  const html = renderChannelHtml(auditChannel(snap("templated-channel.json")));
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]!);
  assert.equal(scripts.length, LANGS.length);
  for (const s of scripts) assert.doesNotThrow(() => new Function(s));
});

test("thumbnails: pairs of videos show both pictures, and only small JPEGs from YouTube are embedded", async () => {
  const { reportThumbnails } = await import("../src/actions.ts");
  const r = auditChannel(snap("templated-channel.json"));
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]);
  const asked: string[] = [];
  const thumbs = await reportThumbnails(r, async (url) => {
    asked.push(url);
    if (url.includes("tmpl0000009")) return new Uint8Array([0x89, 0x50, 0x4e, 0x47]); // a PNG: refused
    if (url.includes("tmpl0000010")) return Object.assign(new Uint8Array(200_001), { 0: 0xff, 1: 0xd8, 2: 0xff }); // a JPEG, but too large: refused
    if (url.includes("tmpl0000011")) throw new Error("offline");
    return jpeg;
  });
  // The ids inside "id + id" pairs are fetched too.
  assert.ok(asked.some((u) => u.includes("tmpl0000000")));
  assert.equal(thumbs["tmpl0000009"], undefined);
  assert.equal(thumbs["tmpl0000010"], undefined);
  assert.equal(thumbs["tmpl0000011"], undefined);
  assert.match(thumbs["tmpl0000000"]!, /^data:image\/jpeg;base64,/);
  const html = renderChannelHtml(r, { thumbnails: thumbs });
  assert.match(html, /<span class="pair" aria-hidden="true"><img src="data:image\/jpeg;base64,[^"]+" alt=""><img src="data:image\/jpeg/);
});

// #148: the creator view of the HTML report.
test("creator view: no calibration label, one chip per row, every check open right after the fixes", () => {
  for (const f of ["templated-channel.json", "original-channel.json"]) {
    const r = auditChannel(snap(f));
    for (const lang of LANGS) {
      const html = renderChannelHtml(r, { date: "2026-12-09", lang });
      const page = html.slice(html.indexOf(`lang="${lang}"`));
      const { t } = translatorFor(lang);
      for (const k of ["calib.backed", "calib.early", "calib.policyRule", "calib.notYet", "calib.beingCalibrated"] as const) assert.doesNotMatch(html, new RegExp(`>${t(k)}<`), `${lang} ${k}`);
      assert.match(page, new RegExp(t("chip.pass").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      const every = html.indexOf('id="every"'), share = html.indexOf("share-band");
      assert.ok(every > 0 && every < share, "every check sits before the share card");
      const section = html.slice(every, html.indexOf("</table>", every));
      assert.doesNotMatch(section, /<details/);
      assert.doesNotMatch(section, /--[a-z]/, "no CLI flag in the creator table");
    }
    assert.match(channelReportMarkdown(r), /Backed by calibration|Policy rule|Not calibrated yet/);
  }
});
