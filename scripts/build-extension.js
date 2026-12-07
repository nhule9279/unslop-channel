/**
 * Build script for the browser extension: bundles panel.ts and background.ts
 * with esbuild, copies manifest (syncing version from package.json), HTML, wasm and icons.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const dist = join(root, "dist-extension", "chromium");

// Create dist directory
mkdirSync(dist, { recursive: true });

// Read package.json version
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf-8"));
const version = pkg.version;

// Bundle panel.ts with esbuild (IIFE format for inline script compatibility)
await build({
  entryPoints: [join(root, "extension", "panel.ts")],
  bundle: true,
  format: "esm",
  platform: "browser",
  outfile: join(dist, "panel.js"),
  external: [], // Bundle everything
  loader: {
    ".wasm": "file",
  },
});

// Bundle background.ts with esbuild
await build({
  entryPoints: [join(root, "extension", "background.ts")],
  bundle: true,
  format: "esm",
  platform: "browser",
  outfile: join(dist, "background.js"),
  external: [],
});

// Copy and update manifest with version from package.json
const manifest = JSON.parse(readFileSync(join(root, "extension", "manifest.json"), "utf-8"));
manifest.version = version;
writeFileSync(join(dist, "manifest.json"), JSON.stringify(manifest, null, 2));

// Copy panel HTML
copyFileSync(join(root, "extension", "panel.html"), join(dist, "panel.html"));

// Copy WebP wasm
copyFileSync(
  join(root, "node_modules", "@jsquash", "webp", "codec", "dec", "webp_dec.wasm"),
  join(dist, "webp_dec.wasm")
);

// Create minimal placeholder icons (1x1 transparent PNGs)
const pngData = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);
writeFileSync(join(dist, "icon-48.png"), pngData);
writeFileSync(join(dist, "icon-128.png"), pngData);

console.log(`✓ Extension built to dist-extension/chromium/ (version ${version})`);
