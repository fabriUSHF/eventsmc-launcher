import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [react()],
  build: {
    outDir: "dist/public",
    emptyOutDir: true,
    rollupOptions: {
      input: mode === "pages" ? "index.html" : ["index.html", "admin.html"],
    },
  },
}));
