import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { folderCache } from "./ingest/cache.ts";
import { configurePlatform } from "./platform.ts";

/** Node defaults for the core (#26): the folder cache, and the WebP decoder read from node_modules. Imported for its effect. */
configurePlatform({
  cache: folderCache(),
  loadWebpWasm: async () => WebAssembly.compile(readFileSync(createRequire(import.meta.url).resolve("@jsquash/webp/codec/dec/webp_dec.wasm"))),
});
