# Unslop channel check: Dr. Ava Health (fictional)

**Needs fixing · 1 high risk, 1 low risk** · 2 of 4 measured rules flagged · 6 videos, 6 transcripts · data: file

Fix first: Expert claims on sensitive topics

Most serious: expert claims on sensitive topics.

## Fix these first

1. **Expert claims on sensitive topics** (High risk, hard rule): Remove the expert framing unless a real, named and credentialed person presents the video. Cite the professionals and sources instead of speaking as one.
   - The Weight Loss Trick Hospitals Hide (health topic with the wording "I'm a doctor")
   - Anxiety Gone in Seven Days (health topic with the wording "I'm a doctor")
   - Three Signs of Diabetes You Are Ignoring (health topic with the wording "I'm a doctor")
2. **Same script, new topic** (Low risk, measured): Write each script from its own research instead of filling a fixed outline. Start with the pairs listed as evidence: change the structure and the argument, not just the nouns.
   - "Anxiety Gone in Seven Days" and "The Weight Loss Trick Hospitals Hide" (39% of masked 5-word sequences are shared)
   - "Stop Taking This Common Medication" and "Anxiety Gone in Seven Days" (37% of masked 5-word sequences are shared)
   - "Three Signs of Diabetes You Are Ignoring" and "Anxiety Gone in Seven Days" (37% of masked 5-word sequences are shared)
3. **Signs of real human work** (Info, measured): List the sources for each video in its description, and say on the About page who makes the channel and how. This is the easiest evidence to show in a monetization review.

## Every rule, with what was found

| Rule | Result | Calibration | What was found |
|---|---|---|---|
| Same title pattern | No flags | Not calibrated yet | No title template is shared by three or more recent videos. |
| Look-alike thumbnails | Not measured | Early signal | Needs the thumbnails of at least 5 videos; read 0. |
| Same shots reused | Not measured | Not calibrated yet | Needs preview frames of at least 5 videos; read 0. |
| Mostly still images | Not measured | Being calibrated | Needs preview frames of at least 5 videos longer than a minute; read 0. |
| Same script, new topic | Low risk | Not calibrated yet | 6 of 6 scripts read like another one with the subject swapped. On average a script shares 37% of its phrasing with its closest sibling once names and numbers are masked. Shown as Low risk, not High risk: this rule is not backed by calibration yet. It still needs fixing. |
| Mass-produced uploads | No flags | Backed by calibration | Upload timing and descriptions do not look batch-produced. |
| Expert claims on sensitive topics | High risk | Policy rule | 6 video(s) pair a health, legal, financial or political topic with a claim of professional authority. |
| Viewers complain | Not measured | Not calibrated yet | Needs at least 5 videos with 5 or more public comments; read 0. |
| Signs of real human work | Info | - | Genre: not clear (neither the YouTube categories nor the words in the videos point to one genre). 0 of 6 descriptions cite sources; the About page is empty or very short. Pass --genre factual if this channel explains real events, so that missing sources are pointed out. |

## Limits

- This report shows how closely the channel lines up with YouTube's published monetization policies. It is not a prediction, and only YouTube decides monetization.
- The result is set by the most serious flag, not an average: one policy area is enough to lose monetization. A weak signal standing alone (titles, thumbnails, shared footage, still frames, viewer complaints) is shown as a note and does not set the result.
- Each rule says how far calibration backs it. On 59 popularity-matched pairs of demonetized and monetized channels (2026-12-07), only mass-production told them apart clearly; look-alike thumbnails pointed the right way; the other rules did not separate yet.
- YouTube publishes no numeric thresholds for any of this. Every threshold here is Unslop's own and can be changed in the config.
- Thumbnails were not compared: fewer than 5 could be read. They are read when a channel is fetched, so a snapshot saved by an older version has none.

<sub>unslop-channel <version>. Not affiliated with YouTube.</sub>
