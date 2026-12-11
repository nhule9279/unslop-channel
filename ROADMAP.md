# Roadmap

Where Unslop is going, in order. The reasons and the requirements for each item are in [docs/PRD.md](docs/PRD.md).

Last updated: 2026-12-09. There are no dates here on purpose: items ship when their tests pass, and the order is the commitment.

## Shipped

| Version | What |
|---|---|
| 0.1.0 | Engine, CLI, MCP server, `channel-check` and `video-gate` skills. Golden set built from YouTube's published allowed and not-allowed examples. AI avatar presenters in the cut gate |
| 0.1.1 | First npm release. Calibration on real channels: repeated title patterns anywhere in the title, exact duplicate titles, upload bursts, and shop, social or self-promo links no longer counted as sources |
| 0.1.2 | Small title templates added together, `title-promise` judgment, automatic publish and release when the version changes on `main` |
| 0.1.3 | Ready for MCP and plugin directories (`server.json`, pinned launcher), each release listed on the official MCP Registry |
| 0.2.0 | Look-alike thumbnail check with a perceptual hash. Fix first at most, never Stop by itself |
| 0.3.0 | Without a key: the whole upload history, reused footage measured on preview frames, viewer complaints in public comments, and transcripts read by Unslop itself (files, cache, caption track, then the installed Chrome, hidden). A weak signal standing alone is a note; fewer than 5 videos is "Not measured"; a finished run exits 0 unless `--exit-code` is passed |
| 0.4.0 | No 0-100 score: the verdict, how many measured rules were flagged, and how far calibration backs each rule. A new HTML report with a share card, written and opened after a terminal run; `--deep`; the report inline in agents through MCP Apps. Partial reads (YouTube blocking) never read as "No flags". Still frames reported as Info. Channel judgment items move to the hosted version |
| 0.5.0 | One `check` for channels and drafts: a folder, any script file (.md, .txt, .docx, .srt, .vtt) or an unlisted link, nothing to fill in, notes instead of questions. Draft checks for the same outline as the channel's recent videos, the title against the script, and copying a competitor's video (an automatic search, `--no-search` to turn it off), all Fix first at most until calibrated. Ads on this video in its own section, never part of the result. The draft report marks the script with times, and a rerun shows before and after |
| 0.6.0 | Browser extension for Chrome, Edge and Firefox, installed by hand from the zips on the GitHub release: the same check in a side panel, with an EN | VI switch and the full report. It reads transcripts by opening each sampled video in a muted background tab and says so before the check, and it sends YouTube's "next page" requests through an open youtube.com tab. Reports say Not enough data when fewer than two transcripts were read, and a partial check no longer blames YouTube |
| 0.6.1 | Only calibrated rules can be High risk: script repetition and title templating are Low risk at most until calibration backs them. On Firefox the extension opens no video tabs and says plainly that it does not read transcripts yet; on every browser a video page that could not be read, or that does not play, is never counted as having no captions. The repository moved to `udify-hq/unslop-channel` and the MCP Registry name to `io.github.udify-hq/unslop-channel` |
| 0.6.2 | The npm package installs `playwright-core`, so the CLI can read transcripts through the installed Chrome (0.6.1 could not). On Firefox the extension reads transcripts in a small popup window, and it reads thumbnails and preview frames |
| 0.6.3 | Report for creators in the extension panel and the HTML report: the answer and what to do first, every check shown open with one status ("Low risk · Worth fixing"), rule names in creators' words in English and Vietnamese, a plain reason and a Check again button when a check could not run, and what changed since the last check. Calibration labels stay in Markdown and JSON; a flag from a rule calibration does not back yet says it may be wrong. Rule titles changed in every output, JSON included |
| 0.6.4 | Fewer false alarms: on a video about AI tools, comments about AI are not counted as complaints; "as a doctor" counts as an expert claim only where it opens a sentence; boilerplate descriptions and daily batches are notes in mass production. Sources are counted only on descriptions that were read, and the About text is read without a key. A "too many requests" answer from YouTube is waited out (at most 3 more tries and 5 minutes a run), with `--pace` for batch runs, and only the sampled videos' thumbnails are read, so a check is faster |

