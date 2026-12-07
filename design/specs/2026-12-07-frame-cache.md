# Cache preview-frame hashes between runs

Issue: #22. Roadmap: 0.3.0 follow-up. Small change to ingestion; no scoring or threshold change, so no calibration gate.

## Why

A rerun on the same channel went from 85 to 72 seconds with transcripts cached. Most of the remaining time is the storyboard sheets: up to `fetch.maxSheetsPerVideo` (12) image requests for each of about 27 sampled videos. The frames of a published video almost never change, so they are safe to keep.

## What changes

- After the frames of a video are read, store `{ version, maxSheets, intervalSeconds, hashes }` as JSON in the existing machine cache, kind `frames`, keyed by video id (`UNSLOP_CACHE_DIR` or `~/.cache/unslop-channel`). Only 64-bit hashes are stored, never a picture, as today.
- Before reading frames, use the cached entry when its `version` matches the current hash format and its `maxSheets` matches the current setting. Otherwise read the sheets again and overwrite.
- Store only complete reads. If any sheet failed or could not be decoded, nothing is cached, so a bad run is not frozen in.
- `--no-cache` (and `fetch.cache: false`) turns this off, as it does for transcripts. Its help text changes from "transcript cache" to "cache on this machine".
- A cache file that cannot be read or parsed is ignored; a cache that cannot be written only makes the next run slower.
- The snapshot notes say how many videos' frames came from the cache, as the transcript line already does.

## What does not change

- The watch page is still fetched for every sampled video, because views, dates and comments come from it. Only the storyboard image requests are saved.
- Comments are not cached here. Whether caching them is the fix for the unstable comment signal is decided in #23.
- No expiry. A creator who re-edits a video in Studio can run with `--no-cache`.

## Tests (written first)

With `UNSLOP_CACHE_DIR` set to a temporary folder and a fake image fetcher that counts calls:

1. A second `enrichSample` on the same snapshot returns the same frame hashes and makes no image requests.
2. With the cache off, the second run makes the same requests as the first.
3. When one sheet fails, nothing is written, and the next run reads the sheets again.
4. A cached entry with a different `maxSheets` or `version` is not used.
5. A corrupt cache file is ignored and replaced.

## Done when

Tests above pass with typecheck, the full suite and build; one live rerun on a real channel shows the time saved, reported in the pull request.
