import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    cssCodeSplit: true,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        work: resolve(__dirname, "work.html"),
        play: resolve(__dirname, "play.html"),
        about: resolve(__dirname, "about.html"),
        admin: resolve(__dirname, "admin.html")
      },
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, "/");
          if (norm.includes("src/js/state.js") || norm.includes("src/js/viewport-observer.js")) return "shared-core";
          if (norm.includes("src/js/scroll-choreography.js") || norm.includes("src/js/smooth-scroll.js")) return "scroll-engine";
          if (norm.includes("src/js/github-sync.js")) return "github-sync";
          if (norm.includes("src/js/view-only-exporter.js")) return "exporter";
        },
        entryFileNames: "assets/js/[name]-[hash].js",
        chunkFileNames: "assets/js/[name]-[hash].js",
        assetFileNames: (assetInfo) => {
          const name = assetInfo.name || "";
          if (name.endsWith(".css")) return "assets/css/[name]-[hash][extname]";
          if (/\.(png|jpe?g|webp|svg)$/i.test(name)) return "assets/img/[name]-[hash][extname]";
          return "assets/[name]-[hash][extname]";
        }
      }
    }
  }
});
