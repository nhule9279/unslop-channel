/**
 * Raw captures for the Chrome Web Store listing, from the built extension (dist-extension/chromium).
 * Usage: npm run build:extension && node scripts/store-shots.mjs <outDir>
 * The reports come from the fictional example channels, computed inside the extension's own panel page.
 * Only chrome.tabs.query is stubbed, so the panel believes the active tab is a channel page.
 */
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

const out = resolve(process.argv[2] ?? "store-shots");
mkdirSync(out, { recursive: true });
const extDir = resolve("dist-extension", "chromium");
const executablePath = process.env.CHROME_PATH;

async function withContext(scheme, fn) {
  const userDataDir = mkdtempSync(join(tmpdir(), "unslop-store-"));
  const context = await chromium.launchPersistentContext(userDataDir, {
    ...(executablePath ? { executablePath } : { channel: "chromium" }),
    headless: true,
    colorScheme: scheme,
    deviceScaleFactor: 2,
    args: [`--disable-extensions-except=${extDir}`, `--load-extension=${extDir}`],
  });
  try {
    let [sw] = context.serviceWorkers();
    if (!sw) sw = await context.waitForEvent("serviceworker", { timeout: 15000 });
    const id = sw.url().split("/")[2];
    await fn(context, id);
  } finally {
    await context.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
}

async function storeReport(page, example, ref, lang) {
  const snapshot = readFileSync(join("examples", "channels", `${example}.json`), "utf-8");
  await page.evaluate(async ({ snapshot, ref, lang }) => {
    const api = globalThis.unslopPanel;
    const report = await api.auditChannel(JSON.parse(snapshot));
    const saved = {
      ref,
      markdown: api.render(report, "md"),
      json: api.render(report, "json"),
      views: api.resultViews(report),
      html: api.render(report, "html", lang),
    };
    await chrome.storage.local.set({ lastReport: saved, panelLang: lang });
  }, { snapshot, ref, lang });
}

const shots = [
  { name: "panel-flagged", scheme: "light", example: "templated-channel", ref: "@CosmicCountdownExample", lang: "en" },
  { name: "panel-clean", scheme: "dark", example: "original-channel", ref: "@TidepoolAtlasExample", lang: "en" },
  { name: "panel-flagged-vi", scheme: "dark", example: "templated-channel", ref: "@CosmicCountdownExample", lang: "vi" },
];

for (const s of shots) {
  await withContext(s.scheme, async (context, id) => {
    const page = await context.newPage();
    await page.setViewportSize({ width: 400, height: 760 });
    const url = `https://www.youtube.com/${s.ref}`;
    await page.addInitScript((url) => {
      if (location.protocol !== "chrome-extension:") return;
      const query = chrome.tabs.query.bind(chrome.tabs);
      chrome.tabs.query = async (q) => (q && q.active ? [{ id: 1, url, active: true }] : query(q));
    }, url);
    await page.goto(`chrome-extension://${id}/panel.html`);
    await page.waitForFunction(() => "unslopPanel" in globalThis);
    await storeReport(page, s.example, s.ref, s.lang);
    await page.reload();
    await page.waitForSelector("#report > *");
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(out, `${s.name}-${s.scheme}.png`) });
    if (s.name === "panel-flagged") {
      const full = await context.newPage();
      await full.setViewportSize({ width: 1280, height: 800 });
      await full.goto(`chrome-extension://${id}/report-view.html?lang=en`);
      await full.waitForTimeout(2500);
      await full.screenshot({ path: join(out, "full-report-light.png") });
    }
    if (s.name === "panel-clean") {
      const opt = await context.newPage();
      await opt.setViewportSize({ width: 600, height: 470 });
      await opt.goto(`chrome-extension://${id}/options.html`);
      await opt.waitForTimeout(500);
      await opt.screenshot({ path: join(out, "options-dark.png") });
    }
  });
}


// ---- Store images: 1280x800 screenshots and the two promo tiles, laid out around the captures above. ----

const ICON = readFileSync(join("extension", "icons", "icon.svg"), "utf-8");
const img = (file) => `data:image/png;base64,${readFileSync(join(out, file)).toString("base64")}`;

const THEMES = {
  light: { bg: "#f5efe6", ink: "#111111", mut: "#5e5853", frame: "#ffffff", line: "#e2d9cc" },
  dark: { bg: "#131110", ink: "#f5efe6", mut: "#a8a29e", frame: "#1c1917", line: "#2e2926" },
};

