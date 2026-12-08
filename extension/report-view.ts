/**
 * The full report in a tab (Chrome and Edge). This page reads the last report from the extension's storage and
 * hands its HTML to a sandboxed frame, where the report's own script (share card, checklist) may run. The frame
 * has no extension APIs and a unique origin, so that script cannot reach the extension or its storage.
 */
import { extensionApi } from "./browser.ts";
import { LAST_REPORT_KEY, lastReportFromStorage } from "./report-download.ts";

const frame = document.getElementById("report-frame");
const stored = extensionApi()
  .storage.local.get(LAST_REPORT_KEY)
  .then((all) => lastReportFromStorage(all));

// Listen before anything else, so the frame's "ready" is not missed while storage is read.
window.addEventListener("message", (event) => {
  if (!(frame instanceof HTMLIFrameElement) || event.source !== frame.contentWindow || !event.data?.unslopFrameReady) return;
  void stored.then((report) => {
    // The sandboxed frame has an opaque origin, so "*" is the only target that reaches it.
    const lang = new URLSearchParams(location.search).get("lang");
    if (report?.html) frame.contentWindow?.postMessage({ unslopReportHtml: report.html, unslopReportLang: lang }, "*");
  });
});

void stored.then((report) => {
  if (report?.html) {
    document.title = `Unslop report: ${report.ref}`;
    return;
  }
  const p = document.createElement("p");
  p.textContent = "No full report is saved. Run the check from the Unslop panel, then open the report again.";
  frame?.replaceWith(p);
});
