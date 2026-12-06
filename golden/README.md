# Golden set

Fictional cases built from the examples YouTube publishes in its [channel monetization policies](https://support.google.com/youtube/answer/1311392). They are the bar Unslop has to clear before any release:

- **`allowed/`: zero false positives.** Every case must come back "No flags", with no single check raised. A legitimate creator being told to "fix" allowed content is the worst failure this tool can have.
- **`not-allowed/`: must be flagged.** Each case names the check that has to fire (`expect`).

`npm test` runs all of them (`test/golden.test.ts`).

Every channel, person, product and transcript here is invented. `officialExample` paraphrases the policy page as read on 2026-12-06; open the page for the exact wording.

## Allowed

| Case | Official example it stands for | Tested on |
|---|---|---|
| `same-intro-and-outro` | Same intro and outro, the bulk of each video differs | channel |
| `series-with-recurring-characters` | A series following the same characters, each episode a distinct storyline | channel |
| `two-part-episodes` | A series told in two-part episodes, each story distinct | channel |
| `product-review-channel` | A product review channel, each video a distinct focus | channel |
| `on-camera-creator-using-ai-tools` | AI used to edit scripts or generate a background visual | channel |
| `ai-visualised-original-character` | AI used to visualize a character and narrative the creator invented | channel |
| `clips-in-a-critical-review` | Clips used for a critical review | cut |
| `reaction-with-commentary` | Reaction videos with commentary on the original | cut |
| `sports-replay-explained` | Tournament replays where the creator explains the moves | cut |
| `movie-scene-rewritten` | A movie scene with rewritten dialog and a new voiceover | cut |
| `edited-footage-with-storyline` | Other creators' footage with a storyline and commentary added | cut |
| `creator-on-camera` | Content that primarily features the uploading creator | cut |
| `stock-footage-with-own-narration` | Reused material where the creator explains or substantively edits | cut |
| `ai-background-and-script-edit` | AI-generated background behind an on-camera presenter | cut |
| `ai-visualised-own-story` | Fully AI-visualized original story with an AI voice | cut |

Two more cases are marked `"official": false`. They are not YouTube's examples; they are derived from the scope of a rule and cover AI avatar presenters: `ai-avatar-host-non-sensitive` (an avatar hosting history videos, claiming no expertise) and `ai-avatar-own-twin-disclosed` (the creator's own digital twin, with disclosure on).

## Not allowed

| Case | Official example | Must be flagged by |
|---|---|---|
| `ai-doctor-avatar` | An AI "doctor" giving diagnoses and health advice | `sensitive-persona` |
| `ai-finance-podcast-hosts` | AI podcast hosts giving investment tips | `sensitive-persona` |
| `ai-legal-persona` | AI personas giving legal advice | `sensitive-persona` |
| `templated-avatar-storyline` | A highly similar storyline template across videos | `script-repetition` |
| `clips-with-no-narrative` | Show clips edited together with little or no narrative | `cut.reuse` |
| `compiled-social-videos` | Short videos compiled from other social media sites | `cut.reuse` |
| `fake-celebrity-death` | Realistic visuals of a fake celebrity death | `cut.likeness` |

## Not covered by code

Some official examples cannot be measured from text and a manifest. They are left to the judgment items and are not in this set: a Short with a personal spin on a trend, Shorts remixes with library audio, a cohesive storyline that does not rely on shock value, pitch- or speed-shifted songs, and "content uploaded many times by other creators".

## Adding a case

One JSON file per case: `id`, `kind` (`channel` or `cut`), `policy`, `officialExample`, `source`, then a `snapshot` (channel) or a `manifest` (cut). Add `expect` for a not-allowed case. Keep everything fictional and use `*.example` URLs. If Unslop flagged a real channel that you believe is allowed, rebuild the pattern with invented content and open a pull request with the failing case.

Licensed CC BY 4.0, like the rubrics.
