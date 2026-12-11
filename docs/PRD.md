# Product requirements: Unslop, AI Channel Check

Status: living document. Describes version 0.2.0 as shipped and the requirements for what comes next. The order of upcoming work is in [ROADMAP.md](../ROADMAP.md).

Last updated: 2026-12-07.

## 1. Summary

Unslop tells a YouTube creator what would get a faceless or AI-assisted channel demonetized, before they publish. It checks a channel and each video draft against the monetization policies YouTube has published, and returns a verdict with the three things to fix first and the evidence for each.

It is a free, open-source engine that runs on the creator's machine, behind a CLI, an MCP server and two agent skills. Results are computed by code. The agent explains the result; it does not produce it.

## 2. Problem

YouTube does not ban faceless channels, AI voices, AI visuals or AI avatars. It refuses to monetize channels whose videos are interchangeable, lean on a repeated formula, or reuse material without adding anything. Creators have three problems with that:

1. **The policy has no numbers.** YouTube publishes no similarity percentage, no video count and no upload limit. Creators cannot tell where they stand.
2. **The decision comes with no evidence.** A channel that loses monetization is not told which videos caused it. Creators guess, and the guesses spread as folklore ("show your face", "AI voice is the risk").
3. **The feedback arrives too late.** A creator learns about the problem after months of uploads, when the cheapest fix (a different pitch) is no longer available.

The tools that exist today mostly go the wrong way. They either claim to detect AI, which the policy does not care about, or they help content slip past detection, which the Spam policy names as a violation.

## 3. Who it is for

| User | What they need | How they use Unslop |
|---|---|---|
| Faceless or AI-avatar channel owner, already producing with an agent | A check that runs inside the production workflow and stops a bad video early | Video gate at pitch, script and cut; channel check before applying to the Partner Program |
| On-camera creator who uses AI for scripts, b-roll or dubbing | Reassurance that is based on the policy, not on rumor | Channel check, mostly expecting "No flags" |
| Creator who lost monetization or was rejected | A list of what to fix, with evidence, before re-applying | Channel check with transcripts |
| Agency or operator running several channels | The same check on every channel, in CI | `--exit-code`, JSON output, per-channel config |
| Creator with no terminal (ChatGPT or Claude on the web) | The same report without installing anything | Not served today. A hosted version is planned as a paid service. See the roadmap |

Not a target user: someone who wants a channel to look less AI-made without changing the content.

## 4. Goals and non-goals

### Goals

- **G1. Policy-grounded.** Every check maps to a published YouTube policy, and says how strong that basis is.
- **G2. Deterministic.** The same input always gives the same result. No model call inside a check.
- **G3. No false alarms on allowed content.** A legitimate creator being told to "fix" allowed content is the worst failure the product can have.
- **G4. Evidence first.** Every finding quotes the titles, videos or lines it counted.
- **G5. Early.** The video gate asks the question at the stage where the fix is cheapest.
- **G6. Private and free.** The CLI, MCP server and skills run locally, with no account, no paid data provider and no telemetry, and stay free and open source. The planned hosted version is a separate paid service (R4).
- **G7. Agent-neutral.** One engine, reachable from any agent or MCP client.

### Non-goals

- Detecting whether AI made something.
- "Humanizing" content or helping it evade detection.
- Generating videos, scripts, voices or thumbnails.
- Predicting revenue, RPM, virality or the probability of demonetization.
- Downloading video or audio from YouTube. Preview frames are read as small public pictures, never the video. Caption text is read from the public page in the user's own browser, never by forging a verification token (see R3).
- Getting around a block: no proxy rotation, no generated browser-verification tokens, no pretending to be another YouTube app.
- Publishing verdicts on other people's channels.

## 5. Product principles

These are requirements, not preferences. A change that breaks one is not merged.

