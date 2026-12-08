/**
 * Code that runs inside a YouTube video page: press the page's own "Show transcript" button and
 * read the panel it opens. No imports, so that Playwright can send it into a page (CLI) and the
 * browser extension's content script can bundle it (#127). It only reads what the page shows.
 */

/** The answer for a page that shows no "Show transcript" button: a video without captions, not a failed read. */
export const NO_BUTTON = "the page has no transcript button";

/** One line of the transcript panel as shown: its time stamp and its text. */
export interface PanelRow {
  t: string;
  text: string;
}

/** Runs inside the page: open the description if needed and press the page's own "Show transcript" button. */
/* c8 ignore start */
export function pressShowTranscript(waitMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const started = Date.now();
    const tick = () => {
      const inSection = document.querySelector<HTMLElement>("ytd-video-description-transcript-section-renderer button");
      const byLabel = [...document.querySelectorAll<HTMLElement>("button, [role=button]")].find((b) => /show transcript/i.test(`${b.getAttribute("aria-label") ?? ""} ${b.textContent ?? ""}`));
      const button = inSection ?? byLabel;
      if (button) {
        button.click();
        resolve(true);
        return;
      }
      document.querySelector<HTMLElement>("ytd-text-inline-expander #expand, #description-inline-expander #expand")?.click();
      if (Date.now() - started > waitMs) resolve(false);
      else setTimeout(tick, 400);
    };
    tick();
  });
}
export function readPanel(): PanelRow[] {
  const older = [...document.querySelectorAll("ytd-transcript-segment-renderer")].map((n) => ({ t: n.querySelector(".segment-timestamp")?.textContent?.trim() ?? "", text: n.querySelector(".segment-text")?.textContent ?? "" }));
  if (older.length) return older;
  // The newer panel: each segment shows a time, the same time in words, and the spoken line.
  const stamp = /^(\d+:\d\d(:\d\d)?|\d+ (second|minute|hour)s?(,? \d+ (second|minute|hour)s?)*)$/i;
  return [...document.querySelectorAll<HTMLElement>("transcript-segment-view-model")].map((n) => {
    const lines = (n.innerText ?? n.textContent ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
    return { t: lines.find((l) => /^\d+:\d\d(:\d\d)?$/.test(l)) ?? "", text: lines.filter((l) => !stamp.test(l)).join(" ") };
  });
}
/* c8 ignore stop */
