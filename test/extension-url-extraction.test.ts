/**
 * URL extraction test: verifies extractChannelRef handles all YouTube URL formats
 * and validates through parseChannelRef.
 */
import { test } from "node:test";
import assert from "node:assert";
import { parseChannelRef } from "../dist/core.js";

// Copy of extractChannelRef from panel.ts (for testing)
function extractChannelRef(url: string): string | null {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname;
    const hostname = parsed.hostname;
    
    let candidate: string | null = null;
    
    // Channel page: /channel/UC..., /@handle, /c/name, /user/name
    // Extract the segment after the prefix, not the last segment
    if (path.startsWith("/channel/")) {
      candidate = path.substring("/channel/".length).split("/")[0];
    } else if (path.startsWith("/@")) {
      const handle = path.substring(2).split("/")[0];
      candidate = handle ? `@${handle}` : null;
    } else if (path.startsWith("/c/")) {
      candidate = path.substring("/c/".length).split("/")[0];
    } else if (path.startsWith("/user/")) {
      candidate = path.substring("/user/".length).split("/")[0];
    } else if (path === "/watch" && parsed.searchParams.has("v")) {
      // Video page: /watch?v=...
      candidate = parsed.searchParams.get("v");
    } else if ((hostname === "youtu.be" || hostname === "www.youtu.be") && path.length > 1) {
      // Short URL: youtu.be/videoId
      candidate = path.substring(1).split("/")[0];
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

test("extracts @handle from /@handle/videos", () => {
  const ref = extractChannelRef("https://www.youtube.com/@mkbhd/videos");
  assert.strictEqual(ref, "@mkbhd");
});

test("extracts channel ID from /channel/UC.../about", () => {
  const ref = extractChannelRef("https://www.youtube.com/channel/UCBJycsmduvYEL83R_U4JriQ/about");
  assert.strictEqual(ref, "UCBJycsmduvYEL83R_U4JriQ");
});

test("extracts custom name from /c/name/videos", () => {
  const ref = extractChannelRef("https://www.youtube.com/c/LinusTechTips/videos");
  assert.strictEqual(ref, "LinusTechTips");
});

test("extracts username from /user/name", () => {
  const ref = extractChannelRef("https://www.youtube.com/user/Google");
  assert.strictEqual(ref, "Google");
});

test("extracts video ID from /watch?v=...", () => {
  const ref = extractChannelRef("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  assert.strictEqual(ref, "dQw4w9WgXcQ");
});

test("extracts video ID from youtu.be short URL", () => {
  const ref = extractChannelRef("https://youtu.be/dQw4w9WgXcQ");
  assert.strictEqual(ref, "dQw4w9WgXcQ");
});

test("returns null for non-YouTube URL", () => {
  const ref = extractChannelRef("https://example.com/some/path");
  assert.strictEqual(ref, null);
});

test("returns null for YouTube homepage", () => {
  const ref = extractChannelRef("https://www.youtube.com/");
  assert.strictEqual(ref, null);
});

test("returns null for invalid YouTube path", () => {
  const ref = extractChannelRef("https://www.youtube.com/feed/trending");
  assert.strictEqual(ref, null);
});

test("extracts only the segment after prefix, not the last segment", () => {
  // /@handle/videos should extract 'handle', not 'videos'
  const ref1 = extractChannelRef("https://www.youtube.com/@mkbhd/videos");
  assert.strictEqual(ref1, "@mkbhd");
  
  // /channel/UC.../about should extract 'UC...', not 'about'
  const ref2 = extractChannelRef("https://www.youtube.com/channel/UCBJycsmduvYEL83R_U4JriQ/about");
  assert.strictEqual(ref2, "UCBJycsmduvYEL83R_U4JriQ");
});
