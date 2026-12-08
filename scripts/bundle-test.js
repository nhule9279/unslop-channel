/**
 * Bundle the core library for browser parity testing.
 * This bundles the same src/core.js that panel.js bundles, ensuring
 * parity tests exercise the actual code that ships in the extension.
 */
import { build } from "esbuild";

await build({
  entryPoints: ["src/core.ts"],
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
