import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(resolve(rootDir, "package.json"), "utf8"));

const DESCRIPTION =
  "Local-first queue and project workspace for X bookmarks. Read-only sync with no automated writes on X.";

const CONTENT_SCRIPTS = [
  {
    matches: ["https://x.com/*", "https://twitter.com/*"],
    js: ["content-tap.js"],
    run_at: "document_start",
    world: "MAIN",
  },
  {
    matches: ["https://x.com/*", "https://twitter.com/*"],
    js: ["content-hud.js"],
    run_at: "document_idle",
  },
];

const ACTION = {
  default_title: "Open XBookmarker",
  default_icon: {
    "16": "icons/icon-16.png",
    "32": "icons/icon-32.png",
    "48": "icons/icon-48.png",
  },
};

export function createManifest(target) {
  const base = {
    manifest_version: 3,
    name: "XBookmarker",
    version: pkg.version,
    description: DESCRIPTION,
    icons:
      target === "firefox"
        ? {
            "16": "icons/icon-16.png",
            "32": "icons/icon-32.png",
            "48": "icons/icon-48.png",
            "96": "icons/icon-96.png",
            "128": "icons/icon-128.png",
          }
        : {
            "16": "icons/icon-16.png",
            "32": "icons/icon-32.png",
            "48": "icons/icon-48.png",
            "128": "icons/icon-128.png",
          },
    action: ACTION,
  };

  if (target === "firefox") {
    return {
      ...base,
      permissions: ["tabs", "scripting", "webRequest", "webRequestBlocking"],
      host_permissions: [
        "https://x.com/*",
        "https://*.x.com/*",
        "https://twitter.com/*",
        "https://*.twitter.com/*",
      ],
      background: {
        scripts: ["background.js"],
      },
      content_scripts: CONTENT_SCRIPTS,
      browser_specific_settings: {
        gecko: {
          id: "xbookmarker@altaica0.github.io",
          strict_min_version: "142.0",
          data_collection_permissions: {
            required: ["none"],
          },
        },
      },
    };
  }

  if (target === "chrome") {
    return {
      ...base,
      minimum_chrome_version: "116",
      permissions: ["tabs", "scripting"],
      host_permissions: ["https://x.com/*", "https://twitter.com/*"],
      background: {
        service_worker: "background.js",
      },
      content_scripts: CONTENT_SCRIPTS,
    };
  }

  throw new Error(`Unknown extension build target: ${target}`);
}
