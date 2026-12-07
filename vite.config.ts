import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const single = process.env.SINGLE_FILE === "1";

export default defineConfig({
  plugins: [react(), tailwindcss(), ...(single ? [viteSingleFile()] : [])],
  server: { host: true, port: 5173 },
  build: {
    chunkSizeWarningLimit: 9000, // single-file build inlines everything by design
    assetsInlineLimit: single ? 100 * 1024 * 1024 : 4096,
  },
});
