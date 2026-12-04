import type { RuntimeMessage } from "../types/models";
import { addRuntimeMessageListener, getBrowserApi } from "./browserApi";

const MESSAGE_SOURCE = "xbookmarker-passive-tap";
const HOST_ID = "xbookmarker-sync-hud-host";
const GUARD_KEY = "__xbookmarkerHudInstalled";
const api = getBrowserApi();

const win = window as unknown as Record<string, unknown>;

if (api && !win[GUARD_KEY]) {
  win[GUARD_KEY] = true;

  interface HudState {
    totalBookmarks: number;
    totalInbox: number;
    sessionAdded: number;
    sessionPages: number;
    dismissed: boolean;
    pulsing: boolean;
  }

  const state: HudState = {
    totalBookmarks: 0,
    totalInbox: 0,
    sessionAdded: 0,
    sessionPages: 0,
    dismissed: false,
    pulsing: false,
  };

  let hostEl: HTMLElement | null = null;
  let statusEl: HTMLDivElement | null = null;
  let subEl: HTMLDivElement | null = null;
  let dotEl: HTMLSpanElement | null = null;
  let pulseTimer: number | null = null;

  // After an extension update or reload, this instance is orphaned: runtime.id
  // goes away and sendMessage throws synchronously. The re-injected instance
  // takes over the page, so an orphaned one must stay quiet.
  const isContextAlive = (): boolean => {
    try {
      return Boolean(api.runtime?.id);
    } catch {
      return false;
    }
  };

  const sendToBackground = (message: RuntimeMessage): void => {
    if (!isContextAlive()) return;
    try {
      void Promise.resolve(api.runtime.sendMessage(message)).catch(() => {});
    } catch {
      // Context invalidated mid-call
    }
  };

  const isBookmarksRoute = (): boolean =>
    /^\/i\/history(?:\/|$)|\/bookmarks(?:\/|$)/i.test(window.location.pathname);

  const applyStyles = (
    el: HTMLElement,
    styles: Partial<CSSStyleDeclaration>
  ): void => {
    for (const [key, value] of Object.entries(styles)) {
      if (value !== undefined) {
        (el.style as unknown as Record<string, string>)[key] = String(value);
      }
    }
  };

  const renderHud = (): void => {
    if (!statusEl || !subEl || !dotEl) return;

    if (state.sessionAdded > 0) {
      statusEl.textContent = `+${state.sessionAdded} synced · ${state.totalInbox} in queue`;
      subEl.textContent = `Scroll down for more · ${state.totalBookmarks} saved`;
    } else if (state.sessionPages > 0) {
      statusEl.textContent = `Caught up here · ${state.totalInbox} in queue`;
      subEl.textContent = `Scroll down for older bookmarks · ${state.totalBookmarks} saved`;
    } else {
      statusEl.textContent = `XBookmarker · ${state.totalInbox} in queue`;
      subEl.textContent = "Scroll down to sync";
    }

    if (state.pulsing) {
      applyStyles(dotEl, {
        backgroundColor: "#34d399",
        boxShadow: "0 0 0 6px rgba(52, 211, 153, 0.28)",
        transform: "scale(1.15)",
      });
    } else {
      applyStyles(dotEl, {
        backgroundColor: "#3b82f6",
        boxShadow: "none",
        transform: "scale(1)",
      });
    }
  };

  const triggerPulse = (): void => {
    state.pulsing = true;
    renderHud();
    if (pulseTimer !== null) window.clearTimeout(pulseTimer);
    pulseTimer = window.setTimeout(() => {
      state.pulsing = false;
      renderHud();
    }, 1600);
  };

  const unmountHud = (): void => {
    const existing = document.getElementById(HOST_ID);
    if (existing) {
      try {
        (existing as HTMLElement & { hidePopover?: () => void }).hidePopover?.();
      } catch {
        // Ignore
      }
      existing.remove();
    }
    hostEl = null;
    statusEl = null;
    subEl = null;
    dotEl = null;
  };

  const refreshInitialStats = async (): Promise<void> => {
    try {
      const res = (await api.runtime.sendMessage({
        type: "XBOOKMARKER_GET_STATS",
      })) as { totalInbox?: number; totalBookmarks?: number } | undefined;
      if (res) {
        state.totalInbox = res.totalInbox ?? state.totalInbox;
        state.totalBookmarks = res.totalBookmarks ?? state.totalBookmarks;
        renderHud();
      }
    } catch {
      // Ignore transient startup errors
    }
  };

  const ensureTopLayer = (el: HTMLElement): void => {
    try {
      const pop = el as HTMLElement & {
        showPopover?: () => void;
        matches?: (sel: string) => boolean;
      };
      if (typeof pop.showPopover === "function" && !pop.matches?.(":popover-open")) {
        pop.showPopover();
      }
    } catch {
      // Fallback to high z-index fixed positioning
    }
  };

  // Pure DOM + CSSOM styling (no innerHTML, no <style> tag) so x.com CSP / Trusted Types never blocks it
  const mountHud = (): void => {
    if (state.dismissed || !isContextAlive()) return;
    if (document.readyState === "loading") return;
    const rootTarget = document.documentElement;
    if (!rootTarget) return;

    const existing = document.getElementById(HOST_ID);
    if (existing) {
      if (existing === hostEl) {
        ensureTopLayer(existing);
        return;
      }
      // Left behind by a previous extension instance (e.g. after an update);
      // its handlers are dead, so replace it with a fresh HUD.
      existing.remove();
    }

    const host = document.createElement("xbookmarker-hud");
    host.id = HOST_ID;
    try {
      host.setAttribute("popover", "manual");
    } catch {
      // Older browsers without Popover API
    }

    applyStyles(host, {
      all: "initial",
      position: "fixed",
      inset: "auto 20px 76px auto",
      top: "auto",
      left: "auto",
      right: "20px",
      bottom: "76px",
      width: "max-content",
      height: "auto",
      margin: "0",
      padding: "0",
      border: "none",
      background: "transparent",
      overflow: "visible",
      zIndex: "2147483647",
      display: "block",
      visibility: "visible",
      opacity: "1",
      pointerEvents: "auto",
      fontFamily:
        "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    });

    const shadow = host.attachShadow({ mode: "open" });

    const pill = document.createElement("div");
    applyStyles(pill, {
      display: "flex",
      alignItems: "center",
      gap: "12px",
      backgroundColor: "rgba(15, 15, 18, 0.96)",
      color: "#f4f4f5",
      border: "1px solid rgba(255, 255, 255, 0.16)",
      borderRadius: "14px",
      padding: "10px 12px 10px 14px",
      boxShadow: "0 12px 32px rgba(0, 0, 0, 0.52)",
      backdropFilter: "blur(12px)",
      fontSize: "13px",
      lineHeight: "1.3",
      fontFamily:
        "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      boxSizing: "border-box",
    });

    const left = document.createElement("div");
    applyStyles(left, {
      display: "flex",
      alignItems: "center",
      gap: "10px",
    });

    const dot = document.createElement("span");
    applyStyles(dot, {
      width: "8px",
      height: "8px",
      borderRadius: "999px",
      backgroundColor: "#3b82f6",
      flexShrink: "0",
      display: "inline-block",
      transition: "transform 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease",
    });

    const textWrap = document.createElement("div");

    const title = document.createElement("div");
    applyStyles(title, {
      fontWeight: "600",
      color: "#fafafa",
      fontSize: "13px",
      letterSpacing: "-0.01em",
      whiteSpace: "nowrap",
    });
    title.textContent = "XBookmarker";

    const sub = document.createElement("div");
    applyStyles(sub, {
      fontSize: "11px",
      color: "#a1a1aa",
      marginTop: "2px",
      whiteSpace: "nowrap",
    });
    sub.textContent = "Scroll down to sync";

    textWrap.appendChild(title);
    textWrap.appendChild(sub);
    left.appendChild(dot);
    left.appendChild(textWrap);

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.textContent = "Open Queue";
    applyStyles(openBtn, {
      backgroundColor: "#2563eb",
      color: "#ffffff",
      border: "none",
      borderRadius: "8px",
      padding: "6px 11px",
      fontSize: "12px",
      fontWeight: "600",
      cursor: "pointer",
      whiteSpace: "nowrap",
      fontFamily: "inherit",
    });
    openBtn.addEventListener("mouseenter", () => {
      openBtn.style.backgroundColor = "#3b82f6";
    });
    openBtn.addEventListener("mouseleave", () => {
      openBtn.style.backgroundColor = "#2563eb";
    });
    openBtn.addEventListener("click", () => {
      sendToBackground({ type: "XBOOKMARKER_OPEN_APP" });
    });

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "×";
    closeBtn.setAttribute("aria-label", "Hide XBookmarker pill");
    applyStyles(closeBtn, {
      backgroundColor: "transparent",
      border: "none",
      color: "#71717a",
      cursor: "pointer",
      padding: "4px 6px",
      fontSize: "16px",
      lineHeight: "1",
      borderRadius: "6px",
      fontFamily: "inherit",
    });
    closeBtn.addEventListener("mouseenter", () => {
      closeBtn.style.color = "#e4e4e7";
      closeBtn.style.backgroundColor = "rgba(255, 255, 255, 0.08)";
    });
    closeBtn.addEventListener("mouseleave", () => {
      closeBtn.style.color = "#71717a";
      closeBtn.style.backgroundColor = "transparent";
    });
    closeBtn.addEventListener("click", () => {
      state.dismissed = true;
      unmountHud();
    });

    pill.appendChild(left);
    pill.appendChild(openBtn);
    pill.appendChild(closeBtn);
    shadow.appendChild(pill);

    rootTarget.appendChild(host);
    ensureTopLayer(host);

    hostEl = host;
    statusEl = title;
    subEl = sub;
    dotEl = dot;

    renderHud();
    void refreshInitialStats();
  };

  const syncRouteVisibility = (): void => {
    if (!isContextAlive()) return;
    if (isBookmarksRoute()) {
      mountHud();
    } else {
      state.dismissed = false;
      state.sessionAdded = 0;
      state.sessionPages = 0;
      unmountHud();
    }
  };

  // Forward passive MAIN-world tap payloads to background script
  window.addEventListener("message", (event: MessageEvent) => {
    if (event.source !== window || event.origin !== window.location.origin) {
      return;
    }
    const data = event.data as
      | { source?: string; payload?: unknown; sourceUrl?: string }
      | undefined;
    if (!data || data.source !== MESSAGE_SOURCE || !data.payload) return;

    sendToBackground({
      type: "XBOOKMARKER_RAW_GRAPHQL",
      payload: data.payload,
      sourceUrl: data.sourceUrl,
    });
  });

  // Receive live sync progress back from background script
  addRuntimeMessageListener((message) => {
    if (message.type === "XBOOKMARKER_SYNC_PROGRESS") {
      state.totalInbox = message.totalInbox;
      state.totalBookmarks = message.totalBookmarks;
      state.sessionAdded += message.added;
      state.sessionPages += 1;
      if (isBookmarksRoute()) {
        mountHud();
        triggerPulse();
      }
    }
  });

  // Track SPA route transitions and guard against X hydration/DOM sweeps.
  // Listener registration above runs at document_start so early GraphQL
  // responses are never missed; DOM mounting waits until document parsing finishes.
  let lastHref = window.location.href;
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", syncRouteVisibility, {
      once: true,
    });
  } else {
    syncRouteVisibility();
  }
  window.addEventListener("popstate", syncRouteVisibility);
  const routeTimer = window.setInterval(() => {
    if (!isContextAlive()) {
      window.clearInterval(routeTimer);
      return;
    }
    if (document.readyState === "loading") return;
    if (window.location.href !== lastHref) {
      lastHref = window.location.href;
      syncRouteVisibility();
    } else if (isBookmarksRoute() && !state.dismissed) {
      if (!hostEl || !document.documentElement.contains(hostEl)) {
        mountHud();
      } else {
        ensureTopLayer(hostEl);
      }
    }
  }, 500);
}
