/**
 * Side panel for Chrome and Edge: checks the YouTube channel from the page URL.
 */
import {
  configurePlatform,
  fetchChannel,
  auditChannel,
  render,
  parseChannelRef,
  type FetchOptions,
} from "../dist/core.js";
import { ChromeStorageCache } from "./cache-store.js";
import { loadWebpWasm } from "./webp-loader.js";
import { pacedFetch } from "./paced-fetch.js";

// Configure the platform once at startup
configurePlatform({
  cache: new ChromeStorageCache(),
  loadWebpWasm,
});

const statusDiv = document.getElementById("status")!;
const channelRefDiv = document.getElementById("channel-ref")!;
const checkBtn = document.getElementById("check-btn") as HTMLButtonElement;
const reportDiv = document.getElementById("report")!;

async function getCurrentYouTubeUrl(): Promise<string | null> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tabs[0]?.url;
  if (url && (url.includes("youtube.com/") || url.includes("youtu.be/"))) {
    return url;
  }
  return null;
}

function extractChannelRef(url: string): string | null {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname;
    
    // Channel page: /channel/UC..., /@handle, /c/name
    if (path.startsWith("/channel/") || path.startsWith("/@") || path.startsWith("/c/")) {
      const parts = path.split("/").filter(Boolean);
      return parts[parts.length - 1];
    }
    
    // Video page: /watch?v=...
    if (path === "/watch" && parsed.searchParams.has("v")) {
      return parsed.searchParams.get("v")!;
    }
    
    // Short URL: youtu.be/...
    if (parsed.hostname === "youtu.be") {
      return path.substring(1);
    }
  } catch {
    // Invalid URL
  }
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
      cache: true,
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
