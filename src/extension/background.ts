import {
  isBookmarkGraphQLUrl,
  parseBookmarksGraphQLResponse,
} from "../parser/xGraphql";
import { storage } from "../storage/idb";
import type { UpsertBatchResult } from "../types/models";
import { addRuntimeMessageListener, getBrowserApi } from "./browserApi";

const api = getBrowserApi();

async function updateToolbarBadge(inboxCount?: number): Promise<void> {
  if (!api?.action) return;
  try {
    let count = inboxCount;
    if (typeof count !== "number") {
      const all = await storage.getAllBookmarks();
      count = all.filter((b) => b.status === "inbox").length;
    }
    const text = count > 0 ? (count > 999 ? "999+" : String(count)) : "";
    await api.action.setBadgeText({ text });
    await api.action.setBadgeBackgroundColor({ color: "#2563eb" });
    if (api.action.setBadgeTextColor) {
      await api.action.setBadgeTextColor({ color: "#ffffff" });
    }
  } catch {
    // Badge update is best-effort
  }
}

async function openOrFocusAppTab(): Promise<void> {
  if (!api?.tabs) return;
  const appUrl = api.runtime.getURL("app.html");
  const existing = await api.tabs.query({ url: `${appUrl}*` });
  const target = existing[0];
  if (target?.id !== undefined) {
    await api.tabs.update(target.id, { active: true });
    if (target.windowId !== undefined && api.windows) {
      await api.windows.update(target.windowId, { focused: true });
    }
    return;
  }
  await api.tabs.create({ url: appUrl });
}

async function injectScriptsIntoTab(tabId: number): Promise<void> {
  if (!api?.scripting) return;
  try {
    await api.scripting.executeScript({
      target: { tabId },
      files: ["content-tap.js"],
      world: "MAIN",
    });
  } catch {
    // Ignore tabs where host permission is unavailable
  }
  try {
    await api.scripting.executeScript({
      target: { tabId },
      files: ["content-hud.js"],
      world: "ISOLATED",
    });
  } catch {
    // Ignore tabs where host permission is unavailable
  }
}

async function injectIntoOpenXTabs(): Promise<void> {
  if (!api?.tabs || !api?.scripting) return;
  try {
    const xTabs = await api.tabs.query({
      url: ["https://x.com/*", "https://twitter.com/*"],
    });
    for (const tab of xTabs) {
      if (tab.id !== undefined) {
        await injectScriptsIntoTab(tab.id);
      }
    }
  } catch {
    // Best effort
  }
}

async function openOrFocusXBookmarksTab(): Promise<void> {
  if (!api?.tabs) return;
  const existing = await api.tabs.query({
    url: [
      "https://x.com/i/bookmarks*",
      "https://x.com/i/history*",
      "https://twitter.com/i/bookmarks*",
      "https://twitter.com/i/history*",
    ],
  });
  const target = existing[0];
  if (target?.id !== undefined) {
    await api.tabs.update(target.id, { active: true });
    if (target.windowId !== undefined && api.windows) {
      await api.windows.update(target.windowId, { focused: true });
    }
    await injectScriptsIntoTab(target.id);
    return;
  }
  await api.tabs.create({ url: "https://x.com/i/bookmarks" });
}

async function ingestGraphQLPayload(
  payload: unknown,
  sourceTabId?: number
): Promise<UpsertBatchResult | null> {
  const parsed = parseBookmarksGraphQLResponse(payload);
  if (parsed.bookmarks.length === 0) return null;

  const summary = await storage.upsertCapturedBookmarks(parsed.bookmarks);
  await updateToolbarBadge(summary.totalInbox);

  // Notify any open app.html tab(s)
  try {
    await api?.runtime.sendMessage({
      type: "XBOOKMARKER_DATA_CHANGED",
      summary,
    });
  } catch {
    // No app tab currently listening — expected
  }

  // Notify the originating x.com tab HUD with fresh counts
  if (api?.tabs && typeof sourceTabId === "number" && sourceTabId >= 0) {
    try {
      await api.tabs.sendMessage(sourceTabId, {
        type: "XBOOKMARKER_SYNC_PROGRESS",
        added: summary.added,
        updated: summary.updated,
        totalInbox: summary.totalInbox,
        totalBookmarks: summary.totalBookmarks,
      });
    } catch {
      // HUD might not be mounted yet
    }
  }

  return summary;
}

