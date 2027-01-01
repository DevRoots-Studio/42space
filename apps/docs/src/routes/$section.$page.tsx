import { createFileRoute, notFound } from "@tanstack/react-router";
import type { Doc } from "../../plugins/docs.ts";
import { DocPage } from "../components/docPage.tsx";
import { pageHead } from "@42space/ui/head.ts";
import { site } from "@42space/ui/site.ts";

const pages = import.meta.glob<Doc>("../../content/*/*.md", { import: "default" });

export const Route = createFileRoute("/$section/$page")({
  loader: async ({ params: { section, page } }) => {
    const load = pages[`../../content/${section}/${page}.md`];
    if (!load) throw notFound();
    return load();
  },
  // A page never changes after the site is built.
  staleTime: Number.POSITIVE_INFINITY,
  head: ({ loaderData }) =>
    loaderData
      ? pageHead({ ...loaderData, title: `${loaderData.title} | 42space docs`, url: site.docs + loaderData.path })
      : { meta: [{ title: "Page not found | 42space" }] },
  component: Page,
});

function Page() {
  return <DocPage doc={Route.useLoaderData()} />;
}
