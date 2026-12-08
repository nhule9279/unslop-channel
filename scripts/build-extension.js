/**
 * Build the browser extension for Chrome/Edge and Firefox.
 * The panel page is the same. Only the manifest differs: side_panel vs sidebar_action.
 * Also writes the two zips attached to a GitHub release.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";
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
    loader: { ".wasm": "file" },
  });

await bundle("panel.ts", "panel.js");
await bundle("background.ts", "background.js");
await bundle("options.ts", "options.js");

const manifest = JSON.parse(readFileSync(join(root, "extension", "manifest.json"), "utf-8"));
manifest.version = version;
writeFileSync(join(chromiumDir, "manifest.json"), JSON.stringify(manifest, null, 2));

copyFileSync(join(root, "extension", "panel.html"), join(chromiumDir, "panel.html"));
copyFileSync(join(root, "extension", "options.html"), join(chromiumDir, "options.html"));
copyFileSync(
  join(root, "node_modules", "@jsquash", "webp", "codec", "dec", "webp_dec.wasm"),
  join(chromiumDir, "webp_dec.wasm"),
);

writeFileSync(join(chromiumDir, "icon-48.png"), png(48, 48));
writeFileSync(join(chromiumDir, "icon-128.png"), png(128, 128));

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

/** Uncompressed RGB PNG. The manifest names icon-48 and icon-128, so the pixels match. */
function png(width, height, rgb = [25, 118, 210]) {
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x++) {
    row[1 + x * 3] = rgb[0];
    row[2 + x * 3] = rgb[1];
    row[3 + x * 3] = rgb[2];
  }
  const raw = Buffer.concat(Array.from({ length: height }, () => Buffer.from(row)));
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const chunk = (type, data) => {
    const tag = Buffer.from(type);
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([tag, data])) >>> 0);
    return Buffer.concat([len, tag, data, crc]);
  };
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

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
