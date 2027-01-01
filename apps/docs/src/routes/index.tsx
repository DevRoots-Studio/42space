import { createFileRoute, Navigate } from "@tanstack/react-router";

/** The documentation has no front page of its own: it opens the first page of the guide. */
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "42space documentation" },
      { name: "robots", content: "noindex" },
      { httpEquiv: "refresh", content: "0; url=/guide/introduction" },
    ],
  }),
  component: () => (
    <main id="main" className="not-found">
      <a href="/guide/introduction">Open the guide</a>
      <Navigate to="/$section/$page" params={{ section: "guide", page: "introduction" }} replace />
    </main>
  ),
});
