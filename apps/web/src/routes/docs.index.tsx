import { createFileRoute, Navigate } from "@tanstack/react-router";
import { start } from "../site.ts";

/** The documentation has no front page of its own: /docs opens the first page of the guide. */
export const Route = createFileRoute("/docs/")({
  head: () => ({
    meta: [
      { title: "42space documentation" },
      { name: "robots", content: "noindex" },
      { httpEquiv: "refresh", content: `0; url=${start}` },
    ],
  }),
  component: () => (
    <main id="main" className="not-found">
      <a href={start}>Open the guide</a>
      <Navigate to="/docs/$section/$page" params={{ section: "guide", page: "introduction" }} replace />
    </main>
  ),
});
