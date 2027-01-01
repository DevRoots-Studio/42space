import { Link } from "@tanstack/react-router";
import { Logo } from "./logo.tsx";

export function NotFound() {
  return (
    <main id="main" className="not-found">
      <Link to="/" aria-label="42space home">
        <Logo />
      </Link>
      <h1>Nobody is sitting here.</h1>
      <p>This page doesn’t exist, or it has moved.</p>
      <p className="actions">
        <Link to="/" className="button primary">
          Go to the home page
        </Link>
        <Link to="/docs/$section/$page" params={{ section: "guide", page: "introduction" }} className="button">
          Open the guide
        </Link>
      </p>
    </main>
  );
}
