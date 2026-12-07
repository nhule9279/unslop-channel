import { CALIBRATION_LABEL } from "./config.ts";
import type { ChannelReport, Evidence, Level } from "./types.ts";

/**
 * The channel report as one self-contained HTML file: system fonts, inline CSS and script,
 * thumbnails as data URIs. Opening it makes no network request. The share card is drawn
 * on a canvas from the report's own data and saved only when the reader clicks.
 */

export interface HtmlOptions {
  /** JPEG data URIs of video thumbnails, by video id. Only videos named in the report are used. */
  thumbnails?: Record<string, string>;
  /** Date shown on the report and the share card, YYYY-MM-DD. Defaults to today. */
  date?: string;
}

/** Words that must never appear on the share card: it makes no prediction and claims no endorsement. */
export const SHARE_CARD_BANNED = /\b(safe|monetized|monetised|approved|guaranteed?|certified|\d+\s*\/\s*100|\d+\s*%\s*chance)\b/i;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const videoUrl = (ref: string) => (/^[\w-]{11}$/.test(ref) ? `https://www.youtube.com/watch?v=${ref}` : null);
const RESULT: Record<Level, [string, string]> = { pass: ["No flags", "p"], review: ["Fix first", "f"], fail: ["Stop", "s"], info: ["Info", "i"], skipped: ["Not measured", "i"] };
const isMeasured = (level: Level) => level === "pass" || level === "review" || level === "fail";

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function notMeasured(r: ChannelReport): string {
  return r.partial ? "Not measured: YouTube blocked part of the check" : "Not measured: too few videos to judge";
}

/** One line under the verdict when YouTube blocked or lost part of the reads (#44). Never hidden. */
export function partialHtml(r: ChannelReport): string {
  return r.partial ? `<p class="partial"><b>Partial check:</b> YouTube blocked or lost part of the reads (${esc(r.partialReasons!.join(" "))}) Run again later for a full check.</p>` : "";
}

/** The verdict as one sentence, the way the report and the share card say it. */
export function verdictLine(r: ChannelReport): string {
  const s = r.summary;
  if (r.overall.level === "skipped") return notMeasured(r);
  if (r.overall.level === "pass") return `No flags on ${s.rulesMeasured} measured rules`;
  return `${r.overall.verdict}: ${s.rulesFlagged} of ${s.rulesMeasured} measured rules flagged`;
}

/** The headline: the verdict and what to do first. The counts sit beside it. */
export function headline(r: ChannelReport): string {
  if (r.overall.level === "skipped") return notMeasured(r);
  if (r.overall.level === "pass") return `No flags on ${r.summary.rulesMeasured} measured rules`;
  const first = r.topFixes[0]?.title ?? r.signals.find((x) => x.id === r.overall.worstSignal)?.title;
  return first ? `${r.overall.verdict}: fix ${first.toLowerCase()} first` : verdictLine(r);
}

/** The text a reader copies to post with the share card. Only what they ticked. */
export function postText(r: ChannelReport, opts: { name: boolean; read: boolean; fixing: boolean }): string {
  const s = r.summary;
  const lines = [`${opts.name ? r.channel.title : "My channel"}: ${verdictLine(r)}.`];
  if (opts.read) lines.push(`Checked ${s.read.videosChecked} videos${s.read.transcripts ? `, ${s.read.transcripts} scripts` : ""}${s.read.comments ? `, ${s.read.comments} viewer comments` : ""}.`);
  if (opts.fixing && r.topFixes.length) lines.push(`Fixing next: ${r.topFixes.map((f) => f.title.toLowerCase()).join(", ")}.`);
  lines.push("Checked with Unslop, open source, run on my own computer. Not YouTube data, not affiliated with YouTube. github.com/nhule9279/unslop-channel");
  return lines.join("\n");
}

function evidenceHtml(e: Evidence, thumbs: Record<string, string>): string {
  const url = videoUrl(e.ref);
  const thumb = thumbs[e.ref];
  // A pair of videos ("id + id", as script repetition reports them) shows both thumbnails, one over the other.
  const pair = e.ref.split(" + ").map((id) => thumbs[id]);
  const pic = thumb
    ? `<img src="${esc(thumb)}" alt="" width="96" height="54">`
    : pair.length === 2 && pair[0] && pair[1]
      ? `<span class="pair" aria-hidden="true"><img src="${esc(pair[0])}" alt=""><img src="${esc(pair[1])}" alt=""></span>`
      : `<span class="ph" aria-hidden="true"></span>`;
  const body = `${pic}<span>${esc(e.label)}${e.detail ? `<small>${esc(e.detail)}</small>` : ""}</span>`;
  return url ? `<a class="vid" href="${esc(url)}" target="_blank" rel="noopener">${body}</a>` : `<span class="vid">${body}</span>`;
}

