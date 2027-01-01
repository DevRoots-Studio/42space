import { site } from "@42space/ui/site.ts";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  define: {
    // Vercel serves its analytics script only on its own deployments.
    __VERCEL__: JSON.stringify(Boolean(process.env.VERCEL)),
  },
  plugins: [
    // Every page is written to a file, so any static host can serve the site.
    tanstackStart({
      prerender: { enabled: true, crawlLinks: true },
      pages: [{ path: "/404", prerender: { outputPath: "/404.html" }, sitemap: { exclude: true } }],
      sitemap: { enabled: true, host: site.url },
    }),
    react(),
  ],
});
