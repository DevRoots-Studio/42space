import { docsPage, site } from "./site.ts";
import { Logo } from "./logo.tsx";

export function NotFound() {
  return (
    <main id="main" className="not-found">
      <a href={site.url} aria-label="42space home">
        <Logo />
      </a>
      <h1>Nobody is sitting here.</h1>
      <p>This page doesn’t exist, or it has moved.</p>
      <p className="actions">
        <a href={site.url} className="button primary">
          Go to the home page
        </a>
        <a href={docsPage("guide/introduction")} className="button">
          Open the guide
        </a>
      </p>
    </main>
  );
}
