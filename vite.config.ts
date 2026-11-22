import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
    // YEREL GELİŞTİRME: /api çağrılarını canlı Mini sitesine yönlendir (ajan/chat çalışsın).
    // Kapatmak için: VITE_NO_API_PROXY=1
    proxy: process.env.VITE_NO_API_PROXY
      ? undefined
      : {
          "/api": {
            target: "https://miniai-eta.vercel.app",
            changeOrigin: true,
            secure: true,
          },
          "/chatrequest": {
            target: "https://miniai-eta.vercel.app",
            changeOrigin: true,
            secure: true,
          },
        },
  },
  plugins: [react()].filter(Boolean),
  optimizeDeps: {
    include: ["lucide-react", "react", "react-dom", "react-router-dom"],
  },
  build: {
    target: "esnext",
    sourcemap: false,
    minify: "esbuild",
    cssMinify: "esbuild",
    reportCompressedSize: false,
    chunkSizeWarningLimit: 3000,
  },
  esbuild: {
    drop: mode === "production" ? ["console", "debugger"] : [],
    legalComments: "none",
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
  },
}));
