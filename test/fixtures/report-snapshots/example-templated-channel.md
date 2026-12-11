# Unslop channel check: Cosmic Countdown (fictional example)

**Needs fixing · 1 high risk, 3 low risk** · 4 of 5 measured rules flagged · 12 videos, 12 transcripts · data: file

Fix first: Mass-produced uploads

Most serious: mass-produced uploads.

## Fix these first

1. **Mass-produced uploads** (High risk, measured): Space uploads out and publish only what has been reviewed. Write a description for each video that says what this video covers and where its facts come from.
   - [Top 7 Facts About Venus That Will Blow Your Mind](https://youtu.be/tmpl0000001) (published 4 min after "Top 10 Facts About Mars That Will Blow Your Mind")
   - [Top 10 Facts About Jupiter That Will Blow Your Mind](https://youtu.be/tmpl0000002) (published 4 min after "Top 7 Facts About Venus That Will Blow Your Mind")
   - [Top 12 Facts About Saturn That Will Blow Your Mind](https://youtu.be/tmpl0000003) (published 4 min after "Top 10 Facts About Jupiter That Will Blow Your Mind")
2. **Same script, new topic** (Low risk, measured): Write each script from its own research instead of filling a fixed outline. Start with the pairs listed as evidence: change the structure and the argument, not just the nouns.
   - "Top 10 Facts About Mars That Will Blow Your Mind" and "Top 7 Facts About Venus That Will Blow Your Mind" (100% of masked 5-word sequences are shared)
   - "Top 10 Facts About Mars That Will Blow Your Mind" and "Top 10 Facts About Jupiter That Will Blow Your Mind" (100% of masked 5-word sequences are shared)
   - "Top 10 Facts About Mars That Will Blow Your Mind" and "Top 12 Facts About Saturn That Will Blow Your Mind" (100% of masked 5-word sequences are shared)
3. **Same title pattern** (Low risk, measured): Give each video its own question or claim in the title, and make sure the script is not the same outline with the subject swapped. Run the check again with transcripts to confirm.
   - [Top 11 Facts About Io That Will Blow Your Mind](https://youtu.be/tmpl0000011)
   - [Top 10 Facts About Ceres That Will Blow Your Mind](https://youtu.be/tmpl0000010)
   - [Top 8 Facts About Europa That Will Blow Your Mind](https://youtu.be/tmpl0000009)

## Every rule, with what was found

| Rule | Result | Calibration | What was found |
|---|---|---|---|
| Same title pattern | Low risk | Not calibrated yet | 12 of 12 recent titles share one template, and the scripts behind them also repeat. Shown as Low risk, not High risk: this rule is not backed by calibration yet. It still needs fixing. |
| Look-alike thumbnails | Low risk | Early signal | 12 of 12 recent thumbnails share one layout, and the scripts behind them also repeat. |
| Same shots reused | Not measured | Not calibrated yet | Needs preview frames of at least 5 videos; read 0. |
| Mostly still images | Not measured | Being calibrated | Needs preview frames of at least 5 videos longer than a minute; read 0. |
| Same script, new topic | Low risk | Not calibrated yet | 12 of 12 scripts read like another one with the subject swapped. On average a script shares 100% of its phrasing with its closest sibling once names and numbers are masked. Shown as Low risk, not High risk: this rule is not backed by calibration yet. It still needs fixing. |
| Mass-produced uploads | High risk | Backed by calibration | 9 of 11 uploads came less than 10 minutes after the previous one; 12 of 12 videos went up 3 or more within 24 hours; 100% of descriptions say nothing specific to their video. Daily batches and boilerplate descriptions are notes only: they do not count toward a flag. |
| Expert claims on sensitive topics | No flags | Policy rule | No video pairs a sensitive topic with a claim of professional authority. |
| Viewers complain | Not measured | Not calibrated yet | Needs at least 5 videos with 5 or more public comments; read 0. |
| Signs of real human work | Info | - | Genre: factual (words like "facts about" and "study" in 12 of 12 sampled videos). 0 of 12 descriptions cite sources; the About page is empty or very short. On its own this is a note: it does not change the result. |

## Limits

- This report shows how closely the channel lines up with YouTube's published monetization policies. It is not a prediction, and only YouTube decides monetization.
- The result is set by the most serious flag, not an average: one policy area is enough to lose monetization. A weak signal standing alone (titles, thumbnails, shared footage, still frames, viewer complaints) is shown as a note and does not set the result.
- Each rule says how far calibration backs it. On 59 popularity-matched pairs of demonetized and monetized channels (2026-12-07), only mass-production told them apart clearly; look-alike thumbnails pointed the right way; the other rules did not separate yet.
- YouTube publishes no numeric thresholds for any of this. Every threshold here is Unslop's own and can be changed in the config.

<sub>unslop-channel <version>. Not affiliated with YouTube.</sub>