export const REPORT_CSS = `:root{color-scheme:light dark;--bg:light-dark(#fff,#0b0b0b);--ink:light-dark(#111,#f2f2f2);--mut:light-dark(#5c5c5c,#a8a8a8);--line:light-dark(#e3e3e3,#262626);--soft:light-dark(#f5f5f5,#161616)}
body{--field:#d9d9d9;--fieldink:#1a1a1a}
body[data-v=pass]{--field:#b8f5d0;--fieldink:#0a2a18}
body[data-v=review]{--field:#ffd27a;--fieldink:#3a2600}
body[data-v=fail]{--field:#ff9a8a;--fieldink:#3a0a04}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-x:clip}
h1,h2,h3{letter-spacing:-.02em;line-height:1.1}
h2{font-size:clamp(24px,3vw,30px);margin:0 0 6px}
.wrap{max-width:1180px;margin:0 auto;padding:0 max(4vw,16px)}
.top{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,6fr);border-bottom:1px solid var(--line)}
.field{background:var(--field);color:var(--fieldink);padding:clamp(24px,4vw,48px) max(4vw,16px);display:flex;flex-direction:column;gap:12px}
.ch{font-weight:600;font-size:17px}.ch small{display:block;font-weight:400;opacity:.8;font-size:14px}
h1{font-size:clamp(32px,4.2vw,48px);margin:4px 0 0;text-wrap:balance}
.count{display:flex;align-items:baseline;gap:10px;margin-top:auto}
.count b{font-size:clamp(64px,9vw,110px);line-height:.9;font-weight:800;letter-spacing:-.03em}
.count span{font-size:14px;max-width:16em;line-height:1.35}
.rules{padding:clamp(24px,4vw,48px) max(4vw,16px)}
.rules h3{font-size:19px;margin:0 0 10px}
.row{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,11em);gap:12px;align-items:center;padding:7px 0;border-top:1px solid var(--line)}
.lab{font-size:15px;line-height:1.3}.lab small{display:block;color:var(--mut);font-size:13px}
.chip{font-size:13px;font-weight:600;padding:3px 10px;border-radius:12px;white-space:nowrap;justify-self:start}
.chip.p{background:var(--soft)}.chip.s{background:#ffd9d2;color:#6b1306}.chip.f{background:#ffeab8;color:#4a3000}.chip.i{color:var(--mut);border:1px solid var(--line)}
.cal{font-size:13px;color:var(--mut);text-align:right}.cal.b{color:var(--ink);font-weight:600}
.read{display:grid;grid-template-columns:repeat(auto-fit,minmax(9em,1fr));border-bottom:1px solid var(--line)}
.read div{padding:16px max(2vw,16px);border-right:1px solid var(--line)}
.read b{display:block;font-size:clamp(26px,3vw,34px);line-height:1.1}
.read span{font-size:14px;color:var(--mut)}
.band{padding-block:clamp(28px,4vw,52px);border-top:1px solid var(--line)}
.band:first-of-type{border-top:0}
.lead{color:var(--mut);margin:0 0 18px;max-width:64ch}
.fixes{display:grid;gap:14px}
.fix{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 14px;border:1px solid var(--line);border-radius:10px;padding:18px}
.fix input{width:22px;height:22px;margin-top:3px}
.fix h3{margin:0;font-size:19px;cursor:pointer}
.fix h3 em{font-style:normal;font-size:13px;font-weight:600;padding:2px 8px;border-radius:10px;background:var(--field);color:var(--fieldink);vertical-align:2px;white-space:nowrap}
.fix p,.fix .vids{grid-column:2}.fix p{margin:4px 0 8px}
.fix.done{opacity:.55}.fix.done h3{text-decoration:line-through}
.vids{display:flex;flex-wrap:wrap;gap:8px}
.vid{display:grid;grid-template-columns:96px minmax(0,1fr);gap:10px;align-items:center;flex:1 1 16em;color:inherit;text-decoration:none;border-radius:8px;padding:4px;font-size:14px;line-height:1.3}
a.vid:hover{background:var(--soft)}
.vid img,.vid .ph{width:96px;height:54px;border-radius:5px;object-fit:cover;display:block;background:var(--soft)}
.vid .pair{position:relative;width:96px;height:54px;flex:none}.vid .pair img{position:absolute;width:68px;height:38px;box-shadow:0 0 0 2px #fff}.vid .pair img+img{right:0;bottom:0}
.vid small{display:block;color:var(--mut);font-size:13px}
.calm{border:1px solid var(--line);border-radius:10px;padding:18px;display:grid;gap:6px}.calm b{font-size:19px}
.btn{font:inherit;font-weight:600;min-height:44px;padding:0 18px;border-radius:8px;border:1px solid var(--ink);background:var(--ink);color:var(--bg);cursor:pointer}
.btn.ghost{background:transparent;color:var(--ink)}
button:focus-visible,input:focus-visible,summary:focus-visible,a:focus-visible{outline:3px solid #3a7bff;outline-offset:2px}
.toast{font-size:14px;color:var(--mut)}
.share{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,4fr);gap:clamp(20px,3vw,36px);align-items:start}
canvas{width:100%;height:auto;border-radius:10px;box-shadow:0 0 0 1px var(--line);display:block}
fieldset{border:0;padding:0;margin:0 0 14px}legend{font-weight:600;margin-bottom:6px}
.opt{display:flex;gap:10px;align-items:center;min-height:40px;cursor:pointer}.opt input{width:20px;height:20px}
.acts{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.note{font-size:14px;color:var(--mut)}
.tbl{overflow-x:auto}
table{border-collapse:collapse;width:100%;font-size:15px}
th,td{text-align:left;vertical-align:top;padding:10px 12px 10px 0;border-top:1px solid var(--line)}
th{font-size:14px;color:var(--mut);font-weight:500}td:first-child{font-weight:600}
td small{color:var(--mut);font-size:13px}
.tag{font-size:13px;font-weight:600;white-space:nowrap}.tag.s{color:#c4321f}.tag.f{color:#9a6700}.tag.p{color:light-dark(#1a7f37,#5fd38a)}.tag.i{color:var(--mut)}
details{border-top:1px solid var(--line);margin-top:18px;padding-top:14px}summary{cursor:pointer;font-weight:600;min-height:32px}
details li{margin:6px 0;color:var(--mut);max-width:80ch}
footer{font-size:14px;color:var(--mut);padding-block:20px;border-top:1px solid var(--line)}
@media(max-width:860px){.top,.share{grid-template-columns:minmax(0,1fr)}}
@media(max-width:600px){.row{grid-template-columns:minmax(0,1fr) auto}.cal{grid-column:1/-1;text-align:left}table{font-size:14px}}
.partial{margin:0 0 12px;padding:8px 12px;border-radius:8px;background:rgba(0,0,0,.12);max-width:44ch}
@media print{.share,#copyfix{display:none}}
`;

