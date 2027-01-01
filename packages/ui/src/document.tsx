import { HeadContent, Outlet, Scripts, useRouterState } from "@tanstack/react-router";
import display from "@fontsource/special-gothic-expanded-one/files/special-gothic-expanded-one-latin-400-normal.woff2?url";
import text from "@fontsource-variable/special-gothic/files/special-gothic-latin-wght-normal.woff2?url";
import { site } from "./site.ts";

/** Set in the vite.config.ts of each site. */
declare const __VERCEL__: boolean;

/** The tags every page has. `script` runs before the first paint. */
export function documentHead({ url, styles, script }: { url: string; styles: string; script?: string }) {
  return {
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "color-scheme", content: script ? "light dark" : "light" },
      { property: "og:site_name", content: site.name },
      { property: "og:type", content: "website" },
      { property: "og:image", content: `${url}/social-card.png` },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preload", as: "font", type: "font/woff2", href: display, crossOrigin: "anonymous" as const },
      { rel: "preload", as: "font", type: "font/woff2", href: text, crossOrigin: "anonymous" as const },
      { rel: "stylesheet", href: styles },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
    scripts: [
      ...(script ? [{ children: script }] : []),
      ...(__VERCEL__ ? [{ src: "/_vercel/insights/script.js", defer: true }] : []),
    ],
  };
}

export function Document() {
  // 404.html is served at any address, so React can’t take it over. It works as plain HTML.
  const isStatic = useRouterState({ select: ({ location }) => location.pathname === "/404" });
  return (
    // The theme script of the documentation sets data-theme before React starts.
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Outlet />
        {!isStatic && <Scripts />}
      </body>
    </html>
  );
}
