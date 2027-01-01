import { Link } from "@tanstack/react-router";
import { useRef } from "react";
import { site } from "@42space/ui/site.ts";
import { CloseIcon, MenuIcon } from "@42space/ui/icons.tsx";
import { Logo } from "@42space/ui/logo.tsx";
import { ThemeToggle } from "./themeToggle.tsx";
import { DocsNav } from "./docsNav.tsx";
import { Search } from "./search.tsx";

export function DocsHeader({ section }: { section: string }) {
  const menu = useRef<HTMLDialogElement>(null);
  return (
    <header className="docs-header">
      <button
        type="button"
        className="icon-button menu-button"
        aria-label="Open the menu"
        onClick={() => menu.current?.showModal()}
      >
        <MenuIcon />
      </button>
      <a href={site.url} aria-label="42space home">
        <Logo />
      </a>
      <nav aria-label="Main">
        <Link
          to="/$section/$page"
          params={{ section: "guide", page: "introduction" }}
          aria-current={section === "guide" ? "true" : undefined}
        >
          Guide
        </Link>
        <Link
          to="/$section/$page"
          params={{ section: "reference", page: "cli" }}
          aria-current={section === "reference" ? "true" : undefined}
        >
          Reference
        </Link>
      </nav>
      <Search />
      <a className="repo" href={site.repo}>
        GitHub
      </a>
      <ThemeToggle />

      <dialog
        ref={menu}
        className="menu"
        aria-label="Menu"
        onClick={(event) => event.target === menu.current && menu.current.close()}
      >
        <div>
          <button
            type="button"
            className="icon-button"
            aria-label="Close the menu"
            onClick={() => menu.current?.close()}
          >
            <CloseIcon />
          </button>
          <DocsNav onNavigate={() => menu.current?.close()} />
          <a href={site.repo}>GitHub</a>
        </div>
      </dialog>
    </header>
  );
}
