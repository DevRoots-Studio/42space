import { site } from "./site.ts";

/** The tags that differ per page. */
export function pageHead({ title, description, path }: { title: string; description: string; path: string }) {
  const url = `${site.url}${path}`;
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: url },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}
