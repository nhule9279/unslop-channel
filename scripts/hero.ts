// Renders assets/hero.png from a real run of the report on the fictional example channel.
// Usage: node scripts/hero.ts [path-to-chrome]   (needs playwright-core, which is not a dependency: npx -p playwright-core)
// Everything in the image comes from the report and share card the CLI writes for
// examples/channels/templated-channel.json. Only the video thumbnails are drawn here,
// because the fictional channel has none; they follow its own template on purpose.
import { writeFileSync } from "node:fs";
import { auditChannel } from "../src/channel.ts";
import { loadSnapshot } from "../src/ingest/files.ts";
import { renderChannelHtml } from "../src/report-html.ts";

const { chromium } = await import("playwright-core");
const executablePath = process.argv[2] ?? process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const snap = loadSnapshot(new URL("../examples/channels/templated-channel.json", import.meta.url).pathname);
const report = auditChannel(snap);
const DATE = "2026-12-07";

const PLANETS: Record<string, [string, string]> = {
  Mars: ["#e8663d", "#8f2a12"], Venus: ["#f2c46d", "#a8692a"], Jupiter: ["#e9b98a", "#9b5d34"], Saturn: ["#f0d79a", "#a5813c"],
  Mercury: ["#b9b4ad", "#5f5a55"], Neptune: ["#5b8cf0", "#1d3b8f"], Uranus: ["#8fe0e6", "#2f8a94"], Io: ["#f3e06b", "#b08a1c"],
  Ceres: ["#a9a29a", "#4d4842"], Pluto: ["#e8d3be", "#8a6c55"], Europa: ["#e6dccb", "#8f7c63"], Titan: ["#f0a94e", "#9a5a15"],
};
function thumb(title: string): string {
  const n = /Top (\d+)/.exec(title)?.[1] ?? "10";
  const name = /About (\w+)/.exec(title)?.[1] ?? "Mars";
  const [a, b] = PLANETS[name] ?? ["#c9c9c9", "#555"];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><defs><radialGradient id="g" cx=".35" cy=".35" r=".8"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs><rect width="320" height="180" fill="#0b0d1a"/><circle cx="40" cy="30" r="1.5" fill="#fff"/><circle cx="150" cy="20" r="1" fill="#fff"/><circle cx="290" cy="160" r="1.2" fill="#fff"/><circle cx="230" cy="96" r="66" fill="url(#g)"/><text x="18" y="112" font-family="Impact,Arial Black,sans-serif" font-size="88" font-weight="900" fill="#ffd400" stroke="#000" stroke-width="4">${n}</text><text x="20" y="160" font-family="Impact,Arial Black,sans-serif" font-size="26" fill="#fff" stroke="#000" stroke-width="2">${name.toUpperCase()}!</text></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}
const thumbnails = Object.fromEntries(snap.videos.map((v) => [v.id, thumb(v.title)]));
const html = renderChannelHtml(report, { thumbnails, date: DATE });

const browser = await chromium.launch({ executablePath, args: ["--no-sandbox", "--disable-gpu"] });
const page = await browser.newPage({ viewport: { width: 1180, height: 1400 }, deviceScaleFactor: 2 });
await page.setContent(html);
for (const k of ["name", "read", "rules", "fix"]) {
  const box = page.locator(`#o-${k}`);
  if (!(await box.isChecked())) await box.check();
}
// The window shows the top of the report, then the first fix with the videos behind it.
const top = (await page.locator("header.top").boundingBox())!;
const fix = (await page.locator(".fix").first().boundingBox())!;
const head = (await page.screenshot({ clip: { x: 0, y: 0, width: 1180, height: top.height } })).toString("base64");
const first = (await page.screenshot({ clip: { x: 0, y: fix.y - 14, width: 1180, height: fix.height + 38 } })).toString("base64");
const card = await page.evaluate(() => (document.getElementById("card") as HTMLCanvasElement).toDataURL("image/png"));

const hero = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1100px;height:650px;overflow:hidden;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:radial-gradient(1200px 700px at 15% 0%,#fff6ea 0,#f4efe6 45%,#ebe4d8 100%)}
.win{position:absolute;left:36px;top:34px;width:760px;height:600px;border-radius:14px;overflow:hidden;background:#fff;box-shadow:0 30px 60px -20px rgba(40,25,10,.35),0 0 0 1px rgba(0,0,0,.08)}
.bar{height:34px;background:#f1efec;border-bottom:1px solid #e2ded8;display:flex;align-items:center;gap:7px;padding:0 14px}
.bar i{width:11px;height:11px;border-radius:50%;background:#d6d2cc}
.url{margin-left:18px;flex:1;height:22px;border-radius:6px;background:#fff;border:1px solid #e2ded8;font-size:11.5px;color:#6b665f;display:flex;align-items:center;padding:0 10px}
.win img{display:block;width:760px}
.card{position:absolute;right:34px;bottom:44px;width:470px;border-radius:12px;overflow:hidden;transform:rotate(2.2deg);box-shadow:0 28px 50px -16px rgba(40,25,10,.45),0 0 0 1px rgba(0,0,0,.1)}
.card img{display:block;width:100%}
.tag{position:absolute;right:58px;bottom:300px;transform:rotate(2.2deg);background:#111;color:#fff;font-size:13px;font-weight:600;padding:7px 12px;border-radius:999px}
</style></head><body>
<div class="win"><div class="bar"><i></i><i></i><i></i><span class="url">unslop-cosmic-countdown-fictional-example-${DATE}.html · opened offline</span></div><img src="data:image/png;base64,${head}"><img src="data:image/png;base64,${first}"></div>
<div class="tag">Share card · you choose what is on it</div>
<div class="card"><img src="${card}"></div>
</body></html>`;
const out = await browser.newPage({ viewport: { width: 1100, height: 650 }, deviceScaleFactor: 2 });
await out.setContent(hero);
await out.waitForTimeout(300);
writeFileSync(new URL("../assets/hero.png", import.meta.url), await out.screenshot());
await browser.close();
console.log("wrote assets/hero.png");
