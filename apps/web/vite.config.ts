import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { accountApi } from "./account-plugin";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), accountApi()],
  envDir: path.resolve(root, "../.."),
  resolve: {
    alias: { "@": path.resolve(root, "src") },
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
