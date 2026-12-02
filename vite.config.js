import { defineConfig } from "vite";

export default defineConfig({
  // Relative base keeps the build portable: it works at a domain root and
  // under a GitHub Pages project path without rebuilding.
  base: "./",
  server: {
    port: 5173,
    open: false,
  },
  build: {
    target: "es2020",
    assetsInlineLimit: 0,
  },
});
