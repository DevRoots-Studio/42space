import { Link } from "@tanstack/react-router";
import { site } from "../site.ts";
import { DevRoots } from "./devroots.tsx";
import { Logo } from "./logo.tsx";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <DevRoots />
      <div className="wrap">
        <div>
          <Link to="/" aria-label="42space home">
            <Logo />
          </Link>
          <p>Open source under the MIT license. Not affiliated with 42 Network.</p>
        </div>
        <nav aria-label="Footer">
          <Link to="/docs/$section/$page" params={{ section: "guide", page: "introduction" }}>
            Guide
          </Link>
          <Link to="/docs/$section/$page" params={{ section: "reference", page: "cli" }}>
            Commands
          </Link>
          <a href={`${site.repo}/blob/main/CHANGELOG.md`}>Changelog</a>
          <a href={`${site.repo}/issues`}>Report a bug</a>
          <a href={site.repo}>GitHub</a>
        </nav>
      </div>
    </footer>
  );
}
