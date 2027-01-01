import { Document, documentHead } from "@42space/ui/document.tsx";
import { site } from "@42space/ui/site.ts";
import { createRootRoute } from "@tanstack/react-router";
import styles from "../styles/index.css?url";

export const Route = createRootRoute({
  head: () => documentHead({ url: site.url, styles }),
  component: Document,
});
