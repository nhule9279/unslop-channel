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
npm run build:extension  # Chrome/Edge and Firefox builds, plus the two release zips (needs python3)
npx playwright-core install chromium firefox
```

The extension folders are `dist-extension/chromium/` (Chrome and Edge) and `dist-extension/firefox/` (Firefox). The zips sit next to them: `dist-extension/unslop-channel-chromium.zip` and `dist-extension/unslop-channel-firefox.zip`. A release attaches those zips. There is no store listing.

Load the Chromium folder unpacked in Chrome or Edge (`chrome://extensions/` or `edge://extensions/`, Developer mode, Load unpacked). Developer mode shows a warning; that is expected for a manual install. Load the Firefox folder as a temporary add-on (`about:debugging#/runtime/this-firefox`, Load Temporary Add-on, `manifest.json`). Firefox removes a temporary add-on when it restarts. Firefox does not grant site access at install: in the Add-ons Manager, under Permissions, allow `www.youtube.com`, `youtu.be`, `i.ytimg.com` and `www.googleapis.com` before the first check. The zip step of `npm run build:extension` needs `python3`.

`npm test` includes the Chromium parity test, the Firefox parity test (the Firefox build, compared with Node) and an unpacked-extension load test. They need the extension build and Playwright's Chromium and Firefox. In CI they fail if a browser does not launch or the build is missing. On a machine where a browser or the build is missing, that test is skipped. The Chromium parity test is not turned off by the Firefox one.

Thresholds live in `src/config.ts`. If you change how a signal is computed, update its entry in `src/explain.ts` in the same pull request.

## README hero image

`assets/hero.png` shows two real runs of the HTML report side by side: the fictional `examples/channels/templated-channel.json` (Needs fixing, with its first fix) and `examples/channels/original-channel.json` (No flags). Only the thumbnails are drawn by the script, because the fictional channel has none. When the report changes, render it again:

```bash
npx -p playwright-core node scripts/hero.ts /path/to/chrome
```

Use fictional channels only.

## Releasing (maintainers)

1. In a pull request, bump the version in `package.json` (then `npm install --package-lock-only`), `src/version.ts`, `.claude-plugin/plugin.json` (both `version` and the pinned `@udify-hq/unslop-channel@<version>` in `mcpServers`), `server.json` (both `version` fields) and `extension/manifest.json`. Add the release to the Shipped table in `ROADMAP.md`. `npm test` fails if they disagree.
2. Merge it. `.github/workflows/publish.yml` runs on every push to `main`: when the version in `package.json` is not on npm yet, it tests, builds, publishes through trusted publishing, and creates the `v<version>` tag and GitHub release. No npm token is stored in the repository. It then lists the same version on the official MCP Registry from `server.json`, signing in with GitHub OIDC.
