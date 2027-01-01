import { Document, documentHead } from "@42space/ui/document.tsx";
import { site } from "@42space/ui/site.ts";
import { createRootRoute } from "@tanstack/react-router";
import { themeScript } from "../components/themeToggle.tsx";
import styles from "../styles/index.css?url";

export const Route = createRootRoute({
  head: () => documentHead({ url: site.docs, styles, script: themeScript }),
  component: Document,
});
