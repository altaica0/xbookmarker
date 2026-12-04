import { isBookmarkGraphQLUrl } from "../parser/xGraphql";

/**
 * Passive, strictly read-only MAIN-world tap for X's Bookmarks GraphQL responses.
 * - Never modifies requests, headers, or responses.
 * - Ignores all mutations and all non-bookmark endpoints.
 * - Works identically across Firefox and Chrome (encoding-agnostic for br/zstd/gzip);
 *   background IndexedDB deduplicates captured items by tweet ID.
 */
const MESSAGE_SOURCE = "xbookmarker-passive-tap";
const GLOBAL_GUARD = "__xbookmarkerTapInstalled";

const win = window as unknown as Record<string, unknown>;

if (!win[GLOBAL_GUARD]) {
  win[GLOBAL_GUARD] = true;

  const forwardJsonText = (url: string, text: string) => {
    if (!text) return;
    try {
      const payload = JSON.parse(text);
      window.postMessage(
        {
          source: MESSAGE_SOURCE,
          sourceUrl: url,
          payload,
        },
        window.location.origin
      );
    } catch {
      // Ignore non-JSON or partial responses
    }
  };

  // 1. Passive fetch observer
  const originalFetch = window.fetch.bind(window);
  window.fetch = async function (
    input: RequestInfo | URL,
    init?: RequestInit
  ): Promise<Response> {
    const response = await originalFetch(input, init);
    try {
      const rawUrl =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      const url =
        response.url || new URL(rawUrl, window.location.origin).href;

      if (response.ok && isBookmarkGraphQLUrl(url)) {
        const clone = response.clone();
        void clone
          .text()
          .then((text) => forwardJsonText(url, text))
          .catch(() => {});
      }
    } catch {
      // Never affect host page
    }
    return response;
  };

  // 2. Passive XMLHttpRequest observer
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;
  const urlSymbol = Symbol("xbookmarkerUrl");

  XMLHttpRequest.prototype.open = function (
    method: string,
    url: string | URL,
    async?: boolean,
    username?: string | null,
    password?: string | null
  ) {
    try {
      const resolved =
        typeof url === "string"
          ? new URL(url, window.location.origin).href
          : url.href;
      (this as unknown as Record<symbol, string>)[urlSymbol] = resolved;
    } catch {
      // Ignore malformed URLs
    }
    return originalOpen.call(
      this,
      method,
      url as string,
      async ?? true,
      username,
      password
    );
  };

  XMLHttpRequest.prototype.send = function (
    body?: Document | XMLHttpRequestBodyInit | null
  ) {
    try {
      const targetUrl = (this as unknown as Record<symbol, string>)[urlSymbol];
      if (targetUrl && isBookmarkGraphQLUrl(targetUrl)) {
        this.addEventListener("load", () => {
          try {
            if (
              this.status >= 200 &&
              this.status < 300 &&
              (this.responseType === "" || this.responseType === "text")
            ) {
              forwardJsonText(targetUrl, this.responseText);
            }
          } catch {
            // Never affect host page
          }
        });
      }
    } catch {
      // Never affect host page
    }
    return originalSend.call(this, body);
  };
}
