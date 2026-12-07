# Reuse sampled videos' comments between runs

Issue: #61. Found in #42 (PR #60). PRD: R5a (comments without a key). Ingestion only; no scoring or threshold change, so no calibration gate.

## Why

With the upload history and preview frames cached, a second no-key run on three large public channels still took 45 to 52 s (PR #60). For each of the 30 sampled videos Unslop reads two pages, spaced 0.5 s apart: the watch page and the first page of comments. The comments request is the only part that can be reused safely.

## What is not cached, and why

The watch page is read every run. It gives the title, description and view count, and those are what a creator changes after reading a report (adding sources, fixing a title). A rerun after a fix must see the fix. A cached description would report the old problem as still there. The watch page also carries the comments token that the comments request needs.

## What changes

1. After the comments of a sampled video are read, keep them in the machine cache (kind `comments`, keyed by video id): `{ version, readAt, comments: string[] }`. Only the comment text the check already uses; no commenter names or handles, as today.
2. Next run, the cached comments are used instead of the request when both hold:
   - the video was published more than 14 days before the run (newer videos still get most of their comments), and
   - the entry is less than 3 days old.
   Otherwise the comments are read again and the entry replaced.
3. "Comments are turned off" comes from the watch page, which is read every run, so it is never cached.
4. `--no-cache` and `fetch.cache: false` turn this off. The report limits say "Comments of N videos came from this machine's cache (read within the last 3 days)."
5. A cache file that cannot be read or parsed is ignored; one that cannot be written only makes the next run slower.

## What it costs

- Comments on videos older than 14 days can be up to 3 days old. The viewer-complaints signal is the weakest one, never goes below Fix first, and counts videos with several complaints, so a few missing new comments rarely change it.
- Deleting or hiding a comment does not show for up to 3 days. The report's fix already says not to delete or hide comments.

## Expected gain

Up to one request (0.5 s pacing plus the response) for each sampled video older than 14 days, so roughly 15 to 25 s on a 30-video sample. The live run decides; if the gain is under 10 s on all three channels, the change is not worth its staleness and the pull request is closed.

## Tests (written first)

With a temporary `UNSLOP_CACHE_DIR` and a stub page fetcher that counts requests:

1. A second run makes no comments request for sampled videos older than 14 days and returns the same comments; the watch pages are still read.
2. A video published 14 days ago or less has its comments read again.
3. An entry older than 3 days, of another version, or a broken file is not used.
4. With the cache off, every comments page is read and nothing is written.
5. A video whose comments were turned off since the last run is reported as turned off, not with the cached comments.

## Done when

The tests pass with typecheck, the full suite and build; a live rerun on the same three public channels as PR #60 shows run 1 and run 2 times, with the same verdict and score.
