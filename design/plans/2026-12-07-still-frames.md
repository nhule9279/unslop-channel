# Plan: still frames as a repetition signal (#71)

Spec: `design/specs/2026-12-07-still-frames.md` (approved 2026-12-07).

1. **Held-image measure** in `src/checks/stills.ts`: `heldImages(frames, cfg)` returns held share, distinct held pictures, minutes and needed pictures. Test (`test/footage.test.ts`): runs measured against the run's first frame; hold minimum from the interval; distinct pictures clustered across the video; a 4-minute video needs 4.
2. **Signal `still-frames`**: Fix first at most, Not measured under 5 videos with frames, Shorts and videos under 10 frames left out, metrics as in the spec. Tests: slideshow channel flags; fixed camera, fixed camera with drift and cutaways, podcast cover, fast-cut documentary and 3-of-30 mixed channel do not.
3. **Config and explain**: `thresholds.stillFrames` in `src/config.ts`; new `src/explain.ts` entry; the visual-reuse summary drops the still sentence, `meanStillShare` stays. Test: explain lists the signal; visual-reuse metrics keep `meanStillShare`.
4. **Channel wiring** in `src/channel.ts`: add to the signal list and `WEAK_BASIS`; music genre makes it Info. Tests (`test/golden.test.ts` and `test/channel.test.ts`): lone flag is a note and the result stays No flags; with templated scripts the result is Fix first, never Stop; music is Info; golden allowed cases stay clean.
5. **Verify**: typecheck, test, build, example CLI.
6. **Calibration gate** on the 59 scorable matched pairs from saved snapshots (maintainer's machine): flags N and M, pairs, sign test, AUC for the new measure and for `meanStillShare`; set `reviewShare` so about 1 in 10 monetized channels or fewer is flagged. Numbers go in the PR.
