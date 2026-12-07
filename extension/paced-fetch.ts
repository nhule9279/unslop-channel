/**
 * Paced fetcher: one request at a time, 500ms apart, credentials omit.
 */
let lastFetchTime = 0;
const PACE_MS = 500;

export async function pacedFetch(url: string | URL, init?: RequestInit): Promise<Response> {
  const now = Date.now();
  const elapsed = now - lastFetchTime;
  if (elapsed < PACE_MS) {
    await new Promise((resolve) => setTimeout(resolve, PACE_MS - elapsed));
  }
  lastFetchTime = Date.now();

  return fetch(url, {
    ...init,
    credentials: "omit",
  });
}
