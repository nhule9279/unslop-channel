# Unslop: AI Channel Check

[Tiếng Việt](docs/readme/README.vi.md)

[![npm version](https://img.shields.io/npm/v/unslop-channel?style=flat-square)](https://www.npmjs.com/package/unslop-channel) [![npm downloads](https://img.shields.io/npm/dm/unslop-channel?style=flat-square)](https://www.npmjs.com/package/unslop-channel) [![CI](https://img.shields.io/github/actions/workflow/status/udify-hq/unslop-channel/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/udify-hq/unslop-channel/actions/workflows/ci.yml) [![license](https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square)](LICENSE) [![unslop-channel MCP server – quality and maintenance score on Glama](https://glama.ai/mcp/servers/udify-hq/unslop-channel/badges/score.svg)](https://glama.ai/mcp/servers/udify-hq/unslop-channel)

**Catch what would get a faceless or AI-assisted YouTube channel demonetized, before you publish.**

[![Two Unslop HTML reports for fictional channels, side by side: on the left, Needs fixing · 1 high risk, 3 low risk, Fix first: mass-production patterns, 4 of 5 measured rules flagged, with the first fix and the videos behind it; on the right, No flags on 5 measured rules, nothing to fix first. Each lists every rule with how far calibration backs it](https://raw.githubusercontent.com/udify-hq/unslop-channel/main/assets/hero.png)](#what-you-get)

For faceless channels, AI avatar channels, and on-camera creators who use AI for scripts, visuals or voice. YouTube does not ban faceless channels, AI voices, AI visuals or AI avatars. It refuses to monetize channels whose videos are interchangeable, lean on a repeated formula, or reuse material without adding anything. Unslop checks your channel and each video draft against those published policies, and tells you the three things to fix first, with the evidence.

- **Free, and runs on your machine.** No account, no paid data provider, no telemetry.
- **No API key needed.** A free YouTube Data API key is optional and unlocks the full channel.
- **Results are computed by code.** The same input always gives the same result. Your AI agent explains it; it does not make it up. There is no score out of 100: each flag names its videos and says how far calibration backs it.
- **Works in any agent.** One engine behind a CLI, an MCP server and standard `SKILL.md` skills for Claude Code, Codex, Grok and others.
- **Also in the browser.** Chrome, Edge and Firefox, installed by hand from a zip. See [Browser extension](#browser-extension).
- **Checked on real channels.** 10 so far, on top of a golden set built from YouTube's own allowed and not-allowed examples.

```bash
npx unslop-channel check @yourchannel
```

## What you get

A one-page report. This one is for a fictional channel that reuses one outline and swaps the planet:

```text
# Unslop channel check: Cosmic Countdown (fictional example)

Needs fixing · 1 high risk, 3 low risk · 4 of 5 measured rules flagged · 12 videos, 12 transcripts

Fix first: Mass-production patterns

## Fix these first

1. Mass-production patterns (High risk, measured): Space uploads out ...
   - "Top 7 Facts About Venus ..." (published 4 min after "Top 10 Facts About Mars ...")
2. Script repetition (Low risk, measured): 12 of 12 scripts read like another one with
   the subject swapped. Write each script from its own research instead
   of filling a fixed outline. Start with the pairs listed as evidence.
   - "Top 7 Facts About Venus ..." and "Top 10 Facts About Mars ..."
     (100% of masked 5-word sequences are shared)
3. Title templating (Low risk, measured): 12 of 12 recent titles share one template. Give each video its own question or claim ...
```

In a terminal, `npx unslop-channel check @yourchannel` writes this report as one HTML file in the current folder and opens it in your browser: the verdict, the fixes as a checklist with the videos behind each, every check with its status in plain words, and a share card you fill yourself (channel name, what was checked, each rule, what you are fixing). Nothing is uploaded; the file opens offline. `--no-open` skips opening it; `--format md|json` or `--out` keeps the old behaviour for scripts and agents, except that `--format html --out file` in a terminal also opens the file (`--no-open` stops that). Nothing opens when the output goes to a pipe. `--deep` reads the transcript of every closely checked video instead of about 12, for about a minute more.

The report is also in Vietnamese: `--lang vi` (or `lang: vi` in `unslop.config.yaml`, or `lang` on the MCP tools). Only the words change; the result is the same. The HTML report holds both languages with an EN | VI switch at the top, and `--lang` picks the one shown first. JSON keeps its English field names and values.

Try it yourself, offline:

```bash
npx unslop-channel check --from examples/channels/templated-channel.json
npx unslop-channel check --from examples/channels/original-channel.json
```

## The six YouTube policies it checks

YouTube names the reasons a channel loses monetization. Unslop checks your channel and drafts against each one.

| YouTube policy | Fine | Not fine | What Unslop does |
|---|---|---|---|
| [**Generic or Repetitive Content**](https://support.google.com/youtube/answer/1311392) | A shared intro and outro; a series or review channel where each video has its own focus | Near-identical videos, one story template over and over, mass-produced AI content from generic templates | Measures script repetition, title templates and batch uploads across your channel |
| [**Reused content**](https://support.google.com/youtube/answer/1311392) | Reviews, reactions and re-edited footage with your commentary | Clip compilations with little narration, reading out someone else's article, near-verbatim re-uploads. Applies even with permission | Measures the share of outside footage you did not transform, and text read verbatim from a source |
| [**Unsatisfying or Off-putting Content**](https://support.google.com/youtube/answer/1311392) | Using AI to illustrate a story you invented | Manipulative emotional formulas, shock-value AI clips, realistic fake footage of real people or disasters | Checks the pitch for a real angle and that the video delivers what the title promises; reviewer rubric for shock formulas |
| [**AI Personas Related to Sensitive Topics**](https://support.google.com/youtube/answer/1311392) | An AI avatar hosting cooking or history videos | An AI "doctor", "lawyer" or "financial advisor" posing as a real expert | Flags expert claims on health, legal, financial and political topics |
| [**AI Disclosure**](https://support.google.com/youtube/answer/14328491) | Stylized animation; AI help with scripts, titles and thumbnails | Undisclosed realistic synthetic content; a real person made to say what they did not | Blocks a cut with undisclosed realistic content, a cloned voice or an avatar of a real person without permission |
| [**Spam**](https://support.google.com/youtube/answer/2801973) | Regular uploads you made yourself | Mass automated production, scraped content, evading detection, deceptive clickbait | Flags burst uploads and many uploads in one day (boilerplate descriptions are a note only); never suggests a way to evade detection |

YouTube publishes no numbers for any of these: no similarity percentage, no video count, no upload limit. Unslop's thresholds are its own, are open, and are labelled as estimates. The full map with sources is in [docs/policy-map.md](docs/policy-map.md).

## Two things it does

### 1. Channel check

*"Is this channel at risk of losing monetization?"*

```bash
npx unslop-channel check @handle                      # whole upload history, no key
npx unslop-channel check https://youtu.be/VIDEO_ID    # a video link works too
npx unslop-channel check @handle --feed-only          # newest ~15 videos, fewest requests
YOUTUBE_API_KEY=... npx unslop-channel check @handle  # video list from the official API
npx unslop-channel check @handle --transcripts ./transcripts --format html --out report.html
```

Transcripts need no setup. Your own files always win. For the rest, Unslop picks about 12 videos spread over the channel's whole history and reads their public captions: directly where YouTube still serves them, otherwise from the "Show transcript" panel of the public video page, opened in the Chrome already installed on your machine, hidden, with a temporary profile that is deleted afterwards. Add `--show-browser` to watch it, `--no-browser` or `--no-transcripts` to turn it off. When no transcript can be read, the script line says "Not measured" and why. It is never reported as "No flags".

| Signal | Policy area | Type |
|---|---|---|
| Title templating | Generic or Repetitive Content | measured |
| Look-alike thumbnails: one layout reused across videos | Generic or Repetitive Content | measured |
| Reused footage: the same shots in several videos, measured on preview frames | Reused Content, Generic or Repetitive Content | measured |
| Script repetition: on your transcripts, or on public captions of about 12 videos spread over the history | Generic or Repetitive Content | measured |
| Mass-production patterns: upload bursts, many uploads in one day (daily batches and boilerplate descriptions are notes) | Generic or Repetitive Content, Spam policy | measured |
| Expert persona on health, legal, financial or political topics | AI Personas Related to Sensitive Topics | hard rule |
| Viewer complaints in public comments (lowest weight) | What viewers say, not a policy test | measured |
| Signs of real human work: cited sources, corrections, About page. The report names the channel's genre (factual, story, music) and only asks factual channels for sources | Bonus; a note on factual channels without sources, never scored down | measured |

You can paste an `@handle`, a channel ID (`UC...`), any channel URL, or a link to one of the channel's videos.

Results lead with counts ("9 of 12 recent titles share one template") and a result: **No flags**, **Needs fixing** or **Not enough data**. Each rule that fired is **High risk** or **Low risk**, and the headline counts them ("Needs fixing · 1 high risk, 2 low risk"). Low risk still needs fixing: it says how much evidence and calibration back the finding, not that it can be ignored. Only calibrated rules checked by code can be high risk. There is no score: on 59 popularity-matched pairs of demonetized and monetized channels a single 0-100 number did not tell them apart, so the report leads with what was found and what to fix. The result is set by the most serious flag, not an average, because one policy area is enough to lose monetization. Every rule says how far calibration backs it: **Backed by calibration** (mass-production today), **Early signal** (look-alike thumbnails), **Policy rule** (expert persona), **Not calibrated yet** (the others), or **Being calibrated** (still frames, reported only). The Markdown and JSON reports print this label; the HTML report and the browser extension instead show one status per check ("Low risk · Worth fixing") and add "This check is new and may be wrong" only to a flag from a rule calibration does not back yet. A weak signal standing alone (titles, thumbnails, reused footage, viewer complaints) is shown as a note and does not set the result: it counts when the scripts repeat too, or when two weak signals are flagged together. A channel with fewer than 5 videos gets "Not enough data", never "No flags", and so does a clean result when fewer than two transcripts were read, because script repetition, the strongest signal, could not be compared.

YouTube says its reviewers may focus on a channel's newest and most viewed videos, so that is the sample Unslop takes. When a channel has at least 5 Shorts (3 minutes or less) and 5 long videos, each format is sampled and checked apart (its 15 newest plus 5 most viewed), so a Short is never compared with a long video and daily Shorts do not crowd the long videos out. Each finding then says which format it is about, and the more serious of the two sets the result. Upload timing and sources are still checked across the whole channel. See [docs/policy-map.md](docs/policy-map.md) for how every check maps to a published policy, and for what is not known.

### 2. Video gate

*"Is this video original enough to make?"* Point `check` at whatever exists. Nothing to fill in, and it never asks a question:

```bash
npx unslop-channel check drafts/my-video                 # a folder with the script
npx unslop-channel check my-script.docx                  # .md, .txt, .docx, .srt or .vtt
npx unslop-channel check https://youtu.be/<unlisted-id>  # an unlisted upload, compared with your channel
```

The first line says which check ran and why (`Draft check: drafts/my-video is a folder`); `--draft` or a bare `--channel` forces it (`--channel` followed by an @handle or a channel link names the channel to compare a draft with instead). A Google Doc works once downloaded as `.docx`. Local files are read in place and never sent anywhere.

The title comes from the script's first heading or line (`--title` changes it), and links in the script become its source list. Each stage runs when there is enough to check, and the others say **Not checked** and what would let them run:

| Stage | Runs when | High risk when |
|---|---|---|
| Idea | you give `--idea` or `--vs <competing video>` (or a `pitch.yaml`) | never on missing input; a vague idea or advantage is Low risk |
| Script | there is a script | it reads a quoted source out word for word, or poses as a doctor or lawyer. An earlier script with the subject swapped (`--previous scripts/`, or the channel's own videos for an unlisted link) is Low risk until calibration backs it |
| Cut | you state facts about the video (or a `manifest.yaml`) | a real person's voice or face is cloned without permission, outside material has no license, or realistic synthetic content is not disclosed |

Name your channel (`--channel @handle`, or `channel.handle` in `unslop.config.yaml`) and a local draft is also compared with your recent videos: the same outline with the subject swapped is Low risk, never High risk until calibration backs it. The script is checked against its title too: a "Top 10" title over seven numbered items, or a title naming something the script never mentions, is Low risk. With a script, the draft is also compared with competing videos on the same topic: the `--vs` links you give, or else the top long videos from other channels that YouTube's public search page shows for the title (`--no-search` or `fetch.search: false` turns this off). A script that reads a competitor's narration word for word is Low risk. Passages in quotation marks, or on lines that start with `Quote:` or `>`, are left out while they stay under 40% of the script; above that nothing is left out. The search sends the draft's title (taken from the script if you did not give one) to YouTube from your machine, so an unannounced working title leaves your machine; use `--no-search` or `--vs` if that matters. It is one public page request of the same kind as the no-key channel reads: paced, waited out only on a "too many requests" answer, and named in the report's limits. If the draft is already published on your channel and you pass `--channel`, that published video is not left out of the outline comparison. A separate **Ads on this video** section says whether the draft is likely to get limited ads under YouTube's advertiser-friendly guidelines (English only for now). It is a word and topic check, not a prediction, and it never changes the result.

What the tool cannot know (an AI voice clone, a real person's face on an avatar, outside footage, the synthetic content label, missing sources) is listed as **notes**: what applies if it is true. A note never changes the result. State a fact to hide its note and let the rules check it: `--voice human|ai|cloned`, `--presenter none|self|ai-avatar|real-person`, `--footage none|stock|third-party`, `--ai-label on|off`, or the same keys under `draft:` in `unslop.config.yaml` for the whole channel.

In a terminal the report opens as a page: your script with its times, the passages also found in an earlier script, figures without a source and stock phrases marked where they are, what is your own, and up to three fixes, each with its time and the earlier video it matches. Check the same draft again after editing and the page opens with what changed since the first check (kept on this computer without the script text; `--fresh` starts over, `--no-cache` keeps nothing). Through an agent, the agent also answers the 10 questions for a reviewer; its answers are labelled and never change the result.

The result is **No flags**, **Needs fixing** or **Not enough data**, with each finding marked **High risk** or **Low risk**. With `--exit-code` the command exits with 0 for No flags or Not enough data, 1 when it needs fixing with low risk only and 2 when any finding is high risk, so it also works in CI. Without that flag a finished run always exits 0, and 3 means the run itself failed. There is no "pass": "No flags" means none of the checked rules fired, which is not a guarantee. The one-stage commands from earlier versions (`init`, then `check pitch|script|cut <folder>` with `pitch.yaml`, `sources.csv` and `manifest.yaml`) still work and still block on missing input, for CI that relies on it.

## Why you can trust the result

**Only what code measures.** Anything that can be counted is counted by code, and the channel check reports nothing else. Questions that need a reviewer ("does this video add anything new?") are planned for the hosted version. The video gate still lists its own judgment items for the draft's reviewer, shown apart from measured checks.

**Built to avoid false alarms.** Surface patterns are easy to misread, so:

- A channel where most titles start with "Why" passes. A shared frame made only of function words is not a template; one question per video is what the policy allows.
- Repeated titles alone are only a flag. They count against you only when the scripts behind them repeat too, and they are cleared when the scripts differ.
- Look-alike thumbnails are only a flag too, never High risk, and they are cleared the same way. The same font, colours and logo on a different picture each time is branding and passes: only thumbnails that are nearly the same picture are grouped.
- A shared intro and outro is ignored.
- Uniform video length is reported and never scored.
- Signing every title with your channel name is branding, not a template.
- A link only counts as a source when it points to an outside reference for that video. Shop, social and "watch next" links, your own site, and the same link pasted under every video do not earn credit.
- Licensed stock footage with your own narration over it is not counted as reused.
- An AI voice, AI visuals or an AI avatar presenter is not a flag. Unslop is not an AI detector; the policies are about the content, not the tool.
- Only rules checked by code can fail a channel or block a draft. In a draft check, answers to the reviewer questions (yours, a reviewer's or an agent's) are shown beside the result and never change it. In the one-stage commands (`check pitch|script|cut`) a judgment can raise a warning, never a block.

Every one of these has a test with fictional data in `test/`.

**Tested against YouTube's own examples.** [`golden/`](golden/) holds one fictional case for each example YouTube publishes as allowed (the same intro and outro, a series with recurring characters, a product review channel, clips in a critical review, AI used to visualize your own story, and more). Every one must come back with no flags, or the build fails. The published not-allowed examples that code can check, such as an AI "doctor", must be flagged.

**Checked on real channels.** Unslop has been run on 10 real channels so far: 9 public AI channels across three styles (AI avatar presenters, AI-generated video, and stock or reused footage) and 1 of our own. The check of version 0.1.1 turned up no new false positives. The thumbnail check in version 0.2.0 was tried on 54 more public channels, AI-made and on-camera: none reached the flag, the largest group of look-alike thumbnails was 5 of 15, and an on-camera channel that uses one brand layout for every thumbnail stayed at 3 of 15. The channels are not named here, because a report is for the channel's owner and not a public verdict on someone else's work.

**It tells you when nothing is wrong.** If no rule fires, the report says "No flags" and stops. It does not invent fixes to look useful.

**It quotes, it does not guess.** Every finding names the videos, titles or lines it counted. It never guesses whether AI made something.

**Open thresholds.** `npx unslop-channel explain` prints how each signal is computed, its thresholds and its known false positives. Override any of them per channel in `unslop.config.yaml`.

**Honest about the evidence.** YouTube publishes no numeric thresholds, so every threshold here is our own and is labelled that way. `explain` also states how strong the basis in published policy is for each signal: strong for script repetition, weak for title patterns.

**Honest about limits.** The report says "alignment with the published policy". It never says "safe" or "probability of demonetization". Only YouTube decides monetization, and "No flags" is not a guarantee.

## Use it from your agent

The skills contain the procedure; the engine does the scoring.

The quickest way is to paste this into your agent and let it do the install:

```text
Install the channel-check and video-gate skills from https://github.com/udify-hq/unslop-channel, then check my channel @yourchannel.
```

<details>
<summary><strong>Claude Code</strong></summary>

```text
/plugin marketplace add udify-hq/unslop-channel
/plugin install unslop-channel@unslop
```

Installs the `channel-check` and `video-gate` skills and the MCP server.

</details>

<details>
<summary><strong>Codex, Grok, Cursor, Gemini CLI and other agents that read Agent Skills</strong></summary>

```bash
npx skills@latest add udify-hq/unslop-channel
```

The skills call the CLI through `npx`, so nothing else is needed.

Each skill is a plain folder with a `SKILL.md`, so copying also works. Grok Build, for example, reads `~/.grok/skills/` and `~/.agents/skills/`:

```bash
git clone https://github.com/udify-hq/unslop-channel && cp -r unslop-channel/skills/* ~/.agents/skills/
```

</details>

<details>
<summary><strong>Any MCP client</strong></summary>

```json
{
  "mcpServers": {
    "unslop-channel": { "command": "npx", "args": ["-y", "unslop-channel", "mcp"] }
  }
}
```

Tools: `audit_channel`, `check_video_draft`, `compare_scripts`, `explain_signal`. All read-only.

The server is listed on [Glama](https://glama.ai/mcp/servers/udify-hq/unslop-channel), where you can browse its tools and its quality score before installing, and on the official MCP Registry as `io.github.udify-hq/unslop-channel`.

</details>

Then ask: *"Check my channel @handle"* or *"Check my draft in drafts/my-video"*.

To make your agent run the gate without being asked, paste [examples/AGENTS-snippet.md](examples/AGENTS-snippet.md) into your production repo.

## Browser extension

![The Unslop side panel open next to a fictional channel page: Needs fixing, 4 of 5 measured rules flagged, 1 high risk and 3 low risk, Fix first: Mass-production patterns, then the first rules with their results](https://raw.githubusercontent.com/udify-hq/unslop-channel/main/assets/extension-panel.png)

The same check, in Chrome, Edge and Firefox, when you do not want a terminal. A toolbar button opens a side panel (a sidebar in Firefox). On a YouTube channel or video page, **Check this channel** runs the check in your browser. The report matches the CLI for the same data. The extension does not post, like, comment or sign in, and the requests it sends itself omit cookies. To read transcripts, it opens each sampled video (about 12) in a background tab, muted and paused, one at a time, and reads the page's own "Show transcript" panel; the tab closes when done. Firefox does not draw a page in a background tab, so there each video opens in a small muted window that does not take focus, for about 10 seconds, and the panel says so before the check. That tab or window is a normal one: it uses your YouTube session if you are signed in, and may add the videos to your watch history or count a view, as when you open them yourself. Script repetition is Low risk at most, as in the CLI, until calibration backs it.

Nothing is uploaded. There is no account and no telemetry. An optional YouTube Data API key can be saved on the extension's options page. It stays in the extension's local storage and is sent only to the official API, the same way as `YOUTUBE_API_KEY` for the CLI. Leave it empty and the extension reads public pages. YouTube refuses its "next page" requests (the whole upload history and comments) when they come from an extension page, so the extension sends those few requests from a youtube.com tab you have open, through a small script on youtube.com pages: same requests, YouTube's own origin, no cookies, no header changed. If no youtube.com tab is open, or the tab was open before you installed or updated the extension, the report says so and asks you to open or reload one. **Clear data** deletes the key, the saved report and the cache. The result can be shown in English or Vietnamese (**EN | VI**). **Open full report** opens the HTML report in a new tab (in Firefox it is saved as an .html file to open). The **.md** and **.json** buttons at the bottom of the panel save the report in the same two formats as the CLI.

![Three side panels: Needs fixing on a fictional templated channel, No flags on a fictional original channel, and the same Needs fixing result in dark mode](https://raw.githubusercontent.com/udify-hq/unslop-channel/main/assets/extension-states.png)

There is no store listing. The two zips are attached to the [GitHub release](https://github.com/udify-hq/unslop-channel/releases) when a version is published. You can also build the same folders yourself:

```bash
npm run build:extension
```

That writes `dist-extension/chromium/` (Chrome and Edge), `dist-extension/firefox/` (Firefox), and the two zips next to them: `unslop-channel-chromium.zip` and `unslop-channel-firefox.zip`. Each zip has `manifest.json` at its root. Building the zips needs `python3` and its standard-library `zipfile` module. The unpacked folders are written before that zip step.

### Chrome and Edge

1. Download `unslop-channel-chromium.zip` from the GitHub release, or use the `dist-extension/chromium/` folder from the build.
2. Unzip it. `manifest.json` is in that folder, not inside another folder.
3. Open `chrome://extensions` in Chrome, or `edge://extensions` in Edge.
4. Turn on **Developer mode**. Chrome and Edge warn that an extension loaded this way is not from the Chrome Web Store or Edge Add-ons, and that a developer-mode extension can be harmful. That warning is expected for a manual install. Unslop asks to read YouTube, YouTube's image host and, when you set a key, `www.googleapis.com`, plus the extension's own storage.
5. Click **Load unpacked** and choose the unzipped folder.
6. Open a YouTube channel or video page and click the Unslop button. The side panel opens.

### Firefox

1. Download `unslop-channel-firefox.zip` from the GitHub release, or use the `dist-extension/firefox/` folder from the build.
2. Unzip it if you want the folder. Firefox can also load the zip itself.
3. Open `about:debugging#/runtime/this-firefox`.
4. Click **Load Temporary Add-on** and choose `manifest.json` in the unzipped folder, or choose the zip.
5. Open a YouTube channel or video page and open the Unslop sidebar from the toolbar button or the sidebar menu.

A temporary Firefox add-on is removed when Firefox restarts. Load it again after a restart. That is how a temporary add-on works.

Firefox does not grant site access at install. Before the first check, open the Add-ons Manager (`about:addons`), select Unslop, open **Permissions**, and allow `www.youtube.com`, `youtu.be`, `i.ytimg.com` and `www.googleapis.com`. Until those are allowed, **Check this channel** cannot read the channel.

## Your data

- Everything runs locally. Nothing is uploaded, and there is no telemetry.
- Without a key, network requests go only to `youtube.com` and to YouTube's image host `i.ytimg.com`. From `youtube.com`: the channel's public feed, its public uploads playlist page (the whole upload history), and, for the sampled videos only (20 newest plus 10 most viewed by default, plus 15 newest and 5 most viewed of each format when Shorts and long videos are checked apart), the public video page and the first page of its comments. From `i.ytimg.com`: each video's public thumbnail, and for the sampled videos the small preview frames YouTube shows over the progress bar. Pictures are reduced to 64-bit hashes in memory and are not saved. No video or audio is downloaded and comment authors are not read.
- Transcripts: for about 12 videos spread over the history, Unslop reads the public caption text. When YouTube serves captions to browsers only, it starts the Google Chrome installed on your machine, hidden, with a new temporary profile, opens the public video page on `youtube.com`, presses the page's own "Show transcript" button and reads the text. Your own Chrome profile, tabs, cookies and accounts are never opened, nothing is signed in, and the temporary profile is deleted when the run ends. Unslop does not forge a verification token, use a proxy or pretend to be another app. If Chrome is not installed or YouTube asks for a check, the report says the scripts were not measured; `--show-browser` opens the window so that you can answer the check yourself.
- Fetched transcripts are kept as text files, the 64-bit hashes of preview frames as small JSON files (never the pictures), the upload list (ids, titles, lengths, rounded views; reused for up to 7 days) as one JSON file per channel, and the text of the first page of comments of videos older than 14 days (no names; reused for up to 3 days), in a cache folder on your machine (`~/.cache/unslop-channel`, or `UNSLOP_CACHE_DIR`) so that the next run only reads new videos. Delete the folder at any time, or pass `--no-cache`.
- Apart from the feed, these page reads are outside the official API. They are paced one at a time (0.5 s apart; `--pace 2` suits a batch of many channels). When YouTube answers "too many requests" (HTTP 429), Unslop waits and asks again, at most 3 more times per request and 5 minutes per run, and the report says how long it waited. Every other refusal, a bot check included, is never retried: the read stops at the first one, and the report states it. Turn them off with `--no-history`, `--no-frames`, `--no-comments`, `--no-transcripts` (or only the Chrome route with `--no-browser`), or all at once with `--feed-only`, or for good with `fetch:` in `unslop.config.yaml`.
- A saved snapshot (`snapshot` command) holds the frame hashes, the comment text and the transcripts that were read. For an `@handle` or a video link, one extra request reads that public page to find the channel ID; a channel ID needs no lookup. This page read is outside the official API. If that matters to you, pass the channel ID or set an API key.
- With `YOUTUBE_API_KEY`, the video list comes from the official YouTube Data API on `googleapis.com`. Thumbnails, preview frames and comments are read as above unless turned off. The key is read from the environment and never written to disk. Run `npx unslop-channel setup` for a step-by-step guide to a free key.
- The gate reads local files and needs no network at all.
- The browser extension keeps its optional API key, the last report and its cache in the extension's local storage. Clear data empties that storage. Nothing from it is uploaded.
- Read-only: Unslop never posts, edits or changes anything on a channel.

## What it will not do

- Generate videos, scripts, voices or thumbnails.
- "Humanize" a script to slip past AI detectors. Every suggested fix adds real value: a source, a new angle, original footage, an honest disclosure.
- Download video or audio, sign in to an account, forge a verification token, rotate proxies or pose as another app. Captions are read the way a viewer reads them: from the public page, in a real browser on your machine. When that is refused, Unslop stops and says so.
- Predict revenue, RPM or virality.

## How it is built

```text
ingest  ->  checks  ->  result  ->  report
```

- `src/ingest/` reads a channel (public feed and pages, Data API, or a JSON snapshot) and draft files.
- `src/checks/` and `src/gate/` are small pure functions: data in, result and evidence out. No network, no model.
- `src/channel.ts` and `src/gate/index.ts` combine them: worst signal wins (a lone title or thumbnail flag is only a note), top three fixes ranked.
- `src/report.ts` renders Markdown, JSON or a self-contained HTML page.
- `src/cli.ts` and `src/mcp.ts` are thin shells over the same functions.
- `skills/` holds the two `SKILL.md` workflows and the video gate's judgment rubric.

```bash
git clone https://github.com/udify-hq/unslop-channel && cd unslop-channel
npm install
npm test          # Node 22.18+ (tests run the TypeScript directly)
npm run build
```

## Roadmap

The ordered plan is in [ROADMAP.md](ROADMAP.md), and the requirements behind it are in [docs/PRD.md](docs/PRD.md).

- [x] v0.1: engine, CLI, MCP server, `channel-check` and `video-gate` skills
- [x] Golden set built from YouTube's published allowed and not-allowed examples
- [x] AI avatar presenters in the cut gate
- [x] Thumbnail similarity (perceptual hashing)
- [x] Whole upload history, reused footage from preview frames, viewer complaints, all without a key
- [ ] Evidence pack export for Partner Program applications and appeals
- [ ] `fix-plan` skill: turn a channel report into a plan for the next ten videos
- [ ] Policy change watch
- [ ] Hosted MCP for chat apps without a terminal, as a paid service. The CLI, MCP server and skills stay free and open source
- [ ] Open dataset of results and outcomes, opt-in only

## Prior art

Unslop borrows ideas, not text, from other anti-slop projects: audit before changing anything and say so when the work is already good ([heydamir/unslop](https://github.com/heydamir/unslop)), hard rules that block versus judgment that only advises ([Nutlope/hallmark](https://github.com/Nutlope/hallmark)), quote each pattern found instead of guessing who wrote it ([petergyang/no-ai-slop](https://github.com/petergyang/no-ai-slop)), a deterministic detector with no model and no key ([pbakaus/impeccable](https://github.com/pbakaus/impeccable)), and a filter that removes problems without dictating style ([miqdadbadjuber/anti-slop](https://github.com/miqdadbadjuber/anti-slop)).

## Contributing

Got a flag you think is wrong? Open a [wrong call report](https://github.com/udify-hq/unslop-channel/issues/new?template=wrong-call.md). Confirmed wrong calls become test fixtures.

The safest places to start are fixture channels that expose a false positive, thresholds, rubric wording and translations. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Code: [Apache-2.0](LICENSE). Rubrics in `skills/*/references/`: CC BY 4.0.

Not affiliated with, endorsed by or sponsored by YouTube or Google. The example channels, videos and sources in this repository are fictional.
