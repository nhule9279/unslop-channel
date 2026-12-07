# Cache the upload history between runs

Issue: #42. Found in #39. Ingestion only; no scoring or threshold change, so no calibration gate.

## Why

Without a key, the whole upload history is read from the public uploads playlist, one page of about 100 videos at a time, with requests spaced 0.5 s apart. Measured on the maintainer's machine (#39): 8 s for a 405-video channel, 13 s for 557, 39 s for 2000. It is the same list on every run, apart from the newest videos.

## What changes

1. After a full read, keep the list in the machine cache (kind `uploads`, keyed by channel id): `{ version, readAt, reachedEnd, videos: [{ id, title, durationSeconds, views }] }`, newest first. Only what the playlist already gives; nothing new is collected.
2. On the next run, always read the first page. Keep paging only until a page holds a video already in the cache, then put the cached videos after the fresh ones (no duplicates). A channel that posted a few videos since the last run costs one page instead of twenty.
3. The cached list is used only when it is less than 7 days old and was read to the end (or to the `--max-videos` limit it was read with). Otherwise the history is read in full, as today, and the cache replaced.
4. Every sampled video already gets its own watch page read. Its title and views from that page now replace the listed ones, so a title the creator changed since the cache was written is still checked as it is now.
5. `--no-cache` and `fetch.cache: false` turn this off. The report limits say "Upload history: N new videos read, the rest from this machine's cache (read X days ago)."
6. A cache file that cannot be read or parsed is ignored; one that cannot be written only makes the next run slower.

## What it costs

- Older videos' titles and rounded view counts can be up to 7 days old. They are used only to pick the 10 most viewed older videos for the sample; once picked, their title and views come from their own page (point 4).
- A video deleted or made private since the cache was written can be picked for the sample. Its page then fails to read and it is skipped, as a failed read is today.

## Tests (written first)

With a temporary `UNSLOP_CACHE_DIR` and a stub page fetcher that counts requests:

1. A second run with the same history reads one page and returns the same list.
2. With 3 new videos on top, the second run reads one page and the list has the 3 new videos first, then the cached ones, with no duplicates.
3. A cache older than 7 days, one not read to the end, one with another `--max-videos`, or a broken file is not used.
4. With the cache off, every page is read and nothing is written.
5. A sampled video whose title changed on its watch page is checked with the new title.

## Done when

The tests pass with typecheck, the full suite and build; a live rerun on three large public channels (named only in the project chat) shows the time for the upload history before and after, in the pull request.
