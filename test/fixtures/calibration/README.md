# Calibration fixtures

Invented channels that reproduce detection gaps found when Unslop was run on real AI channels. Each file has the shape of a public channel feed: titles, dates and descriptions, no transcripts. No real channel, title or description is copied here.

| File | Pattern |
|---|---|
| `suffix-after-emoji` | The same suffix on 12 of 15 titles |
| `repeated-segment` | The same phrase at the start or after "\|" on 12 of 15 titles |
| `hashtag-suffix` | The same hashtags on 10 of 15 titles |
| `three-small-templates` | Three title templates of two videos each (6 of 15) |
| `exact-duplicate-titles` | Several videos with exactly the same title |
| `several-uploads-a-day` | Three or four uploads a day, hours apart |
| `sales-links` | Course, book and affiliate links under every video |
| `own-books-and-watch-next` | The channel's own site, "watch next" and social links |
| `same-link-every-video` | One outside link pasted under every video |
| `control-real-sources` | A clean channel with real per-video sources; must stay "No flags" |

`test/calibration.test.ts` runs them.