1. **Only calibrated code rules can be High risk.** A rule checked by code can fail a channel or block a draft. In a draft check, a reviewer's answers (agent or person) are shown beside the result and never change it (#92); in the one-stage gate commands a judgment can raise a warning, never a block. The channel check has no judgment items in the local product (see R7).
2. **Measured or judged, always labelled.** Each finding is marked as measured, hard rule or judgment.
3. **Most serious flag wins, and there is no score.** The result is set by the most serious measured flag, not an average, because one policy area is enough to lose monetization. A weak-basis signal standing alone does not take part (see 4). No 0-100 number is shown: on matched channels it did not predict monetization (R7).
4. **Weak basis means flag only.** A signal with weak support in published policy, or with numbers not yet checked against outcomes (title patterns, thumbnails, reused footage from preview frames, viewer complaints) can reach "Low risk" at most. It cannot reach "High risk" by itself. Standing alone it is shown as a note and does not set the verdict or the number: it counts when the scripts corroborate it, or when two weak-basis signals are flagged together. (Changed after the 600-channel calibration run, where one title flag moved most channels to "Low risk", now called Low risk.)
5. **Every check ships with a false-positive test.** A legitimate channel that looks similar on the surface must pass.
6. **No promises.** Reports say "alignment with the published policy". They never say "safe" or "guaranteed". "No flags" is not a pass.
7. **Say so when nothing is wrong.** If no rule fires, the report says "No flags" and stops.
8. **Open thresholds.** Every threshold is our own estimate, labelled that way, printed by `explain` and overridable per channel.
9. **Read-only.** Unslop never posts, edits or changes anything on a channel.

## 6. What ships today (0.2.0)

### 6.1 Channel check

Question answered: "Is this channel at risk of losing monetization?"

**Input.** An `@handle`, a channel ID, a channel URL, a video link, or a JSON snapshot.

| Mode | Data source | Coverage |
|---|---|---|
| No key | Public pages on `youtube.com`: the feed, the uploads playlist page, and the video page of each sampled video | Whole upload history; exact dates, preview frames and comments for the sample (20 newest plus 10 most viewed by default; with at least 5 Shorts and 5 long videos, also the 15 newest plus 5 most viewed of each format, checked apart) |
| `--feed-only` | Public channel feed only | About the 15 newest videos |
| `YOUTUBE_API_KEY` set | Official YouTube Data API for the video list; public video pages for frames and comments | Whole channel; sample is the 20 newest plus the 10 most viewed by default, and per format as above when Shorts and long videos are checked apart |
| `--from file.json` | Local snapshot | Offline |
| `--transcripts dir` | The user's own transcript files | Win over fetched captions; give a firmer script repetition result (still Low risk at most until calibration backs the rule) |

**Signals.**

