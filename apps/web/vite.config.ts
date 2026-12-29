import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  envDir: path.resolve(root, "../.."),
  resolve: {
    alias: { "@": path.resolve(root, "src") },
  },
  optimizeDeps: {
    include: ["@packpdf/pdf > pdf-lib"],
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          msal: ["@azure/msal-browser"],
          vendor: ["react", "react-dom", "zustand", "zod", "lucide-react"],
        },
      },
    },
  },
  server: {
    host: "127.0.0.1",
    port: 47231,
    strictPort: true,
  },
  preview: {
    host: "127.0.0.1",
    port: 47231,
    strictPort: true,
  },
});
