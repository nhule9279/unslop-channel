// Renders assets/extension-panel.png and assets/extension-states.png from the real side panel.
// Usage: npm run build:extension, then node scripts/extension-images.ts [path-to-chrome]
// (needs playwright-core, which is not a dependency: npx -p playwright-core).
// The panel is the built dist-extension/chromium/panel.html with a stub for the extension APIs,
// showing the saved report of a real run on the fictional example channels. Only the channel
// page next to it and the video thumbnails are drawn here; the fictional channel has none.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { auditChannel } from "../src/channel.ts";
import { loadSnapshot } from "../src/ingest/files.ts";
import { render } from "../src/core.ts";
import { resultViews } from "../extension/panel-view.ts";

const { chromium } = await import("playwright-core");
const executablePath = process.argv[2] ?? process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const dist = new URL("../dist-extension/chromium/", import.meta.url);
const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".wasm": "application/wasm", ".png": "image/png", ".json": "application/json" };
const server = createServer((req, res) => {
  try {
    const path = new URL(`.${new URL(req.url ?? "/", "http://x").pathname}`, dist);
    const body = readFileSync(path);
    res.writeHead(200, { "content-type": types[extname(path.pathname)] ?? "application/octet-stream" }).end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const port = (server.address() as { port: number }).port;

async function stored(file: string, ref: string) {
  const snap = loadSnapshot(new URL(`../examples/channels/${file}`, import.meta.url).pathname);
  const report = auditChannel(snap);
  return { ref, markdown: render(report, "md"), json: render(report, "json"), views: resultViews(report), html: "x" }; // html only has to be non-empty: it enables the Open full report button
}
const snap = JSON.parse(readFileSync(new URL("../examples/channels/templated-channel.json", import.meta.url), "utf8"));
const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });

/** The built panel, as a picture, with a saved report. */
async function panel(report: Awaited<ReturnType<typeof stored>>, colorScheme: "light" | "dark", lang: "en" | "vi"): Promise<string> {
  const page = await browser.newPage({ viewport: { width: 380, height: 1000 }, deviceScaleFactor: 2, colorScheme });
  await page.addInitScript(({ report, lang }) => {
    const data = { lastReport: report, panelLang: lang };
    const ev = { addListener() {} };
    Object.assign(globalThis, {
      chrome: {
        storage: { local: { get: async () => data, set: async () => {}, clear: async () => {} } },
        runtime: { getURL: (p: string) => p, openOptionsPage() {}, getManifest: () => ({}) },
        action: { onClicked: ev },
        tabs: { query: async () => [{ id: 1, active: true, url: `https://www.youtube.com/${report.ref}` }], sendMessage: async () => {}, create: async () => ({}), update: async () => {}, get: async () => ({}), remove: async () => {}, onActivated: ev, onUpdated: ev },
      },
    });
  }, { report, lang });
  await page.goto(`http://127.0.0.1:${port}/panel.html`);
  await page.locator("#report .langs").waitFor();
  const png = (await page.screenshot()).toString("base64");
  await page.close();
  return `data:image/png;base64,${png}`;
}
const red = await stored("templated-channel.json", "@cosmiccountdown");
const green = await stored("original-channel.json", "@tidepoolatlas");
const panels = { redLight: await panel(red, "light", "en"), redDark: await panel(red, "dark", "en"), green: await panel(green, "light", "en") };

const PLANETS: Record<string, [string, string]> = { Mars: ["#e8663d", "#8f2a12"], Venus: ["#f2c46d", "#a8692a"], Jupiter: ["#e9b98a", "#9b5d34"], Saturn: ["#f0d79a", "#a5813c"], Mercury: ["#b9b4ad", "#5f5a55"], Neptune: ["#5b8cf0", "#1d3b8f"], Uranus: ["#8fe0e6", "#2f8a94"], Io: ["#f3e06b", "#b08a1c"], Ceres: ["#a9a29a", "#4d4842"], Pluto: ["#e8d3be", "#8a6c55"], Europa: ["#e6dccb", "#8f7c63"], Titan: ["#f0a94e", "#9a5a15"] };
function thumb(title: string): string {
  const n = /Top (\d+)/.exec(title)?.[1] ?? "10"; const name = /About (\w+)/.exec(title)?.[1] ?? "Mars";
  const [a, b] = PLANETS[name] ?? ["#c9c9c9", "#555"];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><defs><radialGradient id="g" cx=".35" cy=".35" r=".8"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs><rect width="320" height="180" fill="#0b0d1a"/><circle cx="40" cy="30" r="1.5" fill="#fff"/><circle cx="150" cy="20" r="1" fill="#fff"/><circle cx="290" cy="160" r="1.2" fill="#fff"/><circle cx="230" cy="96" r="66" fill="url(#g)"/><text x="18" y="112" font-family="Impact,Arial Black,sans-serif" font-size="88" font-weight="900" fill="#ffd400" stroke="#000" stroke-width="6" paint-order="stroke">${n}</text><text x="20" y="160" font-family="Impact,Arial Black,sans-serif" font-size="26" fill="#fff" stroke="#000" stroke-width="4" paint-order="stroke">${name.toUpperCase()}!</text></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}
const vids = snap.videos.slice(0, 9).map((v: { title: string }) => `<div class="vid"><img src="${thumb(v.title)}"><b>${v.title}</b><small>Cosmic Countdown</small></div>`).join("");
const ICON = readFileSync(new URL("../dist-extension/chromium/icon-32.png", import.meta.url)).toString("base64");
const hero = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{width:1100px;height:650px;overflow:hidden;font-family:Inter,system-ui,sans-serif;background:radial-gradient(1200px 700px at 15% 0%,#fff6ea 0,#f4efe6 45%,#ebe4d8 100%);position:relative}
.win{position:absolute;left:28px;top:26px;width:1044px;height:598px;border-radius:14px;overflow:hidden;background:#fff;box-shadow:0 30px 60px -20px rgba(40,25,10,.38),0 0 0 1px rgba(0,0,0,.08);display:flex;flex-direction:column}
.bar{height:38px;background:#f1efec;border-bottom:1px solid #e2ded8;display:flex;align-items:center;gap:6px;padding:0 12px;flex:none}
.bar i{width:11px;height:11px;border-radius:50%;background:#d6d2cc}
.url{margin-left:14px;flex:1;height:24px;border-radius:7px;background:#fff;border:1px solid #e2ded8;font-size:12px;color:#6b665f;display:flex;align-items:center;padding:0 10px}
.ext{width:26px;height:26px;border-radius:6px;background:#e4e0da;display:flex;align-items:center;justify-content:center;margin-left:8px}.ext img{width:16px}
.body{flex:1;display:flex;min-height:0}
.page{flex:1;padding:22px 24px;overflow:hidden}
.ch{display:flex;align-items:center;gap:16px;margin-bottom:18px}.av{width:64px;height:64px;border-radius:50%;background:linear-gradient(135deg,#3b3632,#8a7f76)}
.ch h1{font-size:22px;letter-spacing:-.01em}.ch p{font-size:12.5px;color:#6b665f;margin-top:3px}
.tabs{display:flex;gap:20px;font-size:13px;color:#6b665f;border-bottom:1px solid #eee;margin-bottom:16px}.tabs span{padding-bottom:8px}.tabs .on{color:#111;border-bottom:2px solid #111;font-weight:600}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px 12px}
.vid img{width:100%;border-radius:8px;display:block}.vid b{display:block;font-size:12px;line-height:1.3;margin-top:6px;font-weight:600}.vid small{font-size:11px;color:#777}
.side{width:340px;flex:none;border-left:1px solid #e2ded8;overflow:hidden;background:#fff}.side img{width:340px;display:block}
.tag{position:absolute;left:52px;bottom:44px;background:#111;color:#fff;font-size:13px;font-weight:600;padding:8px 12px;border-radius:9px;box-shadow:0 10px 24px -8px rgba(0,0,0,.4)}
</style></head><body><div class="win"><div class="bar"><i></i><i></i><i></i><span class="url">youtube.com/@cosmiccountdown/videos</span><span class="ext"><img src="data:image/png;base64,${ICON}"></span></div>
<div class="body"><div class="page"><div class="ch"><div class="av"></div><div><h1>Cosmic Countdown</h1><p>@cosmiccountdown · fictional example channel · 12 videos</p></div></div>
<div class="tabs"><span>Home</span><span class="on">Videos</span><span>Shorts</span><span>Playlists</span></div><div class="grid">${vids}</div></div>
<div class="side"><img src="${panels.redLight}"></div></div></div>
</body></html>`;
const trio = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{width:1100px;height:640px;overflow:hidden;font-family:Inter,system-ui,sans-serif;background:#e7e3dd;display:flex;gap:22px;justify-content:center;align-items:flex-start;padding:24px}
figure{width:330px}figure div{height:560px;overflow:hidden;border-radius:12px;box-shadow:0 14px 34px -12px rgba(0,0,0,.35),0 0 0 1px rgba(0,0,0,.08)}figure img{width:330px;display:block}
figcaption{font-size:13px;color:#44403c;margin-top:10px;text-align:center;font-weight:500}
</style></head><body>
<figure><div><img src="${panels.redLight}"></div><figcaption>Needs fixing · fictional templated channel</figcaption></figure>
<figure><div><img src="${panels.green}"></div><figcaption>No flags · fictional original channel</figcaption></figure>
<figure><div><img src="${panels.redDark}"></div><figcaption>Dark mode follows your system</figcaption></figure>
</body></html>`;
const page = await browser.newPage({ viewport: { width: 1100, height: 650 }, deviceScaleFactor: 2 });
await page.setContent(hero);
await page.screenshot({ path: new URL("../assets/extension-panel.png", import.meta.url).pathname });
await page.setViewportSize({ width: 1100, height: 640 });
await page.setContent(trio);
await page.screenshot({ path: new URL("../assets/extension-states.png", import.meta.url).pathname });
await browser.close();
server.close();
console.log("Wrote assets/extension-panel.png and assets/extension-states.png");