async function decodeResponseChunks(
  chunks: ArrayBuffer[]
): Promise<unknown | null> {
  if (chunks.length === 0) return null;

  let totalBytes = 0;
  for (const chunk of chunks) {
    totalBytes += chunk.byteLength;
  }
  if (totalBytes === 0) return null;

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(new Uint8Array(chunk), offset);
    offset += chunk.byteLength;
  }

  // 1. Check if bytes are already plain UTF-8 JSON (standard Gecko StreamFilter behavior)
  try {
    const text = new TextDecoder("utf-8").decode(merged).trim();
    if (text.startsWith("{") || text.startsWith("[")) {
      return JSON.parse(text);
    }
  } catch {
    // Fall through to decompression checks
  }

  // 2. Check gzip magic bytes (0x1f 0x8b)
  if (
    merged.length >= 2 &&
    merged[0] === 0x1f &&
    merged[1] === 0x8b &&
    typeof DecompressionStream !== "undefined"
  ) {
    try {
      const ds = new DecompressionStream("gzip");
      const stream = new Blob([merged]).stream().pipeThrough(ds);
      const text = await new Response(stream).text();
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  // 3. Fallback deflate check
  if (typeof DecompressionStream !== "undefined") {
    try {
      const ds = new DecompressionStream("deflate");
      const stream = new Blob([merged]).stream().pipeThrough(ds);
      const text = await new Response(stream).text();
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  return null;
}

if (api) {
  // Open full-tab workspace when clicking the toolbar icon
  api.action?.onClicked.addListener(() => {
    void openOrFocusAppTab();
  });

  // Primary Firefox passive network capture via webRequest.filterResponseData
  if (api.webRequest?.filterResponseData) {
    const filterFn = api.webRequest.filterResponseData.bind(api.webRequest);
    api.webRequest.onBeforeRequest.addListener(
      (details) => {
        if (details.method !== "GET" && details.method !== "POST") return;
        if (!isBookmarkGraphQLUrl(details.url)) return;

        try {
          const filter = filterFn(details.requestId);
          const chunks: ArrayBuffer[] = [];

          filter.ondata = (event) => {
            // Pass through untouched immediately so X never stalls
            filter.write(event.data);
            chunks.push(event.data.slice(0));
          };

          filter.onstop = () => {
            filter.close();
            void decodeResponseChunks(chunks).then((json) => {
              if (json) {
                return ingestGraphQLPayload(json, details.tabId);
              }
              return null;
            });
          };

          filter.onerror = () => {
            try {
              filter.disconnect();
            } catch {
              // Ignore disconnect errors
            }
          };
        } catch {
          // Never interrupt X network requests
        }
      },
      {
        urls: [
          "https://x.com/i/api/graphql/*",
          "https://*.x.com/i/api/graphql/*",
          "https://*.x.com/graphql/*",
          "https://twitter.com/i/api/graphql/*",
          "https://*.twitter.com/i/api/graphql/*",
        ],
      },
      ["blocking"]
    );
  }

  // Runtime message hub (compatible with both Firefox browser.* and Chrome chrome.*)
  addRuntimeMessageListener((message, sender) => {
    switch (message.type) {
      case "XBOOKMARKER_RAW_GRAPHQL":
        return ingestGraphQLPayload(message.payload, sender.tab?.id);
      case "XBOOKMARKER_OPEN_APP":
        return openOrFocusAppTab().then(() => ({ ok: true }));
      case "XBOOKMARKER_OPEN_X_BOOKMARKS":
        return openOrFocusXBookmarksTab().then(() => ({ ok: true }));
      case "XBOOKMARKER_GET_STATS":
        return (async () => {
          await storage.wakeExpiredSnoozed();
          const [bookmarks, syncMeta] = await Promise.all([
            storage.getAllBookmarks(),
            storage.getSyncMeta(),
          ]);
          const totalInbox = bookmarks.filter((b) => b.status === "inbox").length;
          return {
            totalInbox,
            totalBookmarks: bookmarks.length,
            lastSyncAt: syncMeta.lastSyncAt,
            lastSyncAddedCount: syncMeta.lastSyncAddedCount,
          };
        })();
      case "XBOOKMARKER_DATA_CHANGED":
        return updateToolbarBadge(message.summary?.totalInbox).then(() => ({
          ok: true,
        }));
      default:
        return undefined;
    }
  });

  // Lifecycle hooks for both Chrome MV3 service workers and Firefox background scripts
  api.runtime.onInstalled?.addListener(() => {
    void storage.wakeExpiredSnoozed().then(() => updateToolbarBadge());
    void injectIntoOpenXTabs();
  });
  api.runtime.onStartup?.addListener(() => {
    void storage.wakeExpiredSnoozed().then(() => updateToolbarBadge());
  });
  api.permissions?.onAdded?.addListener(() => {
    void injectIntoOpenXTabs();
  });
  void storage.wakeExpiredSnoozed().then(() => updateToolbarBadge());
}
