import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { createManifest } from "./manifest.mjs";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const distDir = resolve(rootDir, "dist");
const firefoxDir = resolve(distDir, "firefox");
const chromeDir = resolve(distDir, "chrome");

const argTarget = process.argv
  .find((arg) => arg.startsWith("--target="))
  ?.split("=")[1];
const targets =
  argTarget === "firefox" || argTarget === "chrome"
    ? [argTarget]
    : ["firefox", "chrome"];

const entries = [
  {
    name: "XBookmarkerBackground",
    entry: resolve(rootDir, "src/extension/background.ts"),
    fileName: "background.js",
  },
  {
    name: "XBookmarkerContentTap",
    entry: resolve(rootDir, "src/extension/contentTap.ts"),
    fileName: "content-tap.js",
  },
  {
    name: "XBookmarkerContentHud",
    entry: resolve(rootDir, "src/extension/contentHud.ts"),
    fileName: "content-hud.js",
  },
];

// Bundle the 3 self-contained extension scripts into the Vite app output (dist/firefox)
for (const item of entries) {
  await build({
    configFile: false,
    root: rootDir,
    publicDir: false,
    build: {
      outDir: firefoxDir,
      emptyOutDir: false,
      sourcemap: false,
      target: "es2022",
      lib: {
        entry: item.entry,
        name: item.name,
        formats: ["iife"],
        fileName: () => item.fileName,
      },
      rollupOptions: {
        output: {
          extend: true,
        },
      },
    },
  });
}

// Mirror shared bundle into dist/chrome before writing target-specific manifests
if (targets.includes("chrome")) {
  rmSync(chromeDir, { recursive: true, force: true });
  mkdirSync(chromeDir, { recursive: true });
  cpSync(firefoxDir, chromeDir, { recursive: true });
  writeFileSync(
    resolve(chromeDir, "manifest.json"),
    JSON.stringify(createManifest("chrome"), null, 2) + "\n",
    "utf8"
  );
}

if (targets.includes("firefox")) {
  writeFileSync(
    resolve(firefoxDir, "manifest.json"),
    JSON.stringify(createManifest("firefox"), null, 2) + "\n",
    "utf8"
  );
} else {
  rmSync(firefoxDir, { recursive: true, force: true });
}

console.log(
  `Built extension target(s): ${targets.map((t) => `dist/${t}`).join(", ")}`
);
