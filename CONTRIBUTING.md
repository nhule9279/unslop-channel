# Contributing

Thanks for helping. Unslop is only useful if creators can trust the number, so most rules here protect that.

Coding agents and contributors: the workflow (issues, specs, tests first, calibration, review) is in [AGENTS.md](AGENTS.md).

## Ground rules

1. **Scores are computed by code.** A check is a pure function: data in, score and evidence out. No network and no model calls inside `src/checks/` or `src/gate/`.
2. **Every check ships with a false-positive test.** Show a legitimate channel or draft that looks similar on the surface and prove it passes.
3. **Fixtures are fictional or public.** Never commit a private script, source table, brand guide, budget or analytics export, yours or anyone else's. Use invented channels and `*.example` URLs.
4. **No evasion features.** Fixes add value (sources, angles, original material, disclosure). Anything whose purpose is to hide AI use will not be merged.
5. **No promises.** Reports say "alignment with the published policy", never "safe" or "guaranteed".
6. **English** for code, docs, skills and error messages. Translations of the README are welcome under `docs/readme/`.

## Good first contributions

- A new case in `golden/` (see `golden/README.md`). A legitimate channel that Unslop flags is the most valuable bug report there is.
- A fixture that shows a false positive or a missed case, with a failing test.
- Threshold changes, with the fixture that justifies them.
- Clearer wording in `skills/video-gate/references/judgment-rubric.md`.

## Development

```bash
npm install
npm test            # Node 22.18+
npm run typecheck
npm run build
node dist/cli.js check --from examples/channels/original-channel.json
```

For extension development:

```bash
npm run build:extension  # Builds and bundles the browser extension
npx playwright-core install chromium
```

The extension artifacts are in `dist-extension/chromium/`. Load that directory as an unpacked extension in Chrome or Edge (`chrome://extensions/` → "Load unpacked").

`npm test` includes the browser parity test and an unpacked-extension load test. Both need the extension build and Playwright's Chromium. In CI they fail if Chromium does not launch. On a machine where Chromium or the extension build is missing, those tests are skipped.

Thresholds live in `src/config.ts`. If you change how a signal is computed, update its entry in `src/explain.ts` in the same pull request.

## README hero image

`assets/hero.png` shows two real runs of the HTML report side by side: the fictional `examples/channels/templated-channel.json` (Stop, with its first fix) and `examples/channels/original-channel.json` (No flags). Only the thumbnails are drawn by the script, because the fictional channel has none. When the report changes, render it again:

```bash
npx -p playwright-core node scripts/hero.ts /path/to/chrome
```

Use fictional channels only.

## Releasing (maintainers)

1. In a pull request, bump the version in `package.json` (then `npm install --package-lock-only`), `src/version.ts`, `.claude-plugin/plugin.json` (both `version` and the pinned `unslop-channel@<version>` in `mcpServers`) and `server.json` (both `version` fields). `npm test` fails if they disagree.
2. Merge it. `.github/workflows/publish.yml` runs on every push to `main`: when the version in `package.json` is not on npm yet, it tests, builds, publishes through trusted publishing, and creates the `v<version>` tag and GitHub release. No npm token is stored in the repository. It then lists the same version on the official MCP Registry from `server.json`, signing in with GitHub OIDC.
