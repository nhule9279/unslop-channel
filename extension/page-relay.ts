/**
 * Content script on https://www.youtube.com/* (spec 2026-12-08-extension-page-relay).
 * Answers one message from this extension: send a youtubei browse or next POST from
 * this page, so it carries YouTube's own origin. No cookies, no extra headers.
 */
import { answerRelay } from "./page-relay-core.ts";

type MessageApi = {
  runtime: {
    id: string;
    onMessage: {
      addListener(cb: (message: unknown, sender: { id?: string }, sendResponse: (answer: unknown) => void) => boolean | void): void;
    };
  };
};

const scope = globalThis as unknown as { browser?: MessageApi; chrome?: MessageApi; content?: { fetch?: typeof fetch } };
const api = scope.browser ?? scope.chrome;
// Firefox runs a content script's plain fetch with the extension's origin; content.fetch uses the page's.
const pageFetch: typeof fetch = scope.content?.fetch ? scope.content.fetch.bind(scope.content) : fetch.bind(globalThis);

api?.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const runtimeId = api.runtime.id;
  void answerRelay(message, sender, runtimeId, pageFetch).then(
    (answer) => sendResponse(answer),
    () => sendResponse(undefined),
  );
  return true; // The answer comes asynchronously.
});
