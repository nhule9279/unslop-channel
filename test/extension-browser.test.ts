/**
 * One wrapper covers the browser difference: side panel on Chrome and Edge,
 * sidebar on Firefox. The rest of the extension does not branch.
 */
import { test } from "node:test";
import assert from "node:assert";
import { activeTabUrl, extensionApi, installPanelOpener, runtimeUrl, type ExtensionApi } from "../extension/browser.ts";

function chromiumApi(): ExtensionApi & { opened: boolean; behavior?: { openPanelOnActionClick: boolean } } {
  const api = {
    opened: false,
    behavior: undefined as { openPanelOnActionClick: boolean } | undefined,
    sidePanel: {
      setPanelBehavior: async (behavior: { openPanelOnActionClick: boolean }) => {
        api.behavior = behavior;
      },
    },
    action: { onClicked: { addListener() { throw new Error("Chrome opens the panel without an action listener"); } } },
    storage: { local: { get: async () => ({}), set: async () => {}, clear: async () => {} } },
    runtime: { getURL: (path: string) => `chrome-extension://id/${path}`, openOptionsPage: async () => {} },
    tabs: { query: async () => [{ url: "https://www.youtube.com/@example/videos" }] },
  };
  return api;
}

function firefoxApi(): ExtensionApi & { opened: number; clicks: Array<() => void> } {
  const api = {
    opened: 0,
    clicks: [] as Array<() => void>,
    sidebarAction: {
      open: () => {
        api.opened += 1;
      },
    },
    action: {
      onClicked: {
        addListener(cb: () => void) {
          api.clicks.push(cb);
        },
      },
    },
    storage: { local: { get: async () => ({}), set: async () => {}, clear: async () => {} } },
    runtime: { getURL: (path: string) => `moz-extension://id/${path}`, openOptionsPage: async () => {} },
    tabs: { query: async () => [{ url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" }] },
  };
  return api;
}

test("chromium opens the side panel from the toolbar button", async () => {
  const api = chromiumApi();
  await installPanelOpener(api);
  assert.deepStrictEqual(api.behavior, { openPanelOnActionClick: true });
});

test("firefox opens the sidebar from the toolbar click", async () => {
  const api = firefoxApi();
  await installPanelOpener(api);
  assert.equal(api.clicks.length, 1);
  assert.equal(api.opened, 0);
  api.clicks[0]?.();
  assert.equal(api.opened, 1);
});

test("firefox is selected when sidebarAction is present, chromium otherwise", () => {
  const firefox = firefoxApi();
  const chromium = chromiumApi();
  assert.equal(extensionApi({ browser: firefox, chrome: chromium }), firefox);
  assert.equal(extensionApi({ chrome: chromium }), chromium);
});

test("active tab url and runtime url come from the wrapper", async () => {
  const firefox = firefoxApi();
  assert.equal(await activeTabUrl(firefox), "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  assert.equal(runtimeUrl("webp_dec.wasm", firefox), "moz-extension://id/webp_dec.wasm");
  assert.equal(runtimeUrl("webp_dec.wasm", chromiumApi()), "chrome-extension://id/webp_dec.wasm");
});