/** Draws the 1200 x 630 share card on a canvas. Browser code, kept as text so the report and the agent view share it. */
export const CARD_JS = `const FIELD={pass:["#b8f5d0","#0a2a18"],review:["#ffd27a","#3a2600"],fail:["#ff9a8a","#3a0a04"],skipped:["#d9d9d9","#1a1a1a"]};
function wrap(ctx,text,x,y,w,lh,max){const words=text.split(" ");let line="",n=0;for(const word of words){const t=line?line+" "+word:word;if(ctx.measureText(t).width>w&&line){ctx.fillText(line,x,y+n*lh);n++;line=word;if(n===max-1){ctx.fillText(words.slice(words.indexOf(word)).join(" "),x,y+n*lh);return n+1}}else line=t}ctx.fillText(line,x,y+n*lh);return n+1}
function drawCard(c,D,opt){const ctx=c.getContext("2d"),f=FIELD[D.level]||FIELD.skipped,font="system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
ctx.fillStyle="#fff";ctx.fillRect(0,0,1200,630);ctx.fillStyle=f[0];ctx.fillRect(0,0,500,630);ctx.fillStyle=f[1];
ctx.font="600 30px "+font;wrap(ctx,opt("name")?D.name:"My channel",48,72,410,36,2);
ctx.font="800 50px "+font;wrap(ctx,D.headline,48,190,410,56,4);
if(D.measured){ctx.font="800 150px "+font;ctx.fillText(String(D.flagged),44,540);ctx.font="500 22px "+font;ctx.fillText("of "+D.measured+" measured rules flagged",48,580)}
ctx.fillStyle="#111";let y=80;
// The rows share what the lines under them and the footer leave free, so any number of rules fits above the footer at y=580.
const low=(opt("read")?34:0)+(opt("fix")&&D.fixing.length?68:0),n=Math.max(1,D.rules.length),pitch=Math.min(50,Math.floor((540-low-y)/n)),fs=Math.min(24,pitch-10);
if(opt("rules")){for(const r of D.rules){ctx.font="500 "+fs+"px "+font;ctx.fillStyle="#111";ctx.fillText(r[0],548,y);ctx.fillStyle=r[2]==="pass"?"#1a7f37":r[2]==="review"?"#9a6700":"#c4321f";ctx.font="700 "+fs+"px "+font;ctx.textAlign="right";ctx.fillText(r[1],1152,y);ctx.textAlign="left";ctx.fillStyle="#e6e6e6";ctx.fillRect(548,y+Math.round(pitch*.28),604,2);y+=pitch}}
ctx.fillStyle="#111";ctx.font="500 22px "+font;let by=Math.min(Math.max(y+10,470),550-low);
if(opt("read")){ctx.fillText("Checked "+D.read.videos+" videos"+(D.read.scripts?", "+D.read.scripts+" scripts":"")+(D.read.comments?", "+D.read.comments+" comments":""),548,by);by+=34}
if(opt("fix")&&D.fixing.length){ctx.font="600 22px "+font;by+=34*(wrap(ctx,"Fixing next: "+D.fixing.join(", "),548,by,604,30,2)-1)+34}
ctx.fillStyle="#666";ctx.font="400 18px "+font;ctx.fillText("Checked with Unslop, open source · "+D.date+" · v"+D.version,548,580);ctx.fillText("Not YouTube data. Not affiliated with YouTube.",548,606)}
`;

