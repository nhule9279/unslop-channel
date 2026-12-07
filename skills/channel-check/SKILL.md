---
name: channel-check
description: Check a faceless, AI avatar or AI-assisted YouTube channel against YouTube's monetization policies on inauthentic, repetitive and reused content. Use when the user asks whether a channel is at risk of losing or being refused monetization, wants a channel audited before applying to the Partner Program or before buying it, or says "check my channel", "is this channel slop", "why was I demonetized".
license: Apache-2.0
---

# Channel check

Scores come from the `unslop-channel` engine, not from you. Your job is to run it, answer the judgment items it cannot measure, and explain the result. Never invent or adjust a score.

## 1. Run the engine

Use the MCP tool `audit_channel` if it is available. Otherwise use the CLI:

```bash
npx -y unslop-channel check <channel> --format json
```

`<channel>` is whatever the user gave you: an `@handle`, a channel ID (`UC...`), a channel URL, or a link to one of its videos.

- No API key is needed. Without one the engine lists the whole upload history from the channel's public pages and, for the sampled videos, reads preview frames, the first page of comments and transcripts. This takes a minute or two. Pass `feedOnly` (CLI: `--feed-only`) to read only the newest ~15 videos from the feed. If `YOUTUBE_API_KEY` is set the video list comes from the official API. Do not ask for a key up front. Viewer complaints are the weakest signal: quote them as what viewers wrote, never as proof.
- If the user owns the channel and has scripts or transcripts, ask for the folder and add `--transcripts <folder>` (files named `<videoId>.txt`, `.md`, `.srt` or `.vtt`). Their files always win. For other videos the engine reads public captions itself for about 12 videos spread over the history; where YouTube serves captions to browsers only it starts the Chrome installed on the user's machine, hidden, with a temporary profile. Tell the user this before the first run, and pass `noBrowser` (CLI: `--no-browser`) if they would rather not. A result from fetched captions stops at Fix first. If the script line reads "Not measured", say so with the reason given; do not guess.
- Do not download captions or scrape pages yourself to fill the gap.

## 2. Answer the judgment items

The report lists `judgments`: questions code cannot answer. Answer each one you can from evidence you can actually open (titles, descriptions, transcripts the user gave you, the videos themselves if you can watch them), using [references/judgment-rubric.md](references/judgment-rubric.md).

- If you have subagents, give this step to a fresh one that sees only the report and the evidence, so the answer is not shaped by the conversation.
- For anything you could not open, the verdict is "not answered". Never mark an item as pass because nothing looked wrong.
- Read YouTube's current policy pages before judging, because they change: <https://support.google.com/youtube/answer/1311392> (channel monetization policies) and <https://support.google.com/youtube/answer/14328491> (altered or synthetic content).

Any `evidence` you attach must use video ids from the report; the engine rejects ids it did not see. A judgment can move the result to "Fix first" but never to "Stop".

Write your verdicts to a JSON file and run the engine again so they appear in the report, labelled as judgment:

```json
[{ "id": "information-novelty", "verdict": "review", "note": "Two of the three newest videos add nothing beyond the top search results.", "assessor": "independent reviewer" }]
```

```bash
npx -y unslop-channel check <channel> --judgments judgments.json --format md
```

## 3. Report

Give the user one page, in the language they are writing in:

1. The `verdict` (No flags, Fix first or Stop) and the counts behind it ("9 of 12 recent titles share one template"). Lead with counts. The 0-100 number comes second and is always labelled "Unslop estimate, not YouTube data". It is the worst measured signal, not an average. A title or thumbnail pattern standing alone is a note ("Info") and does not set the result. With fewer than 5 videos the verdict is "Not measured": say there is too little to judge, never "No flags".
2. The top three fixes from `topFixes`, each with its evidence videos. Lead with these.
3. Which lines are **measured** by code and which are your **judgment**.
4. The limits the engine printed.

Rules for wording:

- Use the report's `verdict` wording. Never say "pass" or "passed": "No flags" means none of the checked rules fired, and you must say it is not a guarantee of monetization.
- Say "alignment with the published policy", never "probability of demonetization", "safe" or "guaranteed". Only YouTube decides monetization.
- Every fix must add real value: sources, a new angle, original material, an honest description. Never suggest ways to disguise AI use or evade detection.
- If the channel is not the user's own, describe what was counted and show the evidence. Do not call someone else's channel "slop" or say it "violates" a policy; a result about a third party is an estimate from public data.
- An AI voice or AI visuals are not a finding by themselves.
- A title template alone is not a violation. Do not present it as one unless script repetition confirms it.
- To explain how a number was computed, run `npx -y unslop-channel explain <signal-id>`.

## Before you send the report

Check your reply against this list and fix it if any line fails:

- Every finding quotes what was counted: the videos, titles or lines, taken from the engine's output.
- No result was changed, softened or upgraded from what the engine returned.
- Nothing claims that AI made, or did not make, any video.
- The words "pass", "safe" and "guaranteed" do not appear.
- If the result is "No flags", you said so plainly and did not invent fixes to fill the page.
- Measured lines and judgment lines are labelled as such.
