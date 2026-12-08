# Working on Unslop: guide for coding agents

This file is for every coding agent that works on this repository (Claude Code, Grok Build, Codex and others) and for human contributors. It adds a workflow on top of [CONTRIBUTING.md](CONTRIBUTING.md), whose ground rules are binding: scores computed by code, a false-positive test for every check, fictional or public fixtures only, no evasion features, no promises, English.

## Commands

```bash
npm install
npm run typecheck
npm test            # Node 22.18+
npm run build
node dist/cli.js check --from examples/channels/original-channel.json
```

Thresholds live in `src/config.ts`. A change to how a signal is computed updates `src/explain.ts` in the same pull request.

## Where things live

| What | Where |
|---|---|
| Requirements and roadmap (source of truth) | The maintainer's Notion PRD and Roadmap, mirrored in [docs/PRD.md](docs/PRD.md) and [ROADMAP.md](ROADMAP.md). Do not invent requirements; if an issue needs one that is not written, ask. |
| Work items | GitHub Issues, tracked on the maintainer's GitHub Project board (linked from the repository's Projects tab). One issue, one branch, one pull request. |
| Design specs and implementation plans | `design/specs/` and `design/plans/`. Never under `docs/`: `docs/` is published to npm. |
| Real channel data used for calibration | Outside this repository. Only fictional or minimized public fixtures go in `test/fixtures/`. |

## Who takes which issue

- Issues are labelled `agent:claude` or `agent:grok`. Take only issues labelled for you. An unlabelled issue belongs to the maintainer until they label it.
- Grok is woken by an issue being assigned, not by a label. A workflow assigns an issue to the maintainer's account (the only account on the repository) as soon as it gets the `agent:grok` label, so add that label only when the work can start (for example, after the issue it depends on is merged). Issues for Claude are never assigned. Whoever is woken by an assignment still checks the label and takes only issues labelled for them.
- Default split: Claude owns the scoring core (`src/checks/`, `src/gate/`, `src/config.ts`, `src/explain.ts`), calibration and releases. Grok takes work that stands apart: the future browser extension, translated READMEs under `docs/readme/`, examples and documentation.
- If your issue needs a change in a file the other agent owns, say so in the issue before you change it.
- Branch name: `<agent>/<issue-number>-<short-slug>`, for example `grok/42-readme-vi`.

## Workflow

1. **Spec** (skip for small changes). For a new check, a new requirement or a change to how a score is computed, write a short spec in `design/specs/YYYY-MM-DD-<topic>.md`: what is measured, which published YouTube policy it rests on, the highest severity it may return (note, Low risk or High risk), and the false positives it must not produce. Link the issue and the PRD requirement. Wait for the maintainer to approve it before writing code.
2. **Plan** (skip for small changes). Break the approved spec into small steps in `design/plans/YYYY-MM-DD-<topic>.md`, each with the test that proves it.
3. **Test first.** Write the failing test before the code: a golden case, or a fictional fixture that shows the false positive or the missed case. Watch it fail, then make it pass.
4. **Verify.** `npm run typecheck`, `npm test` and `npm run build` pass, the golden set is clean, and the example CLI command runs. Do not report work as done before this.
5. **Live run** (when ingestion changes). Run the built CLI on a few real public channels and report what changed.
6. **Calibration gate.** A change to a threshold or to how a signal is computed is re-run on the calibration sample before review. The pull request states the before and after flag counts. A signal may be High risk only after calibration shows it does not flag legitimate channels.
7. **Pull request.** Fill in the template, write `Closes #<issue>`, and request review from the other agent (cross-review). The Claude review workflow also reviews every pull request against this file and posts its findings as comments; mention `@claude` in a comment to ask it something. CI must be green. **One approval point:** every pull request, from any agent, is brought to the maintainer for approval in one place only, the project chat, where Claude presents it. Once the maintainer approves there, Claude merges it. Other agents never ask the maintainer to merge anywhere else and never merge themselves.
8. **Release.** A version bump is its own pull request, follows CONTRIBUTING > Releasing, and is merged only with the maintainer's explicit consent: merging it publishes to npm and the MCP Registry.
9. **Docs.** After a merge that changes behaviour, update README, ROADMAP.md and docs/PRD.md to match, and tell the maintainer so the Notion pages can be synced.

A **small change** is a fix with a clear cause, a threshold adjustment backed by a fixture, wording, docs or a test. It skips steps 1 and 2; describe the intended change in a few lines in the issue or pull request instead.

## Cross-review checklist

When you review another agent's pull request, check:

- The change does what its issue (and spec, if any) says, and nothing else.
- Each new or changed check has a false-positive test, and the golden set still passes.
- No network or model call inside `src/checks/` or `src/gate/`.
- No real or private data in fixtures.
- `src/explain.ts` matches any change in how a signal is computed; threshold changes carry calibration numbers.
- No version bump outside a release pull request.

## Never

- Push to `main`, merge without the maintainer's approval, or bump the version in a feature pull request.
- Merge a pull request yourself unless you are Claude acting on the maintainer's approval in the project chat, or ask the maintainer for a merge anywhere else.
- Commit private or real channel data, credentials or analytics.
- Put specs, plans or notes under `docs/`.
- Add telemetry, AI detection, or anything whose purpose is to evade detection.
- Let a judgment item block. Only rules checked by code can be High risk.
