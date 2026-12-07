# Policy map

What Unslop checks, mapped to what YouTube has published. Read on 2026-12-06 from the English help pages. The pages change, and this file is a paraphrase, so open the page before relying on a line here.

Licensed CC BY 4.0.

## The short version

YouTube's published policies do not ban faceless channels, AI voices, AI visuals or AI avatar presenters. The same rules apply to an on-camera creator who uses AI for scripts, b-roll or dubbing. What loses monetization is a channel whose videos are interchangeable, that leans on a repeated emotional formula, or that borrows material without adding anything significant. The [policy page](https://support.google.com/youtube/answer/1311392) says that when automated tools or templates are used, the final product must still show the creator's creative vision and provide educational or entertainment value.

## Policies and where Unslop covers them

| Policy (current heading) | Core idea | Applies to | Unslop |
|---|---|---|---|
| [Generic or Repetitive Content](https://support.google.com/youtube/answer/1311392) | Looks template-made, or feels repetitive after several videos in a row from the same channel | Channel | `title-templating`, `thumbnail-similarity`, `visual-reuse`, `script-repetition`, `mass-production`; judgment `interchangeable-videos` (hosted); script gate `script.repetition` |
| [Reused content](https://support.google.com/youtube/answer/1311392) | Repurposes existing content without significant original commentary, substantive modification, or educational or entertainment value. Applies even with permission; separate from copyright | Channel as a whole | script gate `script.verbatim`; cut gate `cut.reuse`, `cut.rights`; judgment `reused-content` (hosted) |
| [Unsatisfying or Off-putting Content](https://support.google.com/youtube/answer/1311392) | Emotionally manipulative formulas, mimicking existing formats until videos feel interchangeable, shock for views, deceptive imagery | Channel | pitch gate; judgments `shock-formula` (hosted), `information-novelty` (hosted), `pitch-no-deception`, `script-promise-payoff` |
| [AI Personas Related to Sensitive Topics](https://support.google.com/youtube/answer/1311392) | AI persona presenting as a human expert giving health, legal, financial or political advice | Channel | `sensitive-persona`; script gate `script.fake-expert` |
| [Spam policy](https://support.google.com/youtube/answer/2801973) | Includes automated or synthetic mass-production, scraped content, detection evasion and malicious clickbait. Can lead to suspension of monetization or termination | Video and channel | `mass-production`; judgments `title-promise` (hosted), `script-packaging-delivers`, `cut-own-voice-and-look` |
| [Disclosing use of GenAI content](https://support.google.com/youtube/answer/14328491) | Realistic AI-generated or altered content must be disclosed at upload | Video | cut gate `cut.disclosure`, `cut.likeness`, `cut.avatar`, `cut.voice-clone`; judgment `ai-disclosure` (hosted) |

Channel judgment items marked (hosted) are answered only in the planned hosted version; the local channel check reports what code measures.

"Inauthentic content" was the name of the first policy between July 2025 and mid-2026. The page now uses the headings above.

## What reviewers look at

The policy page says reviewers cannot check every video and may focus on a channel's main theme, most viewed videos, newest videos, biggest proportion of watch time, video metadata (titles, thumbnails, descriptions) and About section. It calls these examples only.

Unslop samples the newest videos plus the most viewed older ones for that reason. Watch time is only visible to the channel owner, so it is left to the `interchangeable-videos` (hosted) judgment item.

## What is not known

Being clear about this is the point of the project.

- **There are no published numbers.** No count of videos, no similarity percentage, no upload frequency. Every threshold in Unslop is our own choice and is configurable.
- **YouTube does not say which videos caused a decision.** Reasons creators give for losing monetization (title patterns, thumbnail layouts, one AI voice) are their own guesses.
- **Title and thumbnail patterns have no official example of their own.** The page only says metadata is something reviewers may look at. So title templating and look-alike thumbnails are flags in Unslop, never a verdict by themselves.
- **A report is an estimate against published policy.** It is never a statement about what YouTube will do.

## Common beliefs with no support in the published policy

- "Showing your face makes a channel safe." The reused content policy lists the creator being visible as one way to show the content is yours. It is not a requirement, and nothing says it protects against the other policies.
- "An AI voice is the risk." The policy's own allowed examples include AI used for scripts and visuals in service of an original story. The Spam policy's mass-production example is a combination: the same music, repetitive AI imagery and AI-read scripts across many videos.
- "Turning on the AI label hurts monetization." The disclosure page says disclosure alone does not limit a video's audience or its eligibility to earn. The Spam policy adds that disclosure is not a free pass either.
- "Add a fixed percentage of commentary and you are fine." No percentage appears anywhere.

## AI avatar presenters

Nothing in the published policy bans a synthetic presenter. Three published rules bear on one:

- **Sensitive topics.** An AI persona that presents itself as a human expert giving health, legal, financial or political advice cannot monetize (`sensitive-persona`, judgment `persona-authenticity` (hosted)).
- **Real people.** The disclosure page requires disclosure when content makes a real person appear to say or do something they did not. It lists cloning your own voice as exempt; it does not list a video twin of yourself. `cut.avatar` blocks an avatar of someone else without recorded permission or without disclosure, and warns for an undisclosed twin of yourself.
- **Repetition.** An avatar reading near-identical scripts is treated like any other templated channel (`script-repetition`).

## Out of scope for now

Community Guidelines beyond spam (violent or graphic content, harassment, medical and election misinformation, child safety, impersonation), advertiser-friendly guidelines for individual videos, what a thumbnail shows (only how alike a channel's thumbnails are is measured), external links, and copyright. These matter, and they are candidates for later versions.