| Signal | Policy area | Type | Highest severity | Basis in policy |
|---|---|---|---|---|
| Title templating: shared templates, several small templates added together, repeated segments and suffixes, exact duplicate titles | Generic or Repetitive Content | measured | A note by itself; Low risk when thumbnails are flagged too; Low risk at most, also when scripts repeat too (not calibrated yet) | Weak |
| Look-alike thumbnails: one picture reused across videos with small changes, compared by perceptual hash | Generic or Repetitive Content | measured | A note by itself; Low risk at most, when titles are flagged too or scripts repeat; cleared when the scripts differ | Weak |
| Reused footage: shots shared between the channel's own videos, measured on the preview frames YouTube shows over the progress bar (one frame every 1 to 10 seconds) | Reused Content, Generic or Repetitive Content | measured | A note by itself; Low risk at most, with another weak signal or repeating scripts | Medium for the policy, weak for the numbers |
| Still frames: videos that are mostly held pictures, one after another, on the same preview frames (#71) | Generic or Repetitive Content | measured | Info, "being calibrated": never changes the result. When calibration supports scoring, a note by itself and Low risk at most | Weak |
| Script repetition (the user's transcripts, or public captions of about 12 videos; from captions the highest severity is Low risk): masked 5-word sequences shared between scripts, intro and outro ignored | Generic or Repetitive Content | measured | Low risk until calibration backs it (0.3.0 run: did not separate, AUC 0.50); High risk only after that | Strong |
| Mass production: upload bursts, 5+ uploads in a day (daily batches and boilerplate or empty descriptions are notes only, #156) | Generic or Repetitive Content, Spam | measured | High risk | Medium |
| Expert persona on health, legal, financial or political topics | AI Personas Related to Sensitive Topics | hard rule | High risk | Strong |
| Viewer complaints: first page of public comments matched against a fixed word list (made by AI, reuploaded, the same every time, misleading title) | What viewers say | measured | A note by itself; Low risk at most, with another weak signal | Weak, lowest weight |
| Signs of real human work: outside sources per video, corrections, About page. The report names the channel's genre (factual, story, music) and only asks factual channels for sources. See R5b | Bonus | measured | Never scored down. A factual channel without sources gets a note that does not change the result | Medium |

A link counts as a source only when it points to an outside reference for that video. Shop, social and "watch next" links, the channel's own site, and one link pasted under every video earn no credit.

**Output.** A one-page report in Markdown, JSON or self-contained HTML: result (**No flags**, **Needs fixing** or **Not enough data**) with the counts of high-risk and low-risk findings ("Needs fixing · 1 high risk, 2 low risk") and the count of rules flagged, a "Fix first:" line naming the most serious finding, the three things to fix first with evidence, then every rule with its result and calibration label (in the HTML report: a status chip and a trust sentence instead of the label, #148). JSON adds a compact `summary` for agents. No score (R7). A channel with fewer than 5 videos (`minVideos`) gets **Not enough data**, never "No flags"; so does a result with nothing fired when fewer than two transcripts were read (#123). Each finding that fired is **High risk** or **Low risk** (#107); low risk still needs fixing.

### 6.2 Video gate

Question answered: "Is this video original enough to make?" One command, `check <target>`, with nothing to fill in and no questions (#84, [spec](../design/specs/2026-12-07-check-draft.md)).

| Target | Runs |
|---|---|
| A folder, or a script file (`.md`, `.txt`, `.docx`, `.srt`, `.vtt`) | Draft check |
| A link to an unlisted video | Draft check of its captions, title and thumbnail, compared with the channel's published videos |
| A handle, channel ID, channel URL or public video link | Channel check (6.1) |

The title comes from the script (or `--title`), and links in the script become its source list. Each stage runs when it has input and is otherwise **Not checked**, with what would let it run. Missing input is never High risk.

| Stage | Runs when | High risk when |
|---|---|---|
| Idea | `--idea`, `--vs <competing video>` or `pitch.yaml` | Never on missing input; a vague idea or advantage is Low risk |
| Script | There is a script | It reads a quoted source word for word, or poses as a doctor or lawyer. An earlier script with the subject swapped (`--previous`, or the channel's transcripts for an unlisted link) is Low risk until calibration backs it |
| Cut | Facts are stated (`--voice`, `--presenter`, `--footage`, `--ai-label`, `draft.yaml`, `manifest.yaml` or `draft:` in the config) | A real person's voice or face is cloned without permission, outside material has no license, or realistic synthetic content is not disclosed |

What the tool cannot determine is a **note** with fixed wording (voice clone, real-person avatar, outside footage, synthetic content label, missing sources). A note never changes the result and is hidden once the fact is stated. The report gives the result, a line per stage, up to three fixes, the notes and the judgment items for a second reviewer. With `--exit-code` the exit code is 0, 1 or 2, so it works in CI; without the flag a finished run exits 0, and 3 always means the run failed. The one-stage commands (`init`, then `check pitch|script|cut <folder>`) still work and still block on missing input.

Content checks (#90, [spec](../design/specs/2026-12-07-draft-content-checks.md)):

- **Same outline as the channel**: the draft against the channel's recent transcripts (`--channel @handle`, `channel.handle`, or the channel of an unlisted link). Low risk at most; calibration on the matched pairs did not separate monetized from demonetized channels.
- **Competitor copying**: the draft against competing videos on the same topic, from `--vs` links or competitor links in `pitch.yaml`, else from a search of YouTube's public search page for the title (or `search.list` with a key). It keeps the top 5 long videos from other channels in the last 3 years. Measured word for word (quotes left out while under 40% of the script), reworded and by outline. Low risk until calibration; High risk only for word-for-word copying, and only once calibrated. The search sends the draft's title to YouTube; `--no-search` or `fetch.search: false` turns it off; a refusal is named and not retried.
- **Title vs script**: a promised count ("Top 10") against the script's numbered items, and the title's key words against the script.
- **Ads on this video**: an estimate under the advertiser-friendly guidelines, English only, in its own section. It never changes the result.

The draft report (#92) shows the script in timed segments (caption times, or estimated at 150 words a minute for a written script) with where each measured finding sits: passages also in an earlier script (12 words or more, outside the shared intro and outro), figures with no source, stock phrases, and an opening new to the channel. Beside it: what is the creator's own (measured, shown only when true), up to three fixes with their times and the earlier video they match, and notes. The 10 reviewer questions stay in the report; through an agent the agent answers them, and answers never change the result. A rerun of the same draft on the same machine opens with the before and after (changed metrics; fixes fixed, still open and new), kept in the local cache without the script text (`--fresh` starts over, `--no-cache` keeps nothing). The tool writes no rewrite text and gives no score.

### 6.3 Surfaces

| Surface | What it is |
|---|---|
| CLI | `npx unslop-channel check ...`, `init`, `explain`, `setup`. `--lang vi` gives the report in Vietnamese (R8) |
| MCP server | `npx -y unslop-channel mcp`. Tools: `audit_channel`, `check_video_draft`, `compare_scripts`, `explain_signal`. All read-only |
| Agent skills | `channel-check` and `video-gate`, standard `SKILL.md` folders (the video gate keeps a judgment rubric). Work in Claude Code, Codex, Grok, Cursor, Gemini CLI and others |
| Claude Code plugin | Marketplace manifest in the repository installs both skills and the MCP server |
| Library | `import` from `unslop-channel`; `unslop-channel/core` is the same engine with no Node-only code, for browsers (R6) |

### 6.4 Distribution and release

- npm package `unslop-channel`.
- Listed on the official MCP Registry as `io.github.udify-hq/unslop-channel`.
- Merging a pull request that bumps the version publishes to npm through trusted publishing, tags the release, and lists it on the MCP Registry. No token is stored in the repository.

### 6.5 Quality bar

| Layer | What it holds | Rule |
|---|---|---|
| Golden set (`golden/`) | One fictional case per example YouTube publishes as allowed or not allowed | Every allowed case returns "No flags" with no single check raised. Every not-allowed case fires the named check. The build fails otherwise |
| Calibration fixtures | Invented channels that reproduce gaps found on real channels | Each gap stays closed; the clean control stays "No flags" |
| Real-channel runs | 10 real channels so far: 9 public AI channels across three styles (AI avatar presenters, AI-generated video, stock or reused footage) and 1 of our own. The thumbnail threshold was tried on 54 more public channels | No new false positives on the last run. None of the 54 reached the thumbnail flag. Channels are not named, because a report is for the channel's owner |
| Version consistency | `package.json`, `src/version.ts`, plugin manifest, `server.json` | Tests fail if they disagree |

## 7. Known gaps

Stated plainly, because being clear about limits is part of the product.

1. **Unslop sees the video only through small preview frames.** One 320 x 180 frame every 1 to 10 seconds is enough to find shots shared between videos and long still pictures, but not fast cuts, short reused clips, or footage taken from other channels. It hears no audio. Thumbnails are compared since 0.2.0, but only ones that are nearly the same picture, not a shared style.
2. **Script repetition depends on the user bringing transcripts.** Without them, the strongest signal in the product does not run, and title patterns stay a flag. R3 changes this.
3. **The cut gate trusts the manifest.** Reuse share, licenses and disclosure are declared by the creator, not measured from the file.
4. **There is no ground truth.** No dataset links results to channels that actually lost monetization. Thresholds are calibrated against published examples and observed patterns, not outcomes.
5. **Without a key, older videos have no exact date and rounded view counts** until they are sampled. The About text is read from the public channel page (one page; none extra when the channel is given by @handle or channel link). The sample itself now covers the whole history.
6. **English first.** Narration labels are recognised in several languages, but stock-phrase lists, topic detection for sensitive personas and the rubrics are tuned for English.
7. **Users without a terminal are not served.**
8. **Out of scope for now:** Community Guidelines beyond spam, advertiser-friendly guidelines for single videos, external links and copyright.

## 8. Requirements for upcoming work

Order and status are in [ROADMAP.md](../ROADMAP.md). Each item below must also meet every principle in section 5.

### R1. Directory listings

Goal: a creator searching for a YouTube or originality tool in the place they already look finds Unslop.

- Already on the official MCP Registry. Listed on Glama, then on awesome-mcp-servers, then in the Claude plugin directory once the account requirement is met.
- Each listing uses the same one-line description and the same four tool names as the README.
- The README install section stays the single source of truth; listings link to it.

Done when: each listing is live and installs the current version.

### R2. Look-alike thumbnail check (shipped in 0.2.0)

Goal: close the first part of gap 1. Thumbnails are metadata the policy page says reviewers may look at.

What shipped:

- Compares the channel's thumbnails with a 64-bit perceptual hash. No model. The picture is not saved.
- Type: measured. Highest severity: **Low risk**. Basis: weak (no official example names thumbnail patterns), so it can never reach High risk by itself, and it is cleared when transcripts show the scripts differ.
- Reports counts and the look-alike group as evidence.
- The same font, colours and logo on a different picture each time is branding and passes.
- Thresholds live in `src/config.ts` (`thumbnailSimilarity`) and are printed by `explain`.
- Reads public thumbnails from `i.ytimg.com`, listed in the README's data section.

Still open:

- The threshold is strict on purpose, so a channel with one visual style and different pictures is not caught. Loosening it flagged a legitimate on-camera channel in calibration.
- The live thumbnail fetch in the CLI was verified with simulated responses. It needs one confirmed run against YouTube.

### R3. Transcripts and repeated scripts

**Status (2026-12-07): built, not released.** A test from a home connection on 8 videos of 4 channels found that every caption track is served only to a verified browser: the caption address returned an empty body 16 times out of 16, and a plain request for the page's "Show transcript" data was refused 3 times out of 3. The open-source tools that still fetch captions do it by generating the verification token or by presenting themselves as another YouTube app, which stays ruled out. The route chosen instead is the browser the user already has: Unslop starts the installed Chrome, hidden, with a temporary profile, opens the public video page and reads the transcript panel as a viewer would. The details are under "Decided" and "Requirements" below. It has passed tests against a local page in a real Chrome; it has not yet been confirmed against YouTube.

### R5a. Upload history, frames and comments without a key (built, not released)

- **Upload history.** The public uploads playlist page lists every video with its length and a rounded view count. Exact dates come from the feed for the newest 15 and from the video page for the sample.
- **Frames.** The preview pictures YouTube shows over the progress bar are public storyboard sheets on the image host: 40 to 300 frames a video, up to 320 x 180, 15 to 40 KB a sheet. The whole video is covered, the video itself is never downloaded, and each frame is kept only as a 64-bit hash. Downloading videos with a separate tool was considered and rejected: 50 to 500 MB and minutes per video, more blocking, and against the non-goal above.
- **Comments.** The first page of public comments per sampled video, text only, no author names. Lowest weight of any signal.
- **Rules for all three.** One request at a time (0.5 s apart; `--pace` sets 0.5 to 10 s for batch runs). An HTTP 429 ("too many requests") is waited out: Retry-After up to 120 s, or 10 / 30 / 90 s, at most 3 more tries per request and 5 minutes per run, and the report says how long it waited. Every other refusal, a consent or bot-check page included, is never retried: the read stops at the first one and the report says so. Switches: `--no-history`, `--no-frames`, `--no-comments`, `--feed-only`, and `fetch:` in the config. No third-party data service at runtime.
- **Machine cache.** The upload list (ids, titles, lengths, rounded views) is kept for up to 7 days, so a later run reads only the first page and new videos. Frame hashes are kept too, and the first page of comments of videos older than 14 days for up to 3 days. Sampled videos' watch pages (title, description, views) are read every run, so a fix shows at once. `--no-cache` turns all of it off.
- **Open before release.** Thresholds for reused footage and viewer complaints are first estimates; the calibration run decides whether they stay.


Goal: close gap 2. Make the strongest signal run for most users instead of the few who prepare a transcript folder.

**Decided (2026-12-07):**

- **No sign-in.** Unslop will not ask a creator to sign in to their YouTube account, even for their own captions. The official API offers no other way to download captions: it requires the owner's authorization.
- **Unslop reads public captions itself, by default, and the user picks nothing.** Sources are tried in order for each video: a file the user provided; this machine's cache; the public caption track, where YouTube still serves it to a plain request; the "Show transcript" panel of the public video page, read in the Chrome installed on the user's machine.
- **The browser route.** Chrome is started hidden with a new temporary profile that is deleted when the run ends. The user's own profile, tabs, cookies and accounts are never opened. `--show-browser` shows the window, to watch it or to answer a check from YouTube by hand. If Chrome is missing or the page refuses, the result is "could not be fetched".
- **Not done, by decision:** generating verification tokens, proxies or residential addresses, posing as another YouTube app, downloading video or audio, bundling a video downloader.
- **Sample.** About 12 videos spread evenly over the whole upload history, not only the newest, so that a reused outline shows between old and new uploads. When Shorts and long videos are checked apart, half of them are Shorts and half long videos, and scripts are compared only within a format. The whole transcript is kept: reading only the first minutes would save no time, because the page returns the transcript in one answer.
- **Architecture.** One repository. The scoring core is to be split into its own package so that a browser extension and a hosted version can reuse it; both of those come later.

**Requirements:**

- Fetching is on by default in the channel check. A flag and a config key turn it off, for users who want only official API traffic.
- Order of sources for each video: a file the user provided (their own script, or a caption file in `.srt`, `.vtt` or plain text) wins; then a transcript handed over by the agent; then the public caption track.
- Only caption text is read. No video or audio is downloaded. Fetched text is kept in a cache folder on the user's machine so that the next run only reads new videos; `--no-cache` turns that off. Nothing is uploaded.
- Requests are paced, limited to the sampled videos, and never retried in a loop: three pages at a time in the browser, and reading stops after three failures in a row. No proxy rotation and no forged credentials: when YouTube refuses, Unslop stops and says so.
- The report separates the cases that look alike, and never treats any of them as "No flags":
  - **Not available.** The video has no caption track.
  - **Could not be fetched.** The request was refused or the format changed. The report says how to bring a file instead.
  - **Could not be read.** A file was provided but could not be parsed or matched to a video.
  - **No speech.** The video has no narration to compare. Script repetition does not apply.
- When fewer than two of the sampled videos have a transcript, the script repetition line reads "Not measured" and gives the count and the reason.
- Automatic captions are noisy. Thresholds must be recalibrated on auto-generated text before script repetition from fetched captions is allowed to reach High risk, and the false-positive tests must include two different scripts on the same topic as auto-captions.
- The fetcher is isolated in `src/ingest/`, with its own tests, so a change on YouTube's side breaks one module and degrades to "could not be fetched".

**Documentation that must change in the same release:**

- README, "What it will not do": remove the line about not downloading captions from channels you do not own, and replace it with what is true (reads public caption text, downloads no video or audio).
- README, "Your data": list the caption requests, state that they go to `youtube.com` outside the official API, and show how to turn them off.
- `explain`: say where each transcript came from.
- README, "Your data": say plainly that a hidden Chrome is started, what it opens, what it never touches, and where the cache is.

**Accepted risks of this decision.** Recorded so they are not rediscovered later.

| Risk | Detail |
|---|---|
| Terms of service | YouTube's terms restrict automated access outside its API. The no-key channel lookup already makes one such request; this adds one or more per video |
| Breakage | The caption interface is undocumented and has changed before. Expect periods where fetching fails until a fix ships |
| Blocking | YouTube blocks most cloud provider addresses and rate-limits heavy home use. This is likely to make fetching unusable on the hosted endpoint (R4) |
| Trust and listings | A policy-compliance tool that reads YouTube outside the API may be questioned by directories or by users. The README must describe it plainly |

Done when: a creator can run one command on a channel handle and get a script repetition result, or a clear line saying why not.

### R5b. Sources check that knows the channel's genre (built, not released)

Goal: stop asking story and music channels for sources, and point out missing sources on factual channels.

- **Genre.** From the YouTube category the creator picked for each video (watch page or API). Education, Science & Technology and News & Politics are factual. Film & Animation, Entertainment, Comedy and Gaming are story. Music is music. At least 3 videos, and more than half of the videos with a category, must point to the same genre. Without categories, fixed genre words in titles and descriptions are used (story, tale, bedtime, fairy tale and similar). Otherwise the genre is "not clear".
- **User override.** `--genre` or `channel.genre` in the config wins over detection. The report always states the genre and the reason.
- **Factual channels** with 5 or more videos and sources on fewer than 20% of them get a fix ("add 2 to 3 source links under each video") with the most-viewed videos that lack sources. It is shown as a note and never changes the result.
- **Story and music channels:** the report says sources are not expected for this genre and are not counted against the channel.
- **Genre not clear and few sources:** the report suggests `--genre factual` if the channel explains real events.
- **Reused footage** on factual or unclear channels adds a hint to credit outside footage (source and license) in the description.
- **Known false positive.** A commentary or news channel filed under Entertainment is read as story. Override: `--genre factual`.
- **Open.** Not yet calibrated on real channels. The 40-channel rerun must count factual notes on monetized and non-monetized channels before this note may ever count toward the result.

### R4. Hosted MCP for chat apps (paid service)

**Decided (2026-12-07):** the hosted version is the commercial offering. The engine, CLI, MCP server and skills stay free and open source under the same license. At launch the hosted service runs the same checks and thresholds as the free tools. Features that exist only in the hosted service may be added later, and each will be specified here first.

Goal: close gap 7. Serve creators who use ChatGPT or Claude on the web.

- A remote MCP endpoint exposing the same four read-only tools, running the same engine and version as the npm package.
- Channel check works from a handle or link. The video gate works on text the user pastes; nothing reads the user's disk.
- Transcripts on this surface come from text the user or their agent provides. Public caption fetching (R3) is expected to be blocked from server addresses, so it must not be relied on here; test before launch and state the result.
- At launch the hosted service runs the published open-source engine unchanged, so a user can reproduce a hosted result with the free CLI. A later hosted-only feature must be labelled as such in the report.
- Accounts and billing exist only on this surface. The CLI never asks for either.
- Privacy statement written for this surface: what the server receives, what is kept for the account and for how long, and that channel data is not sold or used for anything but the report. The "runs on your machine" claim stays true for the CLI and must not be made for the hosted endpoint.
- Abuse limits: rate limit per client, and a cap on channel size per request.
- Hosted only (decided 2026-12-07): the channel judgment questions (could you tell the videos apart, does each video add something, is the material the channel's own, repeated emotional formula, title promise, presenter identity, synthetic content disclosure), answered by the service's AI with the videos it looked at. Shown apart from measured results, labelled as AI judgment, and never able to return High risk. Needs its own spec before any work.
- The same golden and calibration tests run against the hosted build before each deploy.
- Open questions: whose YouTube API quota it uses and where it is hosted. Pricing and plans are not part of this document.

Done when: a user with no terminal gets the same report for the same channel as the CLI gives.

### R6. Browser extension that runs the channel check (approved 2026-12-07)

Spec: `design/specs/2026-12-07-browser-extension.md`, issue #29. Depends on #26 (scoring core split).

Goal: close gap 7 for creators without a terminal, for free, in their own browser.

- A toolbar button opens a side panel on a YouTube channel or video page. "Check this channel" shows the same report as the CLI (R7): verdict, rules flagged, three fixes with evidence, then every check shown open with a status chip and a plain reason when it could not be checked, a Check again button on those rows, and what changed since the last check of the same channel (#148); limits, genre.
- Same engine and version as the npm package: the same snapshot gives the same result as `check --from`. No checks, thresholds or wording of its own.
- Reads only public pages, as the CLI's no-key mode, from the user's browser, paced, stopping at the first refusal. No sign-in is needed. The extension's own requests send no cookies. Transcripts are read by opening each video page in a background tab, as a viewer would (in Firefox, which does not draw a background tab, a small muted popup window that does not take focus, #144); that tab or window uses the browser's YouTube session if there is one, and the panel says so before the check (#127). An API key is optional and stays in the extension.
- Nothing leaves the machine: no server, no account, no telemetry; a button clears its data. Read-only on YouTube. Opening a video page to read its transcript can add it to the signed-in user's watch history or count a view, as when a person opens it.
- Minimal permissions: `www.youtube.com`, `i.ytimg.com`, `www.googleapis.com`, plus `storage` (and `sidePanel` on Chrome and Edge).
- Chrome, Edge and Firefox from the first version. Installed by hand from a zip on a GitHub release first; store listings are a separate step, only when the maintainer says it is stable.
- Not in the first version: the video gate and transcripts from user files.
- Order: Claude splits a browser-safe scoring core (#26), Grok builds the extension, then a live run in all three browsers against the CLI.

### R7. Report redesign: findings first, no score (approved 2026-12-07)

Spec: [design/specs/2026-12-07-report-redesign.md](../design/specs/2026-12-07-report-redesign.md). Issues #74, #75, #76.

- No 0-100 score in any output. On 59 popularity-matched pairs (0.3.0) it did not separate demonetized from monetized channels (AUC 0.56).
- Each rule carries a calibration label: Backed by calibration, Early signal, Policy rule, Not calibrated yet, Being calibrated. Markdown and JSON print it. The creator views (HTML report, side panel) do not: a flag from an Early signal or Not calibrated yet rule says "This check is new and may be wrong", and a Being calibrated rule says "Still in testing, not counted" (#148, [spec](../design/specs/2026-12-09-report-for-creators.md)).
- Creator views (#148): the answer and up to three things to do first, then every check open, ordered high risk, low risk, info, no flags, not checked. One status chip per rule: High risk · Fix first, Low risk · Worth fixing, Info · Good to know, No flags · Looks fine, Not checked · Try again. Rule names in creators' words in English and Vietnamese, the same in every output.
- The channel judgment questions leave the local product. They belong to the hosted version (R4), answered by the service's AI. The video gate keeps its judgment items.
- A self-contained HTML report with a share card the reader fills, written and opened after a terminal run; `--deep` reads every sampled video's transcript.
- In agents: a compact `summary` in JSON and MCP, and the report inline through MCP Apps where the host supports it.
- Result wording (#107, approved 2026-12-08, [spec](../design/specs/2026-12-08-verdict-levels.md)): the overall result is No flags, Needs fixing or Not enough data; each finding that fired is High risk (only calibrated code rules, as Stop was) or Low risk (as Fix first was), and low risk still needs fixing. JSON keeps its field names and `level` values and adds `severity` and `counts`; `--exit-code` keeps 0, 1 and 2.

### R8. Report language (approved 2026-12-08)

Spec: [design/specs/2026-12-08-report-language.md](../design/specs/2026-12-08-report-language.md). Issue #98.

The channel and draft reports can be read in Vietnamese with `--lang vi` (CLI, MCP, library). Language changes the words only; results are identical. Translations ship in the package, reviewed by a native speaker; no translation happens at run time. English stays the default. The HTML report and the MCP view carry both languages with a switch in the page.

- `--lang en|vi` on `check` (channels, drafts and gate stages) and `explain`; `lang` in the config file; `lang` on the MCP tools. An unknown code is an error that lists the supported ones.
- Results in Vietnamese: Chưa thấy lỗi (No flags), Cần sửa (Needs fixing), Chưa đủ dữ liệu (Not enough data). Each finding is Rủi ro cao (High risk) or Rủi ro thấp (Low risk).
- JSON keeps its English field names and values (verdict, level, status) in every language, so scripts and agents read it the same way; only sentences change.
- The HTML report holds every language in one file with an EN | VI switch made of CSS only; `--lang` picks the one shown first. Markdown, JSON and terminal output stay one language per run.
- Error messages stay in English.

### R5. Later candidates

Not yet specified in detail. Each needs its own requirements before work starts.

| Item | One-line intent |
|---|---|
| Evidence pack export | A document a creator can attach to a Partner Program application or appeal: what was checked, what was fixed, with evidence |
| `fix-plan` skill | Turn a channel report into a plan for the next ten videos |
| Policy change watch | Notice when the policy pages change and flag the checks that depend on the changed text |
| Open outcomes dataset | Opt-in only. Results paired with what happened to the channel. The only route to closing gap 4 |
| Visual reuse and footage checks | Measuring reused footage from the file, beyond the declared manifest |
| More languages | Stock phrases, sensitive-topic detection and rubrics beyond English |

## 9. Success measures

Unslop has no telemetry and will not add any, so every measure comes from public or in-repository sources.

| Measure | Source | Target |
|---|---|---|
| False positives on the allowed golden set | `npm test` | Zero, always. Release blocker |
| Not-allowed golden cases flagged | `npm test` | All that code can check. Release blocker |
| New false positives on the real-channel run | Manual run before each minor release | Zero |
| Wrong-call reports turned into fixtures | GitHub issues with the wrong-call template | Every confirmed report |
| Reach | npm downloads, GitHub stars, directory listings live | Track the trend; no target set yet |
| Real channels checked in calibration | Calibration notes | Grow beyond 10, across more styles and languages |

What cannot be measured today: whether a channel that followed the report kept or regained monetization. That needs the opt-in outcomes dataset.

## 10. Risks

| Risk | Effect | Mitigation |
|---|---|---|
| YouTube changes the policy wording or headings | Checks cite text that no longer exists | `docs/policy-map.md` records the read date; policy change watch is on the roadmap |
| The public feed, uploads page, video page or storyboard format changes, or YouTube refuses the requests | History, frames or comments stop being read | Each reader is its own module with tests, fails to a plain line in the report, and can be switched off; `--feed-only` and API key mode remain |
| Public caption fetching is blocked, breaks, or is challenged under YouTube's terms | Script repetition stops running by default; reputational risk for a compliance tool | Off switch, file and agent routes as fallback, no block evasion, plain disclosure in the README. See R3 |
| A report is read as a guarantee | A creator trusts "No flags" and loses monetization anyway | Fixed wording: "No flags" is not a pass; the number is labelled as an estimate |
| A report is used to attack someone else's channel | Reputational harm to a creator | Reports are framed for the owner; real channels are never named in the repository |
| The tool is used to tune content to pass | Becomes an evasion aid | Every suggested fix adds value (a source, an angle, original material, disclosure); evasion features are refused |
| Hosted endpoint weakens the privacy claim | Loss of trust | Separate, explicit privacy statement for the hosted surface |
| A paid hosted version makes the free tool look like a teaser | Loss of trust in an open-source project | Same engine, checks and thresholds in both at launch; hosted-only features are added on top and labelled, and the free tools stay free and open source |
| Thresholds are wrong | Missed cases or false alarms | Open thresholds, per-channel overrides, wrong-call reports become fixtures |

## 11. Open questions

1. Does public caption fetching work from the hosted endpoint at all, and if not, what does the hosted report say about scripts (R3, R4)?
2. On whose API quota does the hosted service run, and what does it keep per account (R4)?
3. What is the smallest outcomes dataset that would let a threshold be checked against reality, and how is consent recorded?
4. ~~Should a channel with no transcripts get a weaker headline than "No flags" when only metadata was checked?~~ Resolved by #123: when nothing fired and fewer than two transcripts were read, the result is "Not enough data".
