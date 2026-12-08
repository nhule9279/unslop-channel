// Spec tests 1, 6 and 8 (#98): the language changes the words only; a wrong code is refused; the HTML holds both.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { auditChannel } from "../src/channel.ts";
import { DEFAULT_CONFIG, resolveConfig, type Config } from "../src/config.ts";
import { gateCut, type CutManifest } from "../src/gate/cut.ts";
import { checkDraft, loadDraftFiles } from "../src/gate/draft.ts";
import { buildGateReport } from "../src/gate/index.ts";
import { en, LANGS, parseLang, vi, type Lang, type MsgKey } from "../src/i18n.ts";
import { renderChannelHtml } from "../src/report-html.ts";
import { renderDraftHtml } from "../src/report-draft-html.ts";
import type { ChannelSnapshot } from "../src/types.ts";

const cfg = (lang: Lang): Config => ({ ...DEFAULT_CONFIG, lang });

/** Every case of the golden set, both example channels and both example drafts, built in one language. */
function cases(): { name: string; build: (lang: Lang) => object }[] {
  const out: { name: string; build: (lang: Lang) => object }[] = [];
  for (const group of ["allowed", "not-allowed"]) {
    const g = new URL(`../golden/${group}/`, import.meta.url);
    for (const f of readdirSync(g).filter((x) => x.endsWith(".json")).sort()) {
      const c = JSON.parse(readFileSync(new URL(f, g), "utf8")) as { id: string; kind: string; snapshot?: ChannelSnapshot; manifest?: CutManifest };
      out.push({ name: `golden ${c.id}`, build: (l) => (c.kind === "channel" ? auditChannel(c.snapshot!, cfg(l)) : buildGateReport("cut", c.id, gateCut(c.manifest!, cfg(l)), [], l)) });
    }
  }
  const ex = new URL("../examples/channels/", import.meta.url);
  for (const f of readdirSync(ex).filter((x) => x.endsWith(".json")).sort())
    out.push({ name: `example ${f}`, build: (l) => auditChannel(JSON.parse(readFileSync(new URL(f, ex), "utf8")) as ChannelSnapshot, cfg(l)) });
  const dr = new URL("../examples/drafts/", import.meta.url);
  for (const d of readdirSync(dr).sort()) out.push({ name: `draft ${d}`, build: (l) => checkDraft(loadDraftFiles(new URL(d, dr).pathname, { lang: l }), cfg(l)) });
  return out;
}

/** Fields that hold words for a reader. Everything else (verdict, level, status, ids, counts, flags) must not change. */
const TEXT_FIELDS = new Set(["message", "fix", "title", "reason", "label", "headline", "note", "why", "limits", "detail", "question", "strengths", "summary", "text", "what", "evidence", "help", "basis", "name", "script", "value", "unit", "description", "lines", "how", "advice", "explain", "action", "caveat", "metric", "policyArea", "fixes", "trigger"]);

