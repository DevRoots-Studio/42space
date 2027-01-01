import { Link } from "@tanstack/react-router";
import { docsPage, site } from "@42space/ui/site.ts";
import { DevRootsMark } from "@42space/ui/devroots.tsx";
import { Logo } from "@42space/ui/logo.tsx";

export function HomeHeader() {
  return (
    <header className="home-header wrap">
      <Link to="/" aria-label="42space home">
        <Logo />
      </Link>
      <nav aria-label="Main">
        <a href={docsPage("guide/introduction")}>
          Guide
        </a>
        <a href={docsPage("reference/cli")}>
          Commands
        </a>
        <a href={site.repo}>GitHub</a>
      </nav>
      <a className="by" href="#devroots">
        by <DevRootsMark /> <b>DevRoots</b>
      </a>
    </header>
  );
}
