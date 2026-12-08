/**
 * The part of the youtube.com content script that reads a video's transcript panel (#127,
 * spec 2026-12-08-extension-transcripts). It presses the page's own "Show transcript" button,
 * as a viewer would, and reads the lines the page shows. YouTube's own code makes the request.
 * The page is injected through PageDeps so this file can be tested without a browser.
 */
import { NO_BUTTON, type PanelRow } from "../src/ingest/transcript-panel.ts";

export const TRANSCRIPT_TYPE = "unslop-transcript";

/** https://www.youtube.com/watch?v=<id>, nothing else. */
export function isWatchUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    return !u.username && !u.password && u.origin === "https://www.youtube.com" && u.pathname === "/watch" && !!u.searchParams.get("v");
  } catch {
    return false;
  }
}

export interface PageDeps {
  href(): string;
  /** The player and the description are on the page. */
  ready(): boolean;
  /** Pause every video on the page, so a background tab never plays. */
  pauseVideos(): void;
  /** Press "Show transcript" (pressShowTranscript in the page). */
  press(waitMs: number): Promise<boolean>;
  /** The panel's lines as shown (readPanel in the page). */
  rows(): PanelRow[];
  /** The text of a message the player shows instead of the video (age or sign-in gate, bot check), if any. */
  gate(): string | undefined;
  /** The page's own data lists caption tracks or a transcript, whether or not the button is drawn. */
  listsTranscript(): boolean;
  sleep(ms: number): Promise<void>;
  now(): number;
}

/** A page that has a transcript the browser did not draw: not read, never "no captions". */
export const NOT_DRAWN = "the video page was not drawn in a background tab, so its transcript button did not show";

export type TranscriptAnswer = { rows: PanelRow[] } | { reason: string };

/** Budgets that fit inside the panel's 20 s wait: up to 12 s for the page and the button, 6 s for the lines. */
export interface PageBudget {
  readyMs: number;
  buttonMs: number;
  rowsMs: number;
  tickMs: number;
}
export const PAGE_BUDGET: PageBudget = { readyMs: 10_000, buttonMs: 2_000, rowsMs: 6_000, tickMs: 300 };

/** Answer a transcript message from this extension, or undefined for anything else. */
export async function answerTranscript(
  message: unknown,
  sender: { id?: string } | undefined,
  runtimeId: string,
  deps: PageDeps,
  budget: PageBudget = PAGE_BUDGET,
): Promise<TranscriptAnswer | undefined> {
  if (!message || typeof message !== "object" || (message as { type?: unknown }).type !== TRANSCRIPT_TYPE) return undefined;
  if (sender?.id !== runtimeId || !isWatchUrl(deps.href())) return undefined;
  deps.pauseVideos();
  // A background tab is slowed down by the browser: give the page time to render before looking for the button.
  const readyBy = deps.now() + budget.readyMs;
  while (!deps.ready()) {
    if (deps.now() >= readyBy) return { reason: "the video page did not finish loading" };
    await deps.sleep(budget.tickMs);
    deps.pauseVideos();
  }
  // Whatever is left of the ready budget goes to finding the button, plus a short floor.
  const pressed = await deps.press(Math.max(budget.buttonMs, readyBy - deps.now()));
  deps.pauseVideos();
  if (!pressed) {
    // Only a page that shows the video and no button is a video without captions.
    const gate = deps.gate()?.replace(/\s+/g, " ").trim();
    if (gate && /not a bot|unusual traffic/i.test(gate)) return { reason: "YouTube asked for a verification on the video page" };
    if (gate) return { reason: "the video page showed a message instead of the video" };
    // Only a page whose own data lists no captions is a video without captions. Firefox does not
    // build a hidden page's description, so there the button never shows even when the video has one.
    if (deps.listsTranscript()) return { reason: NOT_DRAWN };
    return { reason: NO_BUTTON };
  }
  // Wait for the lines, and for their count to stop growing.
  const rowsBy = deps.now() + budget.rowsMs;
  let rows = deps.rows();
  for (;;) {
    if (deps.now() >= rowsBy) break;
    await deps.sleep(budget.tickMs);
    const again = deps.rows();
    if (rows.length && again.length === rows.length) break;
    rows = again;
  }
  deps.pauseVideos();
  return rows.length ? { rows } : { reason: "the transcript panel stayed empty" };
}
