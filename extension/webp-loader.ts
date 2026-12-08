/**
 * Loads the WebP decoder wasm module bundled in the extension.
 */
export async function loadWebpWasm(): Promise<WebAssembly.Module> {
  const wasmUrl = chrome.runtime.getURL("webp_dec.wasm");
  const response = await fetch(wasmUrl);
  const bytes = await response.arrayBuffer();
  return WebAssembly.compile(bytes);
}
