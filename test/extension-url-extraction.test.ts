/**
 * URL extraction test: verifies extractChannelRef handles all YouTube URL formats
 * and validates through parseChannelRef.
 */
import { test } from "node:test";
import assert from "node:assert";
import { extractChannelRef, isYouTubePageUrl } from "../extension/channel-ref.ts";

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

test("rejects a lookalike host that only mentions youtube.com", () => {
  assert.strictEqual(isYouTubePageUrl("https://evil.example/?x=youtube.com/"), false);
  assert.strictEqual(isYouTubePageUrl("https://www.youtube.com.evil.example/@someone"), false);
  assert.strictEqual(extractChannelRef("https://evil.example/@someone/videos?x=youtube.com/"), null);
});

test("accepts only hosts the manifest can read", () => {
  assert.strictEqual(isYouTubePageUrl("https://www.youtube.com/@example"), true);
  assert.strictEqual(isYouTubePageUrl("https://youtu.be/dQw4w9WgXcQ"), true);
  // Spec host list. These are not in host_permissions, and without the tabs
  // permission their tab URLs are hidden, so the panel does not treat them as readable.
  assert.strictEqual(isYouTubePageUrl("https://m.youtube.com/@example/videos"), false);
  assert.strictEqual(isYouTubePageUrl("https://music.youtube.com/watch?v=dQw4w9WgXcQ"), false);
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
