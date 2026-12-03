import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");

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

for (const item of entries) {
  await build({
    configFile: false,
    root: rootDir,
    publicDir: false,
    build: {
      outDir: resolve(rootDir, "dist"),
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
