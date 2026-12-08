/**
 * Options page: an optional YouTube Data API key, kept only in extension local storage.
 */
import { API_KEY_STORAGE_KEY, normalizeApiKey, readApiKey } from "./api-key.ts";
import { extensionApi, transcriptWay } from "./browser.ts";
import { transcriptNote } from "./transcript-tab.ts";

export async function saveApiKey(
  api: { storage: { local: { set(items: Record<string, unknown>): Promise<void> } } },
  raw: string,
): Promise<"saved" | "removed"> {
  const key = normalizeApiKey(raw);
  await api.storage.local.set({ [API_KEY_STORAGE_KEY]: key ?? "" });
  return key ? "saved" : "removed";
}

function wireOptionsPage(): void {
  const transcriptNoteEl = document.getElementById("transcript-note");
  if (transcriptNoteEl) transcriptNoteEl.textContent = transcriptNote(transcriptWay(extensionApi()));
  const input = document.getElementById("api-key");
  const form = document.getElementById("key-form");
  const status = document.getElementById("key-status");
  if (!(input instanceof HTMLInputElement) || !form || !status) return;

  const saved = (kind: "saved" | "removed"): void => {
    status.textContent = kind === "saved"
      ? "Saved in this browser only. It is sent only with YouTube Data API requests."
      : "Key removed from this browser. Public pages are used.";
  };

  void (async () => {
    try {
      const all = await extensionApi().storage.local.get(null);
      const key = readApiKey(all);
      if (key) {
        input.value = key;
        status.textContent = "A key is saved in this browser only.";
      } else {
        status.textContent = "No key saved. Public pages are used.";
      }
    } catch (err) {
      status.textContent = err instanceof Error ? err.message : String(err);
    }
  })();

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void saveApiKey(extensionApi(), input.value).then(saved).catch((err: unknown) => {
      status.textContent = err instanceof Error ? err.message : String(err);
    });
  });
}

if (typeof document !== "undefined") wireOptionsPage();
