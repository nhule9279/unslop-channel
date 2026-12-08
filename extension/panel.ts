/**
 * Panel page shared by Chrome, Edge and Firefox.
 * Browser differences go through ./browser.ts.
 */
import { auditChannel, configurePlatform, fetchChannel, render } from "../src/core.ts";
import { API_KEY_STORAGE_KEY, readApiKey } from "./api-key.ts";
import { activeTabUrl, extensionApi, onActiveTabChange, openOptionsPage } from "./browser.ts";
import { extractChannelRef, isYouTubePageUrl } from "./channel-ref.ts";
import { panelFetchOptions } from "./check-options.ts";
import { downloadText, LAST_REPORT_KEY, lastReportFromStorage, reportFile, type StoredReport } from "./report-download.ts";
import { cacheStorageKey, clearExtensionData, fillCacheMap, memoryCache } from "./storage-cache.ts";
import { loadWebpWasm } from "./webp-loader.ts";

// Called by the unpacked-extension test from this extension page.
// Web pages cannot see it: this file is not a content script.
const unslopPanel = {
  extractChannelRef,
  loadWebpWasm,
  auditChannel,
  render,
};
Object.assign(globalThis, { unslopPanel });

const cacheMemory = new Map<string, string>();

function persistCache(kind: string, id: string, text: string): void {
  void extensionApi().storage.local.set({ [cacheStorageKey(kind, id)]: text }).catch(() => {
    // A cache that cannot be written only makes the next run slower.
  });
}

configurePlatform({
  cache: memoryCache(cacheMemory, persistCache),
  loadWebpWasm,
});

function boot(): void {
  const statusLine = document.getElementById("status-line");
  const channelRefDiv = document.getElementById("channel-ref");
  const checkBtn = document.getElementById("check-btn");
  const optionsBtn = document.getElementById("options-btn");
  const reportDiv = document.getElementById("report");
  const downloadMd = document.getElementById("download-md");
  const downloadJson = document.getElementById("download-json");
  const clearBtn = document.getElementById("clear-data");
  if (
    !statusLine ||
    !channelRefDiv ||
    !(checkBtn instanceof HTMLButtonElement) ||
    !(optionsBtn instanceof HTMLButtonElement) ||
    !reportDiv ||
    !(downloadMd instanceof HTMLButtonElement) ||
    !(downloadJson instanceof HTMLButtonElement) ||
    !(clearBtn instanceof HTMLButtonElement)
  ) {
    return;
  }

  let current: StoredReport | undefined;
  let checking = false;

  const setStatus = (message: string, kind: "" | "loading" | "error"): void => {
    statusLine.className = kind;
    statusLine.textContent = message;
  };

  const showReport = (stored: StoredReport): void => {
    current = stored;
    reportDiv.textContent = stored.markdown;
    downloadMd.disabled = false;
    downloadJson.disabled = false;
  };

  const clearReportView = (): void => {
    current = undefined;
    reportDiv.textContent = "";
    downloadMd.disabled = true;
    downloadJson.disabled = true;
  };

  const refreshPage = async (): Promise<void> => {
    const url = await activeTabUrl();
    if (url && isYouTubePageUrl(url)) {
      const ref = extractChannelRef(url);
      if (ref) {
        channelRefDiv.textContent = `Ready to check: ${ref}`;
        checkBtn.disabled = false;
        return;
      }
      channelRefDiv.textContent = "Cannot find channel on this page";
      checkBtn.disabled = true;
      return;
    }
    channelRefDiv.textContent = "Open a YouTube channel or video page";
    checkBtn.disabled = true;
  };

  optionsBtn.addEventListener("click", () => {
    void openOptionsPage().catch((err: unknown) => {
      setStatus(err instanceof Error ? err.message : String(err), "error");
    });
  });

  downloadMd.addEventListener("click", () => {
    if (!current) return;
    downloadText(reportFile(current.ref, "md", current.markdown));
  });

  downloadJson.addEventListener("click", () => {
    if (!current) return;
    downloadText(reportFile(current.ref, "json", current.json));
  });

  clearBtn.addEventListener("click", () => {
    if (!confirm("Clear the saved API key, report and cache from this browser?")) return;
    void clearExtensionData(extensionApi(), cacheMemory)
      .then(() => {
        clearReportView();
        setStatus("Cleared the key, report and cache stored by this extension.", "");
      })
      .catch((err: unknown) => {
        setStatus(err instanceof Error ? err.message : String(err), "error");
      });
  });

  const checkChannel = async (): Promise<void> => {
    checking = true;
    try {
      checkBtn.disabled = true;
      setStatus("Checking channel...", "loading");
      clearReportView();

      const url = await activeTabUrl();
      if (!url || !isYouTubePageUrl(url)) throw new Error("Not on a YouTube page");
      const ref = extractChannelRef(url);
      if (!ref) throw new Error("Cannot find channel reference in URL");
      channelRefDiv.textContent = `Channel: ${ref}`;

      const stored = await extensionApi().storage.local.get(API_KEY_STORAGE_KEY);
      const apiKey = readApiKey(stored);
      setStatus(apiKey ? "Fetching channel data with the YouTube Data API..." : "Fetching channel data...", "loading");
      const snapshot = await fetchChannel(ref, panelFetchOptions(apiKey));
      setStatus("Analyzing...", "loading");
      const report = await auditChannel(snapshot);
      const saved: StoredReport = { ref, markdown: render(report, "md"), json: render(report, "json") };
      try {
        await extensionApi().storage.local.set({ [LAST_REPORT_KEY]: saved });
      } catch {
        // The report is on screen either way.
      }
      setStatus("Check complete", "");
      showReport(saved);
      checking = false;
      await refreshPage();
    } catch (err) {
      setStatus(`Error: ${err instanceof Error ? err.message : String(err)}`, "error");
      checking = false;
      await refreshPage();
    }
  };

  checkBtn.addEventListener("click", () => {
    void checkChannel();
  });

  // Follow the user to another tab or another YouTube page. A check that is
  // running keeps its button state until it ends.
  onActiveTabChange(() => {
    if (checking) return;
    refreshPage().catch((err: unknown) => {
      setStatus(err instanceof Error ? err.message : String(err), "error");
    });
  });

  checkBtn.disabled = true;
  void (async () => {
    try {
      const all = await extensionApi().storage.local.get(null);
      fillCacheMap(cacheMemory, all);
      const saved = lastReportFromStorage(all);
      if (saved) showReport(saved);
    } catch {
      // No cache. The check still runs.
    }
    try {
      await refreshPage();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : String(err), "error");
    }
  })();
}

boot();
