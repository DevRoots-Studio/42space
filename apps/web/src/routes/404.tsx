import { createFileRoute } from "@tanstack/react-router";
import { NotFound } from "../components/notFound.tsx";

/** Written to 404.html, which static hosts serve for addresses that don't exist. */
export const Route = createFileRoute("/404")({
  head: () => ({ meta: [{ title: "Page not found | 42space" }, { name: "robots", content: "noindex" }] }),
  component: NotFound,
});
