/**
 * Opens the panel when the toolbar button is clicked.
 * Chrome and Edge use the side panel. Firefox uses the sidebar. See browser.ts.
 */
import { extensionApi, installPanelOpener } from "./browser.ts";

installPanelOpener(extensionApi()).catch((err: unknown) => {
  console.error("Failed to set the toolbar button:", err);
});
