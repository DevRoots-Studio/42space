import { Link } from "@tanstack/react-router";
import { site } from "../../site.ts";
import { DevRootsMark } from "../devroots.tsx";
import { Logo } from "../logo.tsx";

export function HomeHeader() {
  return (
    <header className="home-header wrap">
      <Link to="/" aria-label="42space home">
        <Logo />
      </Link>
      <nav aria-label="Main">
        <Link to="/docs/$section/$page" params={{ section: "guide", page: "introduction" }}>
          Guide
        </Link>
        <Link to="/docs/$section/$page" params={{ section: "reference", page: "cli" }}>
          Commands
        </Link>
        <a href={site.repo}>GitHub</a>
      </nav>
      <a className="by" href="#devroots">
        by <DevRootsMark /> <b>DevRoots</b>
      </a>
    </header>
  );
}
