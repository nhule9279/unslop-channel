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
- Clearer wording in `skills/*/references/judgment-rubric.md`.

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
```

The extension artifacts are in `dist-extension/chromium/`. Load that directory as an unpacked extension in Chrome or Edge (`chrome://extensions/` → "Load unpacked").

Thresholds live in `src/config.ts`. If you change how a signal is computed, update its entry in `src/explain.ts` in the same pull request.

## README hero image

`assets/hero.png` is rendered from `assets/hero.html`, whose text is copied from the output of `node dist/cli.js check --from examples/channels/templated-channel.json`. If that output changes, update the HTML and render it again:

```bash
cd assets && google-chrome --headless=new --hide-scrollbars --default-background-color=00000000 \
  --force-device-scale-factor=2 --window-size=1000,516 --screenshot=hero.png "file://$PWD/hero.html"
```

Use fictional channels only. The image needs the Inter and JetBrains Mono fonts installed.

## Releasing (maintainers)

1. In a pull request, bump the version in `package.json` (then `npm install --package-lock-only`), `src/version.ts`, `.claude-plugin/plugin.json` (both `version` and the pinned `unslop-channel@<version>` in `mcpServers`) and `server.json` (both `version` fields). `npm test` fails if they disagree.
2. Merge it. `.github/workflows/publish.yml` runs on every push to `main`: when the version in `package.json` is not on npm yet, it tests, builds, publishes through trusted publishing, and creates the `v<version>` tag and GitHub release. No npm token is stored in the repository. It then lists the same version on the official MCP Registry from `server.json`, signing in with GitHub OIDC.
