/**
 * The only place that branches between Chrome/Edge (sidePanel) and Firefox (sidebarAction).
 * The panel, options page and cache call these helpers and do not touch chrome.* or browser.*.
 */

export interface StorageArea {
  get(keys?: string | string[] | null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  clear(): Promise<void>;
}

export interface ExtensionApi {
  sidePanel?: {
    setPanelBehavior(behavior: { openPanelOnActionClick: boolean }): Promise<void>;
  };
  sidebarAction?: {
    open(): Promise<void> | void;
  };
  action: {
    onClicked: {
      addListener(cb: () => void): void;
    };
  };
  storage: {
    local: StorageArea;
  };
  runtime: {
    getURL(path: string): string;
    openOptionsPage(): Promise<void> | void;
    getManifest?(): { sandbox?: { pages?: string[] } };
  };
  tabs: {
    query(query: { active?: boolean; currentWindow?: boolean; url?: string }): Promise<Array<{ id?: number; url?: string; active?: boolean }>>;
    sendMessage(tabId: number, message: unknown): Promise<unknown>;
    // create, update, get and remove need no "tabs" permission (#127: transcripts in a background tab).
    create(props: { url: string; active: boolean }): Promise<{ id?: number }>;
    update(tabId: number, props: { muted: boolean }): Promise<unknown>;
    get(tabId: number): Promise<{ status?: string; url?: string }>;
    remove(tabId: number): Promise<void>;
    // Both events work without the "tabs" permission. The URL in them is only
    // filled in for sites in host_permissions, which is all the panel needs.
    onActivated?: { addListener(cb: () => void): void };
    onUpdated?: {
      addListener(cb: (tabId: number, change: { url?: string; status?: string }, tab: { active?: boolean }) => void): void;
    };
  };
}

type Scope = { browser?: ExtensionApi; chrome?: ExtensionApi };

/** Firefox exposes sidebarAction on `browser`. Chrome and Edge expose sidePanel on `chrome`. */
export function extensionApi(scope: Scope = globalThis as Scope): ExtensionApi {
  if (scope.browser?.sidebarAction) return scope.browser;
  if (scope.chrome) return scope.chrome;
  if (scope.browser) return scope.browser;
  throw new Error("Extension APIs are not available");
}

/** Chrome and Edge draw a video page in a background tab; Firefox does not, so it cannot read transcripts there (#127). */
export function readsTranscriptTabs(api: ExtensionApi): boolean {
  return !api.sidebarAction;
}

/**
 * Chrome and Edge open the side panel from the toolbar button.
 * Firefox has no sidePanel API: the same click opens the sidebar.
 * sidebarAction.open() has to run inside the click handler (a user gesture).
 */
export async function installPanelOpener(api: ExtensionApi): Promise<void> {
  if (api.sidePanel) {
    await api.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
    return;
  }
  if (!api.sidebarAction) throw new Error("This browser has no side panel or sidebar API");
  const sidebar = api.sidebarAction;
  api.action.onClicked.addListener(() => {
    Promise.resolve(sidebar.open()).catch((err: unknown) => {
      console.error("Failed to open the sidebar:", err);
    });
  });
}

export function runtimeUrl(path: string, api: ExtensionApi = extensionApi()): string {
  return api.runtime.getURL(path);
}

export function openOptionsPage(api: ExtensionApi = extensionApi()): Promise<void> {
  return Promise.resolve(api.runtime.openOptionsPage());
}

export async function activeTabUrl(api: ExtensionApi = extensionApi()): Promise<string | undefined> {
  const tabs = await api.tabs.query({ active: true, currentWindow: true });
  return tabs[0]?.url;
}

/**
 * Call `refresh` when the user switches tabs or the active tab moves to another page.
 * YouTube changes pages without a reload, so a new URL counts as well as a finished load.
 * Needs no "tabs" permission.
 */
export function onActiveTabChange(refresh: () => void, api: ExtensionApi = extensionApi()): void {
  api.tabs.onActivated?.addListener(() => refresh());
  api.tabs.onUpdated?.addListener((_tabId, change, tab) => {
    if (!tab.active) return;
    if (change.url !== undefined || change.status === "complete") refresh();
  });
}
