import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  server: {
    open: "/app.html",
  },
  build: {
    outDir: "dist/firefox",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        app: resolve(__dirname, "app.html"),
      },
    },
  },
});
