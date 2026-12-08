/**
 * Side panel for Chrome and Edge: checks the YouTube channel from the page URL.
 */
import {
  configurePlatform,
  fetchChannel,
  auditChannel,
  render,
  type FetchOptions,
} from "../src/core.js";
import { loadWebpWasm } from "./webp-loader.js";
import { pacedFetch } from "./paced-fetch.js";
import { extractChannelRef, isYouTubePageUrl } from "./channel-ref.js";

// Configure the platform once at startup. No cache store: a custom fetcher
// leaves caching off unless cache is set, and it is not set below.
configurePlatform({
  loadWebpWasm,
});

// Called by the unpacked-extension test from this extension page.
// Web pages cannot see it: this file is not a content script.
const unslopPanel = {
  extractChannelRef,
  loadWebpWasm,
  auditChannel,
  render,
};
Object.assign(globalThis, { unslopPanel });

const statusDiv = document.getElementById("status")!;
const channelRefDiv = document.getElementById("channel-ref")!;
const checkBtn = document.getElementById("check-btn") as HTMLButtonElement;
const reportDiv = document.getElementById("report")!;

async function getCurrentYouTubeUrl(): Promise<string | null> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tabs[0]?.url;
  if (url && isYouTubePageUrl(url)) return url;
  return null;
}

async function checkChannel() {
  try {
    checkBtn.disabled = true;
    statusDiv.className = "loading";
    statusDiv.textContent = "Checking channel...";
    reportDiv.textContent = "";

    const url = await getCurrentYouTubeUrl();
    if (!url) {
      throw new Error("Not on a YouTube page");
    }

    const ref = extractChannelRef(url);
    if (!ref) {
      throw new Error("Cannot find channel reference in URL");
    }

    channelRefDiv.textContent = `Channel: ${ref}`;

    const options: FetchOptions = {
      fetcher: pacedFetch,
      history: true,
      frames: true,
      comments: true,
      recentVideos: 20,
      mostViewedVideos: 10,
    };

    statusDiv.textContent = "Fetching channel data...";
    const snapshot = await fetchChannel(ref, options);

    statusDiv.textContent = "Analyzing...";
    const report = await auditChannel(snapshot);

    statusDiv.textContent = "Generating report...";
    const markdown = render(report, "md");

    statusDiv.className = "";
    statusDiv.textContent = "✓ Check complete";
    reportDiv.textContent = markdown;
    checkBtn.disabled = false;
  } catch (err) {
    statusDiv.className = "error";
    statusDiv.textContent = `Error: ${err instanceof Error ? err.message : String(err)}`;
    checkBtn.disabled = false;
  }
}

checkBtn.addEventListener("click", checkChannel);

// Auto-detect channel on load
(async () => {
  const url = await getCurrentYouTubeUrl();
  if (url) {
    const ref = extractChannelRef(url);
    if (ref) {
      channelRefDiv.textContent = `Ready to check: ${ref}`;
    } else {
      channelRefDiv.textContent = "Cannot find channel on this page";
      checkBtn.disabled = true;
    }
  } else {
    channelRefDiv.textContent = "Open a YouTube channel or video page";
    checkBtn.disabled = true;
  }
})();
