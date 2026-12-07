@AGENTS.md

# Claude Code specifics

The workflow in AGENTS.md is the rule. This repository does not depend on any Claude Code plugin; follow the steps below by hand.

## How to follow the workflow

- Only for changes to code, tests, golden cases or skills in this repository. Analysis, research, calibration runs and questions do not need it.
- New check, new requirement, change to scoring: spec in `design/specs/` (maintainer approves) → plan in `design/plans/` → test first → verify → calibration gate → pull request.
- Small change (see AGENTS.md): skip the spec and plan. For a wrong-call report or a bug, find the cause first, then write the failing test, fix it and verify.
- Releases follow CONTRIBUTING > Releasing.

## Rules

- Specs and plans go in `design/specs/` and `design/plans/`, never under `docs/` (`docs/` ships to npm). A spec links its issue and PRD requirement and covers how, not what.
- Finishing a branch means pushing it and opening a pull request. Never merge locally and never push to `main`.
- Worktrees on a local machine go in `.worktrees/` (ignored by git). A cloud session is already isolated.
