import type { RuntimeMessage } from "../types/models";

// Minimal typed surface for WebExtension `browser` API (Firefox MV3 primary)
export interface WebExtBrowser {
  runtime: {
    id?: string;
    getURL(path: string): string;
    sendMessage(message: RuntimeMessage): Promise<unknown>;
    onMessage: {
      addListener(
        cb: (
          message: RuntimeMessage,
          sender: { tab?: { id?: number; url?: string } }
        ) => Promise<unknown> | unknown
      ): void;
      removeListener(
        cb: (
          message: RuntimeMessage,
          sender: { tab?: { id?: number; url?: string } }
        ) => Promise<unknown> | unknown
      ): void;
    };
  };
  tabs?: {
    query(queryInfo: { url?: string | string[] }): Promise<
      Array<{ id?: number; windowId?: number; url?: string }>
    >;
    create(createProperties: { url: string }): Promise<{ id?: number }>;
    update(
      tabId: number,
      updateProperties: { active?: boolean; url?: string }
    ): Promise<unknown>;
    sendMessage(tabId: number, message: RuntimeMessage): Promise<unknown>;
  };
  windows?: {
    update(windowId: number, updateInfo: { focused?: boolean }): Promise<unknown>;
  };
  action?: {
    onClicked: {
      addListener(cb: () => void): void;
    };
    setBadgeText(details: { text: string }): Promise<void>;
    setBadgeBackgroundColor(details: { color: string }): Promise<void>;
    setBadgeTextColor?(details: { color: string }): Promise<void>;
  };
  permissions?: {
    contains(permissions: { origins?: string[] }): Promise<boolean>;
    request(permissions: { origins?: string[] }): Promise<boolean>;
    onAdded?: {
      addListener(cb: (permissions: { origins?: string[] }) => void): void;
    };
  };
  scripting?: {
    executeScript(injection: {
      target: { tabId: number };
      files: string[];
      world?: "MAIN" | "ISOLATED";
    }): Promise<unknown>;
  };
  webRequest?: {
    onBeforeRequest: {
      addListener(
        cb: (details: {
          requestId: string;
          url: string;
          tabId: number;
          method: string;
        }) => void,
        filter: { urls: string[] },
        extraInfoSpec?: string[]
      ): void;
    };
    filterResponseData?(requestId: string): {
      ondata: ((event: { data: ArrayBuffer }) => void) | null;
      onstop: (() => void) | null;
      onerror: (() => void) | null;
      write(data: ArrayBuffer | Uint8Array): void;
      close(): void;
      disconnect(): void;
    };
  };
}

export const X_HOST_ORIGINS = [
  "https://x.com/*",
  "https://*.x.com/*",
  "https://twitter.com/*",
  "https://*.twitter.com/*",
];

export function getBrowserApi(): WebExtBrowser | null {
  const g = globalThis as unknown as {
    browser?: WebExtBrowser;
    chrome?: WebExtBrowser;
  };
  if (g.browser?.runtime?.id) return g.browser;
  if (g.chrome?.runtime?.id) return g.chrome;
  return null;
}

export function isExtensionContext(): boolean {
  return getBrowserApi() !== null;
}

export async function hasXHostPermissions(): Promise<boolean> {
  const api = getBrowserApi();
  if (!api?.permissions) return false;
  try {
    return await api.permissions.contains({ origins: ["https://x.com/*"] });
  } catch {
    return false;
  }
}

export async function requestXHostPermissions(): Promise<boolean> {
  const api = getBrowserApi();
  if (!api?.permissions) return false;
  try {
    return await api.permissions.request({ origins: X_HOST_ORIGINS });
  } catch {
    return false;
  }
}

export async function sendExtensionMessage(
  message: RuntimeMessage
): Promise<unknown> {
  const api = getBrowserApi();
  if (!api) return null;
  try {
    return await api.runtime.sendMessage(message);
  } catch {
    return null;
  }
}

export async function openXBookmarksPage(): Promise<void> {
  const api = getBrowserApi();
  if (api) {
    await sendExtensionMessage({ type: "XBOOKMARKER_OPEN_X_BOOKMARKS" });
    return;
  }
  window.open("https://x.com/i/bookmarks", "_blank", "noopener,noreferrer");
}
