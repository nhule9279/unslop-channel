/**
 * Build the browser extension for Chrome/Edge and Firefox.
 * The panel page is the same. Only the manifest differs: side_panel vs sidebar_action.
 * Also writes the two zips attached to a GitHub release.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { firefoxManifest } from "./firefox-manifest.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const chromiumDir = join(root, "dist-extension", "chromium");
const firefoxDir = join(root, "dist-extension", "firefox");

mkdirSync(chromiumDir, { recursive: true });

const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf-8"));
const version = pkg.version;

const bundle = (entry, outfile) =>
  build({
    entryPoints: [join(root, "extension", entry)],
    bundle: true,
    format: "esm",
    platform: "browser",
    outfile: join(chromiumDir, outfile),
    external: [],
    // The CLI's Chrome reader loads playwright-core on demand; the extension never calls it (#127).
    alias: { "playwright-core": join(root, "extension", "no-playwright.ts") },
    loader: { ".wasm": "file" },
  });

await bundle("panel.ts", "panel.js");
await bundle("background.ts", "background.js");
await bundle("options.ts", "options.js");
await bundle("page-relay.ts", "page-relay.js");
await bundle("report-view.ts", "report-view.js");
await bundle("report-frame.ts", "report-frame.js");

const manifest = JSON.parse(readFileSync(join(root, "extension", "manifest.json"), "utf-8"));
manifest.version = version;
writeFileSync(join(chromiumDir, "manifest.json"), JSON.stringify(manifest, null, 2));

copyFileSync(join(root, "extension", "panel.html"), join(chromiumDir, "panel.html"));
copyFileSync(join(root, "extension", "options.html"), join(chromiumDir, "options.html"));
for (const name of ["report-view.html", "report-frame.html"]) {
  copyFileSync(join(root, "extension", name), join(chromiumDir, name));
}
copyFileSync(
  join(root, "node_modules", "@jsquash", "webp", "codec", "dec", "webp_dec.wasm"),
  join(chromiumDir, "webp_dec.wasm"),
);

// Drawn from extension/icons/icon.svg; see extension/icons/README.md to redraw them.
for (const size of [16, 32, 48, 128]) {
  copyFileSync(join(root, "extension", "icons", `icon-${size}.png`), join(chromiumDir, `icon-${size}.png`));
}

mkdirSync(firefoxDir, { recursive: true });
cpSync(chromiumDir, firefoxDir, { recursive: true });
const firefox = firefoxManifest(manifest);
firefox.version = version;
writeFileSync(join(firefoxDir, "manifest.json"), JSON.stringify(firefox, null, 2));

zipDirectory(chromiumDir, join(root, "dist-extension", "unslop-channel-chromium.zip"));
zipDirectory(firefoxDir, join(root, "dist-extension", "unslop-channel-firefox.zip"));

console.log(`✓ Extension built to dist-extension/chromium/ (version ${version})`);
console.log(`✓ Extension built to dist-extension/firefox/ (version ${version})`);
console.log("✓ Zips: dist-extension/unslop-channel-chromium.zip, dist-extension/unslop-channel-firefox.zip");

function zipDirectory(dir, zipPath) {
  const script = `
import zipfile, pathlib, sys
root = pathlib.Path(sys.argv[1]).resolve()
out = pathlib.Path(sys.argv[2]).resolve()
out.parent.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_DEFLATED) as z:
    for path in sorted(root.rglob("*")):
        if path.is_file():
            z.write(path, path.relative_to(root).as_posix())
`;
  const result = spawnSync("python3", ["-c", script, dir, zipPath], { encoding: "utf-8" });
  if (result.status !== 0) {
    throw new Error(result.stderr || `Failed to zip ${dir}`);
  }
}
