import { fileURLToPath } from "node:url";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { docs } from "./plugins/docs.ts";
import { site } from "./src/site.ts";

export default defineConfig({
  define: {
    // Vercel serves its analytics script only on its own deployments.
    __VERCEL__: JSON.stringify(Boolean(process.env.VERCEL)),
  },
  plugins: [
    docs(fileURLToPath(new URL("./content/docs", import.meta.url))),
    // Every page is written to a file, so any static host can serve the site.
    tanstackStart({
      prerender: { enabled: true, crawlLinks: true },
      pages: [{ path: "/404", prerender: { outputPath: "/404.html" }, sitemap: { exclude: true } }],
      sitemap: { enabled: true, host: site.url },
    }),
    react(),
  ],
});
