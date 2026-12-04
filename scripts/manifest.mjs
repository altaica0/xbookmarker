import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(resolve(rootDir, "package.json"), "utf8"));

const DESCRIPTION = "Queue and project workspace for your X bookmarks.";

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
    run_at: "document_start",
  },
];

const HOST_PERMISSIONS = ["https://x.com/*", "https://twitter.com/*"];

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
      permissions: ["scripting"],
      host_permissions: HOST_PERMISSIONS,
      background: {
        scripts: ["background.js"],
      },
      content_scripts: CONTENT_SCRIPTS,
      browser_specific_settings: {
        gecko: {
          id: "xbookmarker@altaica0.github.io",
          strict_min_version: "140.0",
          data_collection_permissions: {
            required: ["none"],
          },
        },
        // data_collection_permissions needs Firefox for Android 142+
        gecko_android: {
          strict_min_version: "142.0",
        },
      },
    };
  }

  if (target === "chrome") {
    return {
      ...base,
      minimum_chrome_version: "116",
      permissions: ["scripting"],
      host_permissions: HOST_PERMISSIONS,
      background: {
        service_worker: "background.js",
      },
      content_scripts: CONTENT_SCRIPTS,
    };
  }

  throw new Error(`Unknown extension build target: ${target}`);
}