/** Walks two reports side by side: same keys, same lengths, same numbers and booleans. Returns the fields whose words differ. */
function wordFields(a: unknown, b: unknown, path: string, field: string, out: Set<string>): void {
  if (typeof a === "string" && typeof b === "string") {
    if (a !== b) out.add(field);
    return;
  }
  assert.equal(typeof a, typeof b, path);
  if (Array.isArray(a)) {
    assert.ok(Array.isArray(b), path);
    assert.equal(a.length, (b as unknown[]).length, path);
    a.forEach((x, i) => wordFields(x, (b as unknown[])[i], `${path}[${i}]`, field, out));
  } else if (a && typeof a === "object") {
    assert.deepEqual(Object.keys(a), Object.keys(b as object), path);
    for (const k of Object.keys(a)) wordFields((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${path}.${k}`, k, out);
  } else assert.equal(a, b, path);
}

for (const c of cases()) {
  test(`same result in every language: ${c.name} (spec test 1)`, () => {
    const enJson = JSON.parse(JSON.stringify(c.build("en")));
    const viJson = JSON.parse(JSON.stringify(c.build("vi")));
    const changed = new Set<string>();
    wordFields(enJson, viJson, "$", "$", changed);
    const notWords = [...changed].filter((f) => !TEXT_FIELDS.has(f));
    assert.deepEqual(notWords, [], "fields that changed with the language but are not words for a reader");
    // The walk above already holds every field that is not words; say the main ones out loud.
    assert.equal(viJson.result, enJson.result);
    assert.equal(viJson.verdict, enJson.verdict);
    assert.equal(viJson.overall?.level, enJson.overall?.level);
    assert.equal(viJson.overall?.verdict, enJson.overall?.verdict);
  });
}

test("an unknown language is refused in English, with the supported list (spec test 6)", () => {
  assert.throws(() => parseLang("fr"), /^Error: Unknown report language "fr"\. Supported: en, vi\.$/);
  assert.throws(() => resolveConfig({ lang: "fr" } as never), /Supported: en, vi/);
  assert.equal(parseLang(" VI "), "vi");
  const cli = new URL("../src/cli.ts", import.meta.url).pathname;
  const run = spawnSync(process.execPath, [cli, "check", "--from", new URL("../examples/channels/original-channel.json", import.meta.url).pathname, "--lang", "fr"], { encoding: "utf8" });
  assert.equal(run.status, 3);
  assert.match(run.stderr, /Unknown report language "fr"\. Supported: en, vi\./);
  assert.equal(run.stdout, "");
});

test("--lang vi on the CLI gives the Vietnamese report, and the default stays English", () => {
  const cli = new URL("../src/cli.ts", import.meta.url).pathname;
  const from = new URL("../examples/channels/templated-channel.json", import.meta.url).pathname;
  const md = (...args: string[]) => spawnSync(process.execPath, [cli, "check", "--from", from, "--format", "md", ...args], { encoding: "utf8" }).stdout;
  const enMd = md();
  assert.equal(md("--lang", "en"), enMd);
  const viMd = md("--lang", "vi");
  assert.notEqual(viMd, enMd);
  assert.match(viMd, new RegExp(vi["verdict.needsFixing"]!.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  const json = (...args: string[]) => JSON.parse(spawnSync(process.execPath, [cli, "check", "--from", from, "--format", "json", ...args], { encoding: "utf8" }).stdout);
  assert.equal(json("--lang", "vi").overall.level, json().overall.level);
});

/** The language copies of one page: `<div class="lang lang-xx" ...>` blocks after the radio switch. */
function copies(html: string): Record<string, string> {
  const parts = html.split(/<div class="lang lang-(\w+)" lang="\w+">/);
  const out: Record<string, string> = {};
  for (let i = 1; i < parts.length; i += 2) out[parts[i]!] = parts[i + 1]!;
  return out;
}
const bodyOf = (html: string) => html.slice(html.indexOf("<body"));
const unchecked = (html: string) => html.replace(/(<input class="lang-r"[^>]*?) checked>/g, "$1>");

/** Fixed English pieces of three words or more that Vietnamese changed, as in spec test 3. */
const ENGLISH_PIECES = (Object.keys(en) as MsgKey[])
  .filter((k) => vi[k] !== en[k])
  .flatMap((k) =>
    en[k]
      .split(/\{[^}]*\}/)
      .map((p) => p.trim().replace(/^[\s,.;:()"']+|[\s,.;:()"']+$/g, ""))
      .filter((p) => p.split(/\s+/).length >= 3 && !/['"&<>]/.test(p) && !vi[k]!.includes(p)),
  );

const pages: [string, (lang: Lang) => string][] = [
  ["channel", (l) => renderChannelHtml(auditChannel(JSON.parse(readFileSync(new URL("../examples/channels/templated-channel.json", import.meta.url), "utf8")) as ChannelSnapshot, cfg(l)), { date: "2026-12-08" })],
  ["draft", (l) => renderDraftHtml(checkDraft(loadDraftFiles(new URL("../examples/drafts/slop-draft", import.meta.url).pathname, { lang: l }), cfg(l)), { date: "2026-12-08" })],
];

for (const [name, page] of pages) {
  test(`the ${name} HTML holds every language; --lang only picks the one shown first (spec test 8)`, () => {
    const enPage = page("en");
    const viPage = page("vi");
    // The same body apart from which radio is checked. The head (title, html lang) follows the language shown first.
    assert.equal(unchecked(bodyOf(viPage)), unchecked(bodyOf(enPage)));
    assert.match(enPage, /id="lang-en" aria-label="English" checked>/);
    assert.match(viPage, /id="lang-vi" aria-label="Tiếng Việt" checked>/);
    assert.match(viPage, /^<!DOCTYPE html>\s*<html lang="vi"/i);
    // The switch is CSS: one rule per language hides the other copies. No script loads anything for it.
    for (const l of LANGS) assert.ok(viPage.includes(`#lang-${l}:checked~.lang:not(.lang-${l}){display:none}`), l);
    assert.doesNotMatch(viPage, /<script[^>]+src=|https?:\/\/[^"'\s]*\.js/);
    const byLang = copies(viPage);
    assert.deepEqual(Object.keys(byLang), [...LANGS]);
    // The Vietnamese copy keeps no English sentence; the English copy is the English report.
    const left = ENGLISH_PIECES.filter((p) => byLang.vi!.includes(p));
    assert.deepEqual(left, []);
    assert.ok(ENGLISH_PIECES.some((p) => byLang.en!.includes(p)));
  });
}
