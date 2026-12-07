Issue: #90

# Four more checks for a draft: same template, competitor copying, title promise, ad suitability

Status: approved by the maintainer on 2026-12-07, with automatic competitor search on (switch to turn off) and ad suitability in English first. Builds on `2026-12-07-check-draft.md` (round 1, approved: `check` detects a draft, never asks, notes never change the verdict). File-based measurements (outside footage share, still pictures, narration coverage) stay in round 2.

Related: PRD 6.2 Video gate; still-frames spec (#71, the `scored: false` pattern); genre-aware sources (#52); report redesign (no score); roadmap item 2 (public captions by default). New measures and new thresholds: every item below needs the calibration gate before it can return Stop.

## Shared ground

- **The draft's channel.** Items 1 and 3 compare the draft with the channel's published videos. The channel comes from the unlisted link (round 1), else `--channel @handle`, else `channel:` in `unslop.config.yaml`. With none of these, items 1 and 3's channel part are Not checked, with a note saying how to name the channel. Never asked.
- **Transcripts of published videos** come from the existing readers (public captions, the creator's own files win), at the channel check's sample size, cached as today.
- **Competing videos** (item 2) come from `--vs`, or the agent, or the automatic search in item 2.
- **Calibration before Stop.** Each new measure ships with `scored: false`: it can report Fix first, never Stop, until a calibration run on the matched pairs shows it separates and has an acceptable false-positive rate on the golden allowed cases. Turning `scored` on is a separate, reviewed change.

## 1. Same template as the channel's recent videos

**Question:** is this draft one more copy of the channel's formula, with the subject swapped?

**What the calibration actually showed (honest basis).** On the 59 matched pairs, the separating signal was mass-production of *uploads* (bursts, boilerplate descriptions: 19 / 4, p 0.003). Script repetition across published videos did *not* separate (10 / 13, AUC 0.50). So "same template" at the draft stage is not yet backed by our data. It has a strong basis in policy ("one story template over and over", "mass-produced from generic templates"), so it is worth building, but as a weak signal until calibrated.

**What is measured** (draft vs each of the channel's last N transcripts, default 12):

1. **Shared phrasing, subject masked:** the existing `compareScripts` similarity (masked 5-word sequences, shared intro and outro removed). Reused as is.
2. **Same outline:** a new measure. Each sentence becomes a skeleton: its first 4 tokens after masking names, numbers and topic nouns. The outline share is the longest in-order run of matching skeletons, divided by the draft's sentence count. Catches "same beats, reworded" that shingles miss.
3. **Same opening after the intro:** the shared channel intro (sequences in the first 60 words of at least half the videos) is removed first, as YouTube allows a recurring intro. Then the next 80 words are compared. Reported as evidence only, never a flag on its own.
4. **Length:** reported ("11:42, your last 12 videos are 11:20 to 12:05"), never scored, as today.

**Result:** Fix first when (1) is at or above `scriptRepetition.review` against any recent video, or (2) is at or above `outline.review` (start 0.5) against at least 3 recent videos. Evidence: the closest videos with their shares and 2 matching skeleton lines. Stop stays where it is today: (1) at or above `scriptRepetition.fail` (already a code rule in the script gate). Outline and opening never Stop until calibrated.

**Fix text:** "This draft follows the same outline as [videos]. Build it from its own question and research: a different order, different evidence, a point your other videos did not make."

**Calibration:** leave-one-out on the transcript pilot snapshots (`calibration/transcript_pilot_v1`, already in project files) and the 59 matched pairs: each channel's newest video is the draft, the 12 before it are the channel. Report N vs M flag rates, sign test, AUC, and the golden "series with recurring characters" and "review channel" cases, which must stay No flags.

**Must not flag:** a series with a recurring format and its own content per episode; a shared intro/outro; a list format whose items differ; uniform length.

## 2. Copying a competitor's video on the same topic

**Question:** is the script mostly someone else's video, re-read or lightly reworded? This is the reused-content policy ("reading out someone else's content", "near-verbatim re-uploads").

**Competing videos:** `--vs` links; else the agent's picks; else an automatic search from the user's machine: YouTube's public search page for the draft title, top 5 long-form results from the last 3 years, excluding the draft's own channel. The search is paced like other reads, stops at the first refusal, and can be turned off (`--no-search`, `fetch.search: false`). It is a new kind of request (search page), same risk class as the accepted no-key mode; the README must say so. With an API key, `search.list` is used instead.

**What is measured** (draft vs each competitor's public transcript):

1. **Near-verbatim:** share of draft words inside runs of 12 or more words identical to the competitor's transcript (unmasked), the existing `verbatim` measure. Strong basis.
2. **Reworded copy:** masked 5-word sequence similarity, as in item 1.
3. **Same outline:** the skeleton measure from item 1.

**Result:**
- (1) at or above `verbatim.blockShare` (0.2) → Stop, *after* calibration; Fix first until then. (1) at or above `verbatim.warnShare` → Fix first.
- (2) or (3) at review level → Fix first, weak basis (popular topics share facts and order naturally).
- Quoting with commentary is allowed: runs inside quotation marks in the script, or under a "Quote:" label, are left out of (1).
- Competitor transcript not readable → that competitor is Not checked, named in the limits.

**Fix text:** "[n]% of the script repeats [video] word for word. Write it from your own research, and add what you think, found or tested."

**Calibration:** pick 40 videos from the matched pairs, run the automatic search on their titles, and measure (1)-(3) against the top results. Expected near-verbatim on genuine videos is close to 0; the Stop threshold is set only once the false-positive count on monetized channels is known.

## 3. Does the title promise what the script delivers

**Question:** misleading metadata (spam policy) and "video does not deliver what the title promises".

**What is measured, by code:**
1. **Number promise:** a number in the title ("7 facts", "10 reasons") vs the number of list items the script actually has (numbered sentences, "number five", "the next one"). Mismatch → Fix first.
2. **Topic words:** the title's content words (nouns, names) found in the script. Under half found → Fix first ("The title talks about X; the script never mentions it").
3. **Dramatic promise words:** "banned", "exposed", "illegal", "the truth they hide", "shocking" and the like (fixed, open list). Present in the title → not a flag by itself; it triggers the existing `title-promise` judgment item with the evidence lines so a reviewer checks whether the script backs it.
4. **Thumbnail:** code cannot read text or meaning in a picture without adding OCR or a vision model, so the thumbnail part is **not measured**. A note says so. In the agent path, the independent reviewer looks at the thumbnail (judgment, labelled as such). OCR is left for later, if wanted.

Never Stop: wording heuristics are Fix first at most, in every case.

## 4. Ad suitability (yellow icon), separate from monetization risk

**Question:** will this video likely get limited ads under YouTube's [advertiser-friendly content guidelines](https://support.google.com/youtube/answer/6162278)? This is about ads on one video, not about the channel losing monetization, so it is reported apart.

**Report:** its own section and label, never part of the draft verdict, never Stop, never in the top fixes:
"Ads on this video: **Likely full ads** / **May be limited** / **Likely limited**", with the lines that triggered it. Always followed by: "YouTube decides ad suitability from context. This is a word and topic check, not a prediction."

**What is measured** (title, description, script; thumbnail text is not readable, see item 3):
1. **Profanity**, from the guidelines: strong profanity in the title → Likely limited; moderate profanity in the title → May be limited; profanity at the start or across most of the script → May be limited; occasional profanity in the script → Likely full ads; "hell", "damn" or obscured words → no effect. Fixed, open word lists, graded strong/moderate.
2. **Topics**, the guideline categories (violence, adult content, shocking content, harmful acts, hateful content, recreational drugs, firearms, controversial issues, sensitive events, enabling dishonest behaviour, tobacco): open word lists per category. A category with several hits in the title or the first minute of the script → May be limited, with the category name and lines. Hits only deep in the script → listed, no change.
3. **Context lowers the level:** the guidelines allow news, documentary and educational treatment. When the genre is factual (genre spec #52) or the draft has sources, topic hits in the script body are listed but the level stays Likely full ads unless the title also carries them.

Languages: English word lists first. Vietnamese and others follow the roadmap item "more languages"; until then a non-English script gets "Not checked (language)".

## What none of these may do

- Ask the user anything.
- Turn a note into a verdict, or let ad suitability change the draft verdict.
- Return Stop from a new measure before its calibration is reviewed.
- Guess whether AI made anything.
- Claim to know YouTube's decision: always "may", with the evidence.

## Tests (written first, fictional data)

1. Templated fixture channel (planets, subject swapped): newest video as draft → item 1 Fix first, evidence names the closest videos; outline share above 0.5 against 3 or more.
2. Series with a recurring format and its own content per episode → item 1 No flags.
3. Shared 30-second intro on every video, different bodies → No flags.
4. Draft that reads a competitor transcript for 30% of its words → item 2 Fix first (`scored: false`), and Stop only when the config turns scoring on.
5. Same, but the copied part is in quotation marks with commentary around it → excluded from near-verbatim.
6. Search refused → competitors Not checked, named in the limits, no retry.
7. "Top 10 facts about Venus" with 7 list items → item 3 Fix first; with 10 → nothing.
8. "The truth they hide about X" → judgment item listed with evidence, no measured flag.
9. Title with strong profanity → ads Likely limited; same word only once deep in the script → Likely full ads; draft verdict unchanged in both.
10. Factual documentary about a war with sources, neutral title → ads Likely full ads, categories listed.
11. Golden allowed cases → items 1-3 No flags; ads section present, never changes the verdict.

## Order of work

1. Skeleton (outline) measure and item 1 on top of `compareScripts`; calibration run, results to the maintainer.
2. Item 3 (title vs script) and item 4 (ad suitability), both pure text, no new requests.
3. Item 2: search reader, competitor transcripts, then calibration.

## Decided by the maintainer (2026-12-07)

1. `check` searches YouTube for competing videos automatically; `--no-search` and `fetch.search: false` turn it off.
2. Ad suitability ships with English word lists first; other languages get "Not checked (language)" until their lists exist.
