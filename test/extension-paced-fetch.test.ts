/**
 * Tests for paced-fetch: verifies it spaces requests >= 500ms apart,
 * runs one at a time, and sends credentials: 'omit'.
 */
import { test } from "node:test";
import assert from "node:assert";
import { pacedFetch } from "../extension/paced-fetch.ts";

test("paced-fetch spaces requests >= 500ms apart", async () => {

  // Mock fetch to track timing and credentials
  const calls: { timestamp: number; url: string; credentials?: string }[] = [];
  const originalFetch = global.fetch;
  global.fetch = async (url: string | URL, init?: RequestInit) => {
    calls.push({
      timestamp: Date.now(),
      url: String(url),
      credentials: init?.credentials,
    });
    return new Response("ok");
  };

  try {
    // Fire 3 requests
    await Promise.all([
      pacedFetch("https://example.com/1"),
      pacedFetch("https://example.com/2"),
      pacedFetch("https://example.com/3"),
    ]);

    // Verify 3 calls were made
    assert.strictEqual(calls.length, 3, "must make 3 fetch calls");

    // Verify credentials: 'omit' on all calls
    for (let i = 0; i < calls.length; i++) {
      assert.strictEqual(
        calls[i].credentials,
        "omit",
        `call ${i + 1} must have credentials: 'omit'`
      );
    }

    // Verify spacing between consecutive calls >= 500ms
    for (let i = 1; i < calls.length; i++) {
      const gap = calls[i].timestamp - calls[i - 1].timestamp;
      assert.ok(
        gap >= 480, // Allow 20ms tolerance for timing precision
        `gap between call ${i} and ${i + 1} must be >= 500ms (got ${gap}ms)`
      );
    }

    console.log(`✓ Paced fetch: 3 requests spaced ${calls[1].timestamp - calls[0].timestamp}ms, ${calls[2].timestamp - calls[1].timestamp}ms apart`);
  } finally {
    global.fetch = originalFetch;
  }
});

test("paced-fetch runs one request at a time", async () => {
  // Use the same imported pacedFetch

  let inFlight = 0;
  let maxInFlight = 0;
  const originalFetch = global.fetch;
  
  global.fetch = async (url: string | URL, init?: RequestInit) => {
    inFlight++;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await new Promise((resolve) => setTimeout(resolve, 100)); // Simulate network delay
    inFlight--;
    return new Response("ok");
  };

  try {
    // Fire 3 requests in parallel
    await Promise.all([
      pacedFetch("https://example.com/1"),
      pacedFetch("https://example.com/2"),
      pacedFetch("https://example.com/3"),
    ]);

    // Verify at most 1 was in flight at any time
    assert.strictEqual(maxInFlight, 1, "must run one request at a time");
    
    console.log(`✓ Paced fetch: runs serially (max in-flight: ${maxInFlight})`);
  } finally {
    global.fetch = originalFetch;
  }
});

test("spec 3: youtubei POSTs go through the youtube.com tab; GETs and other POSTs go to fetch; pacing covers both", async () => {
  const { routedFetch } = await import("../extension/paced-fetch.ts");
  const direct: string[] = [];
  const relayed: string[] = [];
  const times: number[] = [];
  const originalFetch = global.fetch;
  global.fetch = async (url: string | URL) => {
    direct.push(String(url));
    times.push(Date.now());
    return new Response("ok");
  };
  const relay = async (url: string) => {
    relayed.push(url);
    times.push(Date.now());
    return { ok: true, status: 200, text: async () => "{}" };
  };
  try {
    const browse = "https://www.youtube.com/youtubei/v1/browse?key=k";
    await Promise.all([
      routedFetch(browse, { method: "POST", body: "{}" }, relay),
      routedFetch("https://www.youtube.com/@x/videos", undefined, relay),
      routedFetch(browse, undefined, relay),
      routedFetch("https://www.googleapis.com/youtube/v3/x", { method: "POST", body: "{}" }, relay),
    ]);
    assert.deepStrictEqual(relayed, [browse]);
    assert.equal(direct.length, 3);
    for (let i = 1; i < times.length; i++) {
      assert.ok((times[i] ?? 0) - (times[i - 1] ?? 0) >= 490, "relayed and direct requests share one pace");
    }
  } finally {
    global.fetch = originalFetch;
  }
});
