---
name: channel-check
description: Check a faceless, AI avatar or AI-assisted YouTube channel against YouTube's monetization policies on inauthentic, repetitive and reused content. Use when the user asks whether a channel is at risk of losing or being refused monetization, wants a channel audited before applying to the Partner Program or before buying it, or says "check my channel", "is this channel slop", "why was I demonetized".
license: Apache-2.0
---

# Channel check

Results come from the `unslop-channel` engine, not from you. Your job is to run it and present what it measured so the creator knows what to fix first. Never invent, soften or upgrade a result, and never put a number on the channel: the report has no score, because on matched channels a single number did not predict monetization.

## 1. Run the engine

Use the MCP tool `audit_channel` if it is available. Otherwise use the CLI:

```bash
npx -y @udify-hq/unslop-channel check <channel> --format json
```

Read `summary` first: the verdict, the rules measured and flagged, each flagged rule with up to three evidence videos and links, the fixes as checklist lines, and what was read.

`<channel>` is whatever the user gave you: an `@handle`, a channel ID (`UC...`), a channel URL, or a link to one of its videos.

- No API key is needed. Without one the engine lists the whole upload history from the channel's public pages and, for the sampled videos, reads preview frames, the first page of comments and transcripts. This takes a minute or two. Pass `feedOnly` (CLI: `--feed-only`) to read only the newest ~15 videos from the feed. If `YOUTUBE_API_KEY` is set the video list comes from the official API. Do not ask for a key up front. Viewer complaints are the weakest signal: quote them as what viewers wrote, never as proof.
- If the user owns the channel and has scripts or transcripts, ask for the folder and add `--transcripts <folder>` (files named `<videoId>.txt`, `.md`, `.srt` or `.vtt`). Their files always win. For other videos the engine reads public captions itself for about 12 videos spread over the history; where YouTube serves captions to browsers only it starts the Chrome installed on the user's machine, hidden, with a temporary profile. Tell the user this before the first run, and pass `noBrowser` (CLI: `--no-browser`) if they would rather not. A result from fetched captions is Low risk at most. If the script line reads "Not measured", say so with the reason given; do not guess.
- Do not download captions or scrape pages yourself to fill the gap.

## 2. Present the result

Make it short, specific and worth keeping. In the language the user is writing in:

1. **The result in one sentence, with the counts behind it**: "Needs fixing · 2 high risk, 1 low risk" or "No flags on 7 measured rules". The result is **No flags**, **Needs fixing** or **Not enough data**; each flagged rule is **High risk** or **Low risk** (`severity`, counted in `summary.counts`). Low risk still needs fixing: never present it as safe or optional. With fewer than 5 videos the result is "Not enough data": say there is too little to judge, never "No flags". When `overall.notEnough` is `no-scripts`, nothing fired but fewer than two transcripts were read: say script repetition was not compared and suggest supplying transcripts. When `summary.partial` is set, part of the reads did not complete: say that first, name what was missing and the cause the reasons give (YouTube refusing, or a local cause such as no YouTube tab), never call the result "No flags", and suggest running again later.
2. **The fixes, in order**, from `topFixes`. Each names its first evidence video by title, with its link, and says what to change. This is the part the creator will act on: lead with it.
3. **How far to trust each flag.** Every rule carries `calibration`: say plainly which flags are "backed by calibration" and which are "not calibrated yet" (strong hints, not proven). A title or thumbnail pattern standing alone is a note ("Info") and does not set the result.
4. **With No flags**, say so plainly, add that it is not a guarantee, and name the one thing closest to a line if the report gives one. Do not invent fixes to fill the page.
5. **One line of next steps**: open the full HTML report, share the result with the card in it, or plan the next uploads.
6. The limits the engine printed, in a sentence or two, only where they change how the result reads (for example captions instead of the creator's own scripts).

Where your host shows MCP Apps (Claude, ChatGPT, VS Code, Goose), `audit_channel` already displays the report inline, with buttons to open the full report and save the share card: keep your reply to the verdict sentence, the fixes and the next step, without repeating the table. Elsewhere, if your host can show a rich message or an artifact, use it instead of a long text reply. The tool result also gives the path of the full HTML report (`reportPath`): offer it, since that is where the share card lives.

An example for a channel that reuses one outline (fictional):

> **Needs fixing · 3 high risk.** Fix first: script repetition. The pattern is one outline reused with the planet swapped. In order:
> 1. **Script repetition**: write each script from its own research. Start with "Top 7 Facts About Venus" and "Top 10 Facts About Mars", which share all of their phrasing once names and numbers are masked.
> 2. **Title templating**: give each video its own question or claim.
> 3. **Mass-production patterns**: space uploads out; three went up four minutes apart.
>
> Only mass-production is backed by calibration so far, so treat the other two as strong hints. Want the full report with the share card, or a plan for your next three uploads?

Rules for wording:

- Use the report's `verdict` wording (No flags, Needs fixing, Not enough data; High risk or Low risk on each finding). Never say "pass" or "passed": "No flags" means none of the checked rules fired, and you must say it is not a guarantee of monetization.
- Say "alignment with the published policy", never "probability of demonetization", "safe" or "guaranteed". Only YouTube decides monetization.
- Every fix must add real value: sources, a new angle, original material, an honest description. Never suggest ways to disguise AI use or evade detection.
- If the channel is not the user's own, describe what was counted and show the evidence. Do not call someone else's channel "slop" or say it "violates" a policy; a result about a third party is an estimate from public data.
- An AI voice or AI visuals are not a finding by themselves.
- A title template alone is not a violation. Do not present it as one unless script repetition confirms it.
- To explain how a rule was measured, run `npx -y @udify-hq/unslop-channel explain <signal-id>`.

## Before you send the report

Check your reply against this list and fix it if any line fails:

- Every finding quotes what was counted: the videos, titles or lines, taken from the engine's output.
- No result was changed, softened or upgraded from what the engine returned.
- Nothing claims that AI made, or did not make, any video.
- The words "pass", "safe" and "guaranteed" do not appear.
- If the result is "No flags", you said so plainly and did not invent fixes to fill the page.
- No number out of 100, percentage chance or prediction of monetization appears.
- Each flag says whether calibration backs it.
