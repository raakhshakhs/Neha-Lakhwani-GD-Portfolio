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
        admin: resolve(__dirname, "admin.html")
      },
      output: {
        manualChunks(id) {
          if (id.includes("scroll-choreography")) return "scroll-engine";
          if (id.includes("github-sync")) return "github-sync";
          if (id.includes("admin")) return "admin-panel";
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