function page(w, h, theme, body) {
  const t = THEMES[theme];
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; margin: 0; }
    body { width: ${w}px; height: ${h}px; overflow: hidden; background: ${t.bg}; color: ${t.ink};
      font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
    .brand { display: flex; align-items: center; gap: 12px; font-weight: 700; font-size: 22px; letter-spacing: -0.01em; }
    .brand svg { width: 40px; height: 40px; }
    h1 { font-size: 46px; line-height: 1.08; letter-spacing: -0.03em; font-weight: 800; }
    p { color: ${t.mut}; font-size: 21px; line-height: 1.45; }
    .shot { border: 1px solid ${t.line}; border-radius: 18px; overflow: hidden; background: ${t.frame};
      box-shadow: 0 24px 60px rgba(0,0,0,${theme === "dark" ? "0.5" : "0.12"}); }
    .shot img { display: block; width: 100%; }
    .dot { display: inline-block; width: 12px; height: 12px; border-radius: 50%; margin-right: 6px; }
  </style></head><body>${body}</body></html>`;
}

function panelSlide({ theme, file, title, text }) {
  return page(1280, 800, theme, `
    <div style="display:flex;height:800px;align-items:center;padding:0 72px;gap:72px">
      <div style="flex:1;display:flex;flex-direction:column;gap:26px">
        <div class="brand">${ICON}Unslop Channel Check</div>
        <h1>${title}</h1>
        <p>${text}</p>
      </div>
      <div class="shot" style="width:400px;flex:none"><img src="${img(file)}"></div>
    </div>`);
}

async function compose(dir) {
  const slides = [
    {
      name: "screenshot-1-flagged-light.png",
      html: panelSlide({
        theme: "light",
        file: "panel-flagged-light.png",
        title: "Check a YouTube channel against the published monetization policies",
        text: "Open a channel, click the toolbar button, and the side panel lists which rules look at risk, which one to fix first, and how far to trust each rule.",
      }),
    },
    { name: "screenshot-2-full-report-light.png", raw: "full-report-light.png" },
    {
      name: "screenshot-3-clean-dark.png",
      html: panelSlide({
        theme: "dark",
        file: "panel-clean-dark.png",
        title: "A clean channel says so, rule by rule",
        text: "Each rule shows its result and whether it is backed by calibration, still an early signal, or not measured on this channel.",
      }),
    },
    {
      name: "screenshot-4-vietnamese-dark.png",
      html: panelSlide({
        theme: "dark",
        file: "panel-flagged-vi-dark.png",
        title: "English and Vietnamese",
        text: "Switch the result between EN and VI in one click. Download it as Markdown or JSON, or open the full report in a tab.",
      }),
    },
    {
      name: "screenshot-5-private-dark.png",
      html: page(1280, 800, "dark", `
        <div style="display:flex;height:800px;align-items:center;padding:0 72px;gap:64px">
          <div style="flex:1;display:flex;flex-direction:column;gap:26px">
            <div class="brand">${ICON}Unslop Channel Check</div>
            <h1>Runs in your browser</h1>
            <p>No account, no server, no upload. Results are computed by code on your computer. A YouTube Data API key is optional and stays in the extension's local storage.</p>
          </div>
          <div class="shot" style="width:600px;flex:none"><img src="${img("options-dark.png")}"></div>
        </div>`),
    },
    {
      name: "promo-small-440x280.png",
      size: [440, 280],
      html: page(440, 280, "light", `
        <div style="height:280px;padding:34px 34px;display:flex;flex-direction:column;justify-content:space-between">
          <div style="width:72px;height:72px">${ICON.replace("<svg", '<svg width="72" height="72"')}</div>
          <div>
            <div style="font-size:31px;font-weight:800;letter-spacing:-0.02em;line-height:1.1">Unslop Channel Check</div>
            <div style="font-size:17px;color:#5e5853;margin-top:8px">Check a channel against YouTube's monetization policies</div>
          </div>
        </div>`),
    },
    {
      name: "promo-marquee-1400x560.png",
      size: [1400, 560],
      html: page(1400, 560, "dark", `
        <div style="display:flex;height:560px;align-items:center;padding:0 90px;gap:70px">
          <div style="flex:1;display:flex;flex-direction:column;gap:24px">
            <div style="width:84px;height:84px">${ICON.replace("<svg", '<svg width="84" height="84"')}</div>
            <div style="font-size:56px;font-weight:800;letter-spacing:-0.03em;line-height:1.05">Unslop Channel Check</div>
            <p style="font-size:24px">Check a YouTube channel against the published monetization policies. Runs in your browser.</p>
          </div>
          <div style="display:flex;gap:22px;align-self:flex-start;padding-top:48px">
            <div class="shot" style="width:300px"><img src="${img("panel-flagged-light.png")}"></div>
            <div class="shot" style="width:300px;margin-top:56px"><img src="${img("panel-clean-dark.png")}"></div>
          </div>
        </div>`),
    },
  ];

  const browser = await chromium.launch(executablePath ? { executablePath } : { channel: "chromium" });
  try {
    for (const s of slides) {
      if (s.raw) {
        // Already 1280x800 CSS pixels at 2x: scale down to the store size.
        const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
        await p.setContent(`<body style="margin:0"><img src="${img(s.raw)}" style="width:1280px;height:800px;display:block"></body>`);
        await p.screenshot({ path: join(dir, s.name) });
        await p.close();
        continue;
      }
      const [w, h] = s.size ?? [1280, 800];
      const p = await browser.newPage({ viewport: { width: w, height: h } });
      await p.setContent(s.html);
      await p.waitForTimeout(200);
      await p.screenshot({ path: join(dir, s.name) });
      await p.close();
    }
  } finally {
    await browser.close();
  }
}

await compose(out);
console.log(`Captures and store images in ${out}`);
