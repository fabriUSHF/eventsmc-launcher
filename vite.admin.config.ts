import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  base: "./",
  root,
  plugins: [react()],
  build: {
    outDir: resolve(root, "dist/admin"),
    emptyOutDir: false,
    rollupOptions: {
      input: resolve(root, "admin.html"),
    },
  },
});
