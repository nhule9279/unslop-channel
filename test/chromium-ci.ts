/**
 * Browser tests must run in CI. Locally they skip when Chromium or the
 * extension build is not there, so a clean checkout can still run `npm test`.
 */
import type { TestContext } from "node:test";

export function missingBrowser(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("Executable doesn't exist") || msg.includes("npx playwright install");
}

/** A missing browser fails the test in CI and skips it locally. Any other launch error fails everywhere. */
export function requireBrowser(t: TestContext, err: unknown, name = "Chromium"): void {
  const message = `${name} did not launch (${err instanceof Error ? err.message : String(err)}). Install it with: npx playwright-core install ${name.toLowerCase()}`;
  if (process.env.CI || !missingBrowser(err)) throw new Error(message);
  t.skip(message);
}

/** A missing extension build fails in CI and skips locally. */
export function requireArtifact(t: TestContext, present: boolean, what: string): boolean {
  if (present) return true;
  const message = `${what} is missing. Run npm run build:extension first.`;
  if (process.env.CI) throw new Error(message);
  t.skip(message);
  return false;
}
