/**
 * Background service worker: opens the side panel when the toolbar button is clicked.
 */
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((err) => {
  console.error("Failed to set side panel behavior:", err);
});