/** What the page script needs: the share card, the checklist, the storage key. */
export function reportData(r: ChannelReport, date: string) {
  const s = r.summary;
  return {
    name: r.channel.title,
    verdict: verdictLine(r),
    headline: headline(r),
    level: r.overall.level,
    flagged: s.rulesFlagged,
    measured: s.rulesMeasured,
    rules: r.signals.filter((x) => isMeasured(x.level)).map((x) => [x.title, RESULT[x.level][0], x.level]),
    fixing: r.topFixes.map((f) => f.title.toLowerCase()),
    fixes: r.topFixes.map((f) => `- [ ] ${f.rank}. ${f.title}: ${f.fix}\n${f.evidence.map((e) => `    - ${e.label}${videoUrl(e.ref) ? ` (${videoUrl(e.ref)})` : ""}`).join("\n")}`),
    read: { videos: s.read.videosChecked, scripts: s.read.transcripts, comments: s.read.comments },
    date,
    version: r.version,
    key: `unslop:${r.channel.id}:${date}`,
  };
}

export function renderChannelHtml(r: ChannelReport, options: HtmlOptions = {}): string {
  const thumbs = options.thumbnails ?? {};
  const date = options.date ?? today();
  const s = r.summary;
  const level = r.overall.level;
  const read = [
    [String(s.read.videosListed), "videos listed"],
    [String(s.read.videosChecked), "checked closely"],
    [String(s.read.transcripts), "scripts compared"],
    ...(s.read.comments ? [[String(s.read.comments), "viewer comments read"]] : []),
    [s.read.apiKey ? "Key" : "No key", s.read.apiKey ? "YouTube Data API" : "public pages only"],
  ];
  const rows = r.signals
    .map((x) => {
      const [label, cls] = RESULT[x.level];
      const cal = x.calibration ? CALIBRATION_LABEL[x.calibration] : "";
      return `<div class="row"><div class="lab">${esc(x.title)}<small>${esc(x.policyArea)}</small></div><span class="chip ${cls}">${label}</span><span class="cal${x.calibration === "backed" ? " b" : ""}">${esc(cal)}</span></div>`;
    })
    .join("");
  const fixes = r.topFixes.length
    ? `<h2>Fix these ${r.topFixes.length === 1 ? "first" : `${r.topFixes.length} first`}</h2><p class="lead">In this order. Each one names the videos that triggered it. Tick them off as you go: the ticks stay in this browser.</p><div class="fixes">${r.topFixes
        .map(
          (f, i) =>
            `<div class="fix"><input type="checkbox" id="fix${i}" data-fix="${i}"><label for="fix${i}"><h3>${f.rank}. ${esc(f.title)} <em>${RESULT[f.level][0]}</em></h3></label><p>${esc(f.fix)}</p><div class="vids">${f.evidence.map((e) => evidenceHtml(e, thumbs)).join("")}</div></div>`,
        )
        .join("")}</div><p><button class="btn ghost" id="copyfix" type="button">Copy checklist</button> <span class="toast" id="fixtoast" role="status"></span></p>`
    : `<h2>Nothing to fix first</h2><div class="calm"><b>${level === "skipped" ? "Too little to judge." : "Nothing needs fixing in what was measured."}</b><span>${level === "skipped" ? esc(r.overall.summary) : "Run the check again before your next batch of uploads to see whether anything changed."}</span></div>`;
  const table = r.signals
    .map((x) => `<tr><td>${esc(x.title)}</td><td><span class="tag ${RESULT[x.level][1]}">${RESULT[x.level][0]}</span>${x.calibration ? `<br><small>${esc(CALIBRATION_LABEL[x.calibration])}</small>` : ""}</td><td>${esc(x.summary)}</td></tr>`)
    .join("");
  const data = reportData(r, date);
  // Inside a <script> block only "<" can end it early, so it is escaped as <.
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Unslop check: ${esc(r.channel.title)}</title>
<style>
${REPORT_CSS}</style></head>
<body data-v="${level}">
<header class="top">
<div class="field"><div class="ch">${esc(r.channel.title)}<small>Checked ${esc(date)} with unslop-channel ${esc(r.version)}</small></div>
<h1>${esc(headline(r))}</h1>${partialHtml(r)}${level === "pass" || level === "skipped" ? `<p style="margin:0;max-width:36ch">${esc(r.overall.summary)}</p>` : ""}
${s.rulesMeasured ? `<div class="count"><b>${s.rulesFlagged}</b><span>of ${s.rulesMeasured} measured rules flagged.${s.rulesFlagged ? " Every finding below names the videos behind it." : ""}</span></div>` : ""}</div>
<div class="rules"><h3>What was checked, and how far to trust each rule</h3>${rows}</div>
</header>
<section class="read" aria-label="What was read">${read.map(([a, b]) => `<div><b>${esc(a!)}</b><span>${esc(b!)}</span></div>`).join("")}</section>
<main>
<section class="band"><div class="wrap">${fixes}</div></section>
<section class="band share-band"><div class="wrap"><h2>Share your result</h2><p class="lead">You choose what goes on the card. Nothing leaves your computer until you post it yourself.</p>
<div class="share"><canvas id="card" width="1200" height="630" aria-label="Share card preview"></canvas>
<div><fieldset><legend>Show on the card</legend>
<label class="opt"><input type="checkbox" id="o-name" checked> Channel name</label>
<label class="opt"><input type="checkbox" id="o-read" checked> What was checked</label>
<label class="opt"><input type="checkbox" id="o-rules" checked> Each rule's result</label>
<label class="opt"><input type="checkbox" id="o-fix" checked> What I'm fixing</label></fieldset>
<div class="acts"><button class="btn" id="save" type="button">Save image</button><button class="btn ghost" id="copytxt" type="button">Copy post text</button></div>
<p class="toast" id="sharetoast" role="status"></p>
<p class="note">The card always says it is not YouTube data and that Unslop is not affiliated with YouTube.</p></div></div></div></section>
<section class="band"><div class="wrap"><h2>Every rule, with what was found</h2><p class="lead">Measured by code. The same channel data always gives the same result.</p>
<div class="tbl"><table><thead><tr><th>Rule</th><th>Result</th><th>What was found</th></tr></thead><tbody>${table}</tbody></table></div>
<details><summary>How this was checked, and its limits</summary><ul>${r.limits.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></details></div></section>
</main>
<footer><div class="wrap">unslop-channel ${esc(r.version)} · Not affiliated with YouTube · Made on this computer, nothing uploaded.</div></footer>
<script type="application/json" id="data">${json}</script>
<script>
{
const D=JSON.parse(document.getElementById("data").textContent);
const $=id=>document.getElementById(id);
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){}}};
const copy=(t,el)=>{const done=()=>{el.textContent="Copied."};if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,()=>{el.textContent="Copy was blocked. Select the text by hand."});else el.textContent="Copy is not available here."};
document.querySelectorAll("[data-fix]").forEach(b=>{const k=D.key+":fix"+b.dataset.fix;b.checked=store.get(k)==="1";b.closest(".fix").classList.toggle("done",b.checked);b.addEventListener("change",()=>{store.set(k,b.checked?"1":"");b.closest(".fix").classList.toggle("done",b.checked)})});
if($("copyfix"))$("copyfix").addEventListener("click",()=>copy(D.fixes.join("\\n"),$("fixtoast")));
${CARD_JS}
const opt=k=>$("o-"+k).checked;
const draw=()=>drawCard($("card"),D,opt);
["name","read","rules","fix"].forEach(k=>$("o-"+k).addEventListener("change",draw));
$("save").addEventListener("click",()=>{try{const a=document.createElement("a");a.href=$("card").toDataURL("image/png");a.download="unslop-"+D.date+".png";document.body.appendChild(a);a.click();a.remove();$("sharetoast").textContent="Saved to your downloads."}catch(e){$("sharetoast").textContent="Saving was blocked here. Right-click the card to save it."}});
$("copytxt").addEventListener("click",()=>{const l=[(opt("name")?D.name:"My channel")+": "+D.verdict+"."];if(opt("read"))l.push("Checked "+D.read.videos+" videos"+(D.read.scripts?", "+D.read.scripts+" scripts":"")+(D.read.comments?", "+D.read.comments+" viewer comments":"")+".");if(opt("fix")&&D.fixing.length)l.push("Fixing next: "+D.fixing.join(", ")+".");l.push("Checked with Unslop, open source, run on my own computer. Not YouTube data, not affiliated with YouTube. github.com/nhule9279/unslop-channel");copy(l.join("\\n"),$("sharetoast"))});
draw();
}
</script>
</body></html>
`;
}

/**
 * The compact report shown inline in an agent (MCP Apps): the verdict field, one row per rule,
 * the fixes with their videos, and the actions. Same wording and data as the full report.
 */
export function renderChannelFragment(r: ChannelReport, options: HtmlOptions = {}): string {
  const thumbs = options.thumbnails ?? {};
  const s = r.summary;
  const rows = r.signals
    .filter((x) => x.level !== "skipped")
    .map((x) => {
      const [label, cls] = RESULT[x.level];
      return `<div class="row"><div class="lab">${esc(x.title)}</div><span class="chip ${cls}">${label}</span><span class="cal${x.calibration === "backed" ? " b" : ""}">${esc(x.calibration ? CALIBRATION_LABEL[x.calibration] : "")}</span></div>`;
    })
    .join("");
  const fixes = r.topFixes.length
    ? `<ol class="mfix">${r.topFixes.map((f) => `<li><b>${esc(f.title)}</b> <em class="chip ${RESULT[f.level][1]}">${RESULT[f.level][0]}</em><p>${esc(f.fix)}</p><div class="vids">${f.evidence.slice(0, 2).map((e) => evidenceHtml(e, thumbs)).join("")}</div></li>`).join("")}</ol>`
    : `<p class="mcalm">Nothing needs fixing in what was measured. That is not a guarantee of monetization.</p>`;
  return `<div class="mtop"><div class="field"><div class="ch">${esc(r.channel.title)}</div><h1>${esc(headline(r))}</h1>${partialHtml(r)}${s.rulesMeasured ? `<div class="count"><b>${s.rulesFlagged}</b><span>of ${s.rulesMeasured} measured rules flagged</span></div>` : ""}</div><div class="rules">${rows}</div></div>
<div class="mbody">${fixes}<div class="acts"><button class="btn" id="open" type="button">Open full report</button><button class="btn ghost" id="save" type="button">Save share card</button>${r.topFixes.length ? `<button class="btn ghost" id="copyfix" type="button">Copy checklist</button>` : ""}<span class="toast" id="toast" role="status"></span></div>
<p class="note">Runs on your computer. Not YouTube data. Not affiliated with YouTube.</p></div>`;
}

/** Extra rules for the compact inline view. */
export const FRAGMENT_CSS = `.mtop{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr)}
.partial{margin:0 0 12px;padding:8px 12px;border-radius:8px;background:rgba(0,0,0,.12)}
.mtop .field{padding:20px}.mtop .rules{padding-right:20px}.mtop h1{font-size:26px}.mtop .count b{font-size:56px}.mtop .rules{padding:10px 18px}.mtop .row{padding:5px 0}
.mbody{padding:16px 20px}.mfix{margin:0 0 14px;padding-left:20px}.mfix li{margin:0 0 12px}.mfix p{margin:4px 0 6px}.mfix em{font-style:normal}
.mcalm{margin:0 0 14px;font-weight:600}
@media(max-width:600px){.mtop{grid-template-columns:minmax(0,1fr)}}`;
