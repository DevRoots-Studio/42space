import { createFileRoute, notFound } from "@tanstack/react-router";
import type { Doc } from "../../plugins/docs.ts";
import { DocPage } from "../components/docs/docPage.tsx";
import { pageHead } from "../head.ts";

const pages = import.meta.glob<Doc>("../../content/docs/*/*.md", { import: "default" });

export const Route = createFileRoute("/docs/$section/$page")({
  loader: async ({ params: { section, page } }) => {
    const load = pages[`../../content/docs/${section}/${page}.md`];
    if (!load) throw notFound();
    return load();
  },
  // A page never changes after the site is built.
  staleTime: Number.POSITIVE_INFINITY,
  head: ({ loaderData }) =>
    loaderData
      ? pageHead({ ...loaderData, title: `${loaderData.title} | 42space docs` })
      : { meta: [{ title: "Page not found | 42space" }] },
  component: Page,
});

function Page() {
  return <DocPage doc={Route.useLoaderData()} />;
}
