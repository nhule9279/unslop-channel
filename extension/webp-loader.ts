/**
 * Loads the WebP decoder wasm module bundled in the extension.
 */
import { runtimeUrl } from "./browser.ts";

export async function loadWebpWasm(): Promise<WebAssembly.Module> {
  const response = await fetch(runtimeUrl("webp_dec.wasm"));
  const bytes = await response.arrayBuffer();
  return WebAssembly.compile(bytes);
}