## Now

### 1. Directory listings

Be findable where creators and agent users already look.

- [x] Official MCP Registry
- [ ] Glama (submitted, waiting for review)
- [ ] awesome-mcp-servers (after Glama is live)
- [ ] Claude plugin directory (deferred until the account meets the directory's verification requirement)

### 2. A report worth keeping and sharing

Approved 2026-12-07 ([spec](design/specs/2026-12-07-report-redesign.md)). The 0.3.0 calibration showed a single 0-100 number does not predict monetization, so the report leads with what was found and what to fix.

- [x] No score anywhere; every rule says how far calibration backs it; channel judgment items leave the local product; still frames reported as Info; a compact summary for agents (#74)
- [x] New HTML report with a share card the reader fills, written and opened after a terminal run; `--deep` reads every sampled video's transcript (#75)
- [x] The report inline in Claude, ChatGPT and editors through MCP Apps; the channel-check skill presents it (#76)
- [x] Draft report: the script with times and marks on the first run, a before and after on a rerun, the 10 reviewer questions answered by the agent and never changing the result (#92, [spec](design/specs/2026-12-07-draft-report.md))
- [x] Report for creators: the panel and HTML report lead with the answer and what to do, show every check open with one status chip ("Low risk · Worth fixing"), name rules in creators' words, say plainly why a check could not run (Check again in the panel) and what changed since the last check; calibration labels stay in Markdown and JSON, and a flag from a rule calibration does not back yet says it may be wrong (#148, [spec](design/specs/2026-12-09-report-for-creators.md))
- [x] Result wording: No flags, Needs fixing or Not enough data, each finding High risk or Low risk, the headline counts them and a "Fix first:" line names the most serious (#107, [spec](design/specs/2026-12-08-verdict-levels.md))

### 3. Check a draft without a form

Approved 2026-12-07 ([spec](design/specs/2026-12-07-check-draft.md)).

- [x] Round 1: `check <folder | script file | unlisted link>`, any script format including .docx, notes instead of questions, missing input is Not checked (#84)
- [x] Content checks: same outline as the channel's recent videos (Low risk at most, calibration did not separate), title vs script, ads on this video in its own section (#90, [spec](design/specs/2026-12-07-draft-content-checks.md))
- [x] Competitor copying: `--vs` links or an automatic search of YouTube's public search page for the title (`--no-search` turns it off); word for word, reworded and same outline against competitors' transcripts, Low risk until calibrated (#90)
- [ ] Round 2: read the local video file (ffmpeg), its own spec

### 4. Report in Vietnamese

Approved 2026-12-08 ([spec](design/specs/2026-12-08-report-language.md)). Issue #98.

- [x] Every sentence of the reports in one message catalog, English unchanged word for word
- [x] Vietnamese catalog, reviewed by a native speaker: Chưa thấy lỗi, Cần sửa, Chưa đủ dữ liệu; each finding Rủi ro cao or Rủi ro thấp
- [x] `--lang vi` on the CLI, `lang` in the config and on the MCP tools; the HTML report and MCP view hold both languages with an EN | VI switch

### 2b. Full history, frames and comments without a key

Built and waiting for a live run and calibration before release.

- [x] Fix: fewer than 5 videos gives "Not measured"; one weak flag alone is a note; a finished run exits 0
- [x] Whole upload history from the public uploads page
- [x] Reused footage measured on YouTube's preview frames (no video download)
- [x] Viewer complaints from the first page of public comments, lowest weight
- [x] Live run on real channels, then thresholds from the calibration run: 60 matched pairs on 0.6.1 (2026-12-09) confirmed upload bursts (19 pairs to 4) and left every threshold as it was; still frames stay Info

## Next

### 3. Transcripts and repeated scripts

Script repetition is the signal with the strongest basis in policy, and until now it only ran when the user prepared a transcript folder. A test on 2026-12-07 showed YouTube serves caption text only to a real browser, so the route chosen is the browser the user already has.

- [x] The user picks nothing. For about 12 videos spread over the whole history, Unslop tries in order: the user's files, this machine's cache, the public caption track, then the "Show transcript" panel of the public video page in the installed Chrome (hidden, temporary profile, deleted afterwards). Switches: `--no-transcripts`, `--no-browser`, `--show-browser`, `--no-cache`.
- [x] A file the creator provides always wins over fetched captions.
- [x] No sign-in, no forged verification token, no proxy, no video or audio download. When nothing can be read the script line says "Not measured" with the reason.
- [x] Fetched captions are Low risk at most, never High risk, until the thresholds are recalibrated on automatic captions.
- [x] The browser extension reads the same sample by opening each video page in a background tab, one at a time, muted and paused, and closes it; the panel says so before the check. Low risk at most, as in the CLI (#127, [spec](design/specs/2026-12-08-extension-transcripts.md))
- [x] One confirmed live run on a home connection (2026-12-09: 60 matched pairs, a median of 11 transcripts per channel, read through Chrome).
- [ ] Calibration of script repetition on fetched captions: on the 60 pairs it did not separate the groups (10 pairs to 12), so it stays Low risk at most. The other 480 channels ran through the YouTube Data API on 2026-12-10/11 with fetched transcripts (median 9 to 11 per channel): script repetition flagged 2 not-monetized and 3 monetized channels, so it stays Low risk at most.
- [x] Shorts and long videos checked apart when a channel has at least 5 of each: each format has its own sample, and a Short is compared only with Shorts (#46, [spec](design/specs/2026-12-11-shorts-separate.md))
- [ ] Split the scoring core into its own package (`unslop-core`) so that a browser extension can reuse it.

### 4. Hosted MCP for chat apps (paid service)

For creators who use ChatGPT or Claude on the web and have no terminal.

- The same four read-only tools and the same engine as the npm package.
- Its own privacy statement. The CLI keeps running fully on the user's machine.
- Captions are served only to a real browser on a home connection, so transcripts here come from what the user or their agent provides.
- This is the commercial offering. The CLI, MCP server and skills stay free and open source. At launch both run the same checks and thresholds; hosted-only features may come later.
- Hosted only: the reviewer questions code cannot measure (could you tell the videos apart, does each video add something, is the material the channel's own, and the rest), answered by the service's AI, shown apart from measured results and never able to be High risk.

## Later

Not ordered yet. Each needs written requirements first.

- Evidence pack export for Partner Program applications and appeals
- Sharing a draft's before and after as a picture (deferred from #92: secondary to the report itself)
- `fix-plan` skill: turn a channel report into a plan for the next ten videos
- Policy change watch
- Open dataset of results and outcomes, opt-in only
- Measuring reused footage from the creator's own video file, beyond preview frames and the declared manifest
- Thumbnails that share a style without being the same picture, if a way is found that does not flag consistent branding
- More languages for stock phrases, sensitive-topic detection and rubrics
- Comparing script structure and meaning, not only wording (#25): an outline measure and a topic measure were tried on the 600 calibration channels on 2026-12-11 and neither told demonetized and monetized channels apart (AUC 0.49 to 0.57)

## What will not be on this roadmap

- AI detection, or anything that guesses whether AI made something.
- "Humanizing" or any feature whose purpose is to evade detection.
- Generating videos, scripts, voices or thumbnails.
- Revenue, RPM or virality prediction.
- Telemetry in the CLI, MCP server or skills.
- A judgment item that can block. Only rules checked by code can be High risk.

## How the order is decided

1. Closing a gap in what Unslop can see comes before adding a new surface.
2. A signal with a strong basis in published policy comes before a weak one, unless the weak one is much cheaper.
3. Nothing ships without a false-positive test and a clean run of the golden set.

Think the order is wrong, or have a case Unslop gets wrong? Open a [wrong call report](https://github.com/udify-hq/unslop-channel/issues/new?template=wrong-call.md) or an issue.
