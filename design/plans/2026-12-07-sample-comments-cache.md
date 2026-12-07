# Plan: reuse sampled videos' comments between runs

Spec: [2026-12-07-sample-comments-cache.md](../specs/2026-12-07-sample-comments-cache.md). Issue #61.

1. Tests first in `test/publicpages.test.ts` (spec tests 1 to 5), with a `now` option so dates are fixed. Watch them fail.
2. `src/ingest/enrich.ts`: kind `comments`, version 1; reuse only for videos older than 14 days and entries younger than 3 days; turned-off comments never come from the cache; note in the report limits.
3. `src/ingest/youtube.ts`: pass `now` through; option comment.
4. README "Your data", `fetch.cache` comment, and `docs/PRD.md` R5a (machine cache bullet, also mirroring the Notion line added after #60).
5. Typecheck, full suite, build, example CLI. Live run on the same three channels as PR #60; close the PR if run 2 is not at least 10 s faster than PR #60's run 2 on any channel.
