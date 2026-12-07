/**
 * Build script for the browser extension: copies manifest, HTML, wasm and icons
 * to dist-extension/chromium/ after TypeScript compilation.
 */
import { copyFileSync, cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const dist = join(root, "dist-extension", "chromium");

// Create dist directory
mkdirSync(dist, { recursive: true });

// Copy all core dist files so imports work
cpSync(join(root, "dist"), join(dist, "dist"), { recursive: true });

// Copy manifest
copyFileSync(join(root, "extension", "manifest.json"), join(dist, "manifest.json"));

// Copy panel HTML
copyFileSync(join(root, "extension", "panel.html"), join(dist, "panel.html"));

// Copy WebP wasm
copyFileSync(
  join(root, "node_modules", "@jsquash", "webp", "codec", "dec", "webp_dec.wasm"),
  join(dist, "webp_dec.wasm")
);

// Create minimal placeholder icons (1x1 transparent PNGs)
// Real icons can be added later
const pngData = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);
writeFileSync(join(dist, "icon-48.png"), pngData);
writeFileSync(join(dist, "icon-128.png"), pngData);

console.log("✓ Extension built to dist-extension/chromium/");
