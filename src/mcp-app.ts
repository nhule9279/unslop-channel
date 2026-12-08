import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { SWITCH_CSS } from "./bilingual.ts";
import { LANGS, translator, type Lang } from "./i18n.ts";
import { CARD_JS, FRAGMENT_CSS, REPORT_CSS } from "./report-html.ts";

/**
 * The inline report view for hosts that support MCP Apps (Claude, ChatGPT, VS Code, Goose).
 * A static page: the host loads it once, then hands it each audit_channel result. It draws the
 * compact report the server rendered, and its buttons call back into this local server
 * (open the full report) or ask the host to save the share card. Nothing is sent anywhere else.
 */

export const REPORT_VIEW_URI = "ui://unslop/report.html";

let bundle: string | undefined;

/** The ext-apps App class as a classic script that sets window.McpApps, so the page needs no import. */
function appBundle(): string {
  if (bundle) return bundle;
  const file = createRequire(import.meta.url).resolve("@modelcontextprotocol/ext-apps/app-with-deps");
  const src = readFileSync(file, "utf8");
  const m = src.match(/export\s*\{([^}]*)\}\s*;?\s*$/);
  if (!m) throw new Error("Unexpected ext-apps bundle format.");
  const pairs = m[1]!.split(",").map((p) => p.trim()).filter(Boolean).map((p) => {
    const [local, name] = p.split(/\s+as\s+/);
    return `${JSON.stringify((name ?? local)!.trim())}:${local!.trim()}`;
  });
  bundle = `${src.slice(0, m.index)}\nwindow.McpApps={${pairs.join(",")}};`;
  return bundle;
}

/** The view's own sentences in one language; {path} is filled in the view with the report file. */
export function viewWords(lang: Lang) {
  const { t } = translator(lang);
  const keep = { path: "{path}" };
  return { opened: t("view.opened"), openFailed: t("view.openFailed", keep), fileAt: t("view.fileAt", keep), saved: t("view.saved"), saveRefused: t("view.saveRefused"), saveUnavailable: t("view.saveUnavailable"), copied: t("html.js.copied"), copyBelow: t("view.copyBelow") };
}

const VIEW_JS = `
const { App } = window.McpApps;
const app = new App({ name: "Unslop report", version: "1" });
const root = document.getElementById("root");
let current = null;
${CARD_JS}
function show(sc) {
  if (!sc || typeof sc.html !== "string") return;
  current = sc;
  document.body.dataset.v = sc.card.level;
  root.innerHTML = sc.html;
  // The view holds one copy per language (#98); each copy has its own ids: "" for English, "vi-" for Vietnamese.
  for (const lang of ${JSON.stringify(LANGS)}) {
    const p = lang === "en" ? "" : lang + "-";
    // Each copy copies, draws and says things in its own language; an older result without them uses the one card.
    const card = (sc.cards && sc.cards[lang]) || sc.card;
    const w = (sc.words && sc.words[lang]) || ${JSON.stringify(viewWords("en"))};
    const fill = (s) => s.replace("{path}", () => sc.reportPath);
    const byId = (id) => document.getElementById(p + id);
    const say = (t) => { const el = byId("toast"); if (el) el.textContent = t; };
    if (!byId("open")) continue;
    byId("open").addEventListener("click", async () => {
      try { const r = await app.callServerTool({ name: "open_report", arguments: { path: sc.reportPath } }); say(r.isError ? fill(w.openFailed) : w.opened); }
      catch (e) { say(fill(w.fileAt)); }
    });
    const sv = byId("save");
    if (sv) sv.addEventListener("click", async () => {
      const c = document.createElement("canvas"); c.width = 1200; c.height = 630;
      drawCard(c, card, () => true);
      const blob = c.toDataURL("image/png").split(",")[1];
      try { const r = await app.downloadFile({ contents: [{ type: "resource", resource: { uri: "file:///unslop-" + card.date + ".png", mimeType: "image/png", blob } }] }); say(r.isError ? w.saveRefused : w.saved); }
      catch (e) { say(w.saveUnavailable); }
    });
    const cf = byId("copyfix");
    if (cf) cf.addEventListener("click", async () => {
      const text = card.fixes.join("\\n");
      try { await navigator.clipboard.writeText(text); say(w.copied); }
      catch (e) { const pre = document.createElement("pre"); pre.textContent = text; pre.style.whiteSpace = "pre-wrap"; root.appendChild(pre); say(w.copyBelow); }
    });
  }
}
app.ontoolresult = (params) => show(params.structuredContent);
app.connect().catch(() => { root.textContent = "This host could not start the inline report. The text result has everything."; });
`;

export function reportViewHtml(): string {
  // Inside a <script> block only "</script" can end it early.
  const safe = (js: string) => js.replace(/<\/script/gi, "<\\/script");
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Unslop report</title>
<style>${REPORT_CSS}
${FRAGMENT_CSS}
${SWITCH_CSS}</style></head>
<body data-v="skipped"><div id="root"><p class="mbody">Checking. A channel takes a minute or two; a draft is quicker.</p></div>
<script>${safe(appBundle())}</script>
<script>{${safe(VIEW_JS)}}</script>
</body></html>
`;
}
