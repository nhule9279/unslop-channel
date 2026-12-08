/**
 * Runs in the sandboxed frame (manifest "sandbox"). Takes the report HTML from the page that holds this frame,
 * and nothing else, then replaces this page with it so the report's own inline script can run.
 */
window.addEventListener("message", (event: MessageEvent) => {
  if (event.source !== window.parent) return;
  const html: unknown = event.data?.unslopReportHtml;
  if (typeof html !== "string") return;
  document.open();
  document.write(html);
  document.close();
  // Show the language the panel was in. The report's own switch (CSS radio inputs) still works.
  const lang: unknown = event.data?.unslopReportLang;
  const radio = typeof lang === "string" && /^[a-z]{2}$/.test(lang) ? document.getElementById(`lang-${lang}`) : null;
  if (radio instanceof HTMLInputElement) radio.checked = true;
});
window.parent.postMessage({ unslopFrameReady: true }, "*");
