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
} from "../src/core.js";
import { loadWebpWasm } from "./webp-loader.js";
import { pacedFetch } from "./paced-fetch.js";

// Configure the platform once at startup (no cache for now)
configurePlatform({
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
    const hostname = parsed.hostname;
    
    let candidate: string | null = null;
    
    // Channel page: /channel/UC..., /@handle, /c/name, /user/name
    // Extract the segment after the prefix, not the last segment
    if (path.startsWith("/channel/")) {
      candidate = path.substring("/channel/".length).split("/")[0] ?? null;
    } else if (path.startsWith("/@")) {
      const handle = path.substring(2).split("/")[0];
      candidate = handle ? `@${handle}` : null;
    } else if (path.startsWith("/c/")) {
      candidate = path.substring("/c/".length).split("/")[0] ?? null;
    } else if (path.startsWith("/user/")) {
      candidate = path.substring("/user/".length).split("/")[0] ?? null;
    } else if (path === "/watch" && parsed.searchParams.has("v")) {
      // Video page: /watch?v=...
      candidate = parsed.searchParams.get("v") ?? null;
    } else if ((hostname === "youtu.be" || hostname === "www.youtu.be") && path.length > 1) {
      // Short URL: youtu.be/videoId
      candidate = path.substring(1).split("/")[0] ?? null;
    }
    
    // Validate through parseChannelRef
    if (candidate) {
      try {
        parseChannelRef(candidate);
        return candidate;
      } catch {
        // Invalid reference
        return null;
      }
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
