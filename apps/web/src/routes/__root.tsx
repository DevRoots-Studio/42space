import { createRootRoute, HeadContent, Outlet, Scripts, useRouterState } from "@tanstack/react-router";
import display from "@fontsource/special-gothic-expanded-one/files/special-gothic-expanded-one-latin-400-normal.woff2?url";
import text from "@fontsource-variable/special-gothic/files/special-gothic-latin-wght-normal.woff2?url";
import { themeScript } from "../components/themeToggle.tsx";
import { site } from "../site.ts";
import styles from "../styles/index.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "color-scheme", content: "light dark" },
      { property: "og:site_name", content: site.name },
      { property: "og:type", content: "website" },
      { property: "og:image", content: `${site.url}/social-card.png` },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preload", as: "font", type: "font/woff2", href: display, crossOrigin: "anonymous" },
      { rel: "preload", as: "font", type: "font/woff2", href: text, crossOrigin: "anonymous" },
      { rel: "stylesheet", href: styles },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
    scripts: [
      { children: themeScript },
      ...(__VERCEL__ ? [{ src: "/_vercel/insights/script.js", defer: true }] : []),
    ],
  }),
  component: Root,
});

function Root() {
  // 404.html is served at any address, so React can’t take it over. It works as plain HTML.
  const isStatic = useRouterState({ select: ({ location }) => location.pathname === "/404" });
  return (
    // The theme script sets data-theme before React starts.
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
