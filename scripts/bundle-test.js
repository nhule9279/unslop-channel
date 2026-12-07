/**
 * Bundle the core library for browser parity testing.
 * Creates a single-file bundle with all dependencies inline.
 */
import { build } from "esbuild";

await build({
  entryPoints: ["dist/core.js"],
  bundle: true,
  format: "esm",
  platform: "browser",
  outfile: "dist-extension/test-bundle.js",
  external: [], // Bundle everything
  loader: {
    ".wasm": "file",
  },
});

console.log("✓ Created dist-extension/test-bundle.js");
