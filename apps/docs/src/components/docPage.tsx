import { Link, useRouter } from "@tanstack/react-router";
import { type MouseEvent, useEffect, useState } from "react";
import nav from "virtual:docs/nav";
import type { Doc, Heading } from "../../plugins/docs.ts";
import { site } from "@42space/ui/site.ts";
import { copyText } from "@42space/ui/copyButton.tsx";
import { SiteFooter } from "@42space/ui/siteFooter.tsx";
import { DocsHeader } from "./docsHeader.tsx";
import { DocsNav } from "./docsNav.tsx";

export function DocPage({ doc }: { doc: Doc }) {
  const router = useRouter();
  const index = nav.findIndex(({ path }) => path === doc.path);
  const previous = nav[index - 1];
  const next = nav[index + 1];
  const contents = doc.headings.filter(({ level }) => level <= 3);

  /** The article is compiled HTML, so its links and copy buttons are handled here. */
  const onClick = async (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const copy = target.closest<HTMLButtonElement>("[data-copy]");
    if (copy) {
      const code = copy.parentElement?.querySelector("pre")?.textContent ?? "";
      copy.textContent = (await copyText(code.trimEnd())) ? "Copied" : "Select it";
      setTimeout(() => (copy.textContent = "Copy"), 1600);
      return;
    }
    const link = target.closest("a");
    const href = link?.getAttribute("href");
    if (!href?.startsWith("/") || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    router.history.push(href);
  };

  return (
    <div className="docs">
      <DocsHeader section={doc.path.split("/")[1]} />
      <div className="docs-body">
        <aside className="docs-side">
          <DocsNav />
        </aside>
        <main id="main" tabIndex={-1}>
          <article>
            <h1>{doc.title}</h1>
            <p className="lead">{doc.description}</p>
            {/* biome-ignore lint/security/noDangerouslySetInnerHtml: our own Markdown, compiled at build time */}
            <div className="prose" onClick={onClick} dangerouslySetInnerHTML={{ __html: doc.html }} />
          </article>
          <nav className="pager" aria-label="Previous and next page">
            {previous && (
              <Link to={previous.path} rel="prev">
                <small>Previous</small>
                {previous.title}
              </Link>
            )}
            {next && (
              <Link to={next.path} rel="next">
                <small>Next</small>
                {next.title}
              </Link>
            )}
          </nav>
          <p className="edit">
            <a href={`${site.repo}/edit/main/apps/docs/content${doc.path}.md`}>Edit this page on GitHub</a>
          </p>
        </main>
        {contents.length > 1 && <Contents key={doc.path} headings={contents} />}
      </div>
      <SiteFooter />
    </div>
  );
}

function Contents({ headings }: { headings: Heading[] }) {
  const [current, setCurrent] = useState(headings[0].id);

  useEffect(() => {
    const elements = headings.flatMap(({ id }) => document.getElementById(id) ?? []);
    const update = () => {
      const passed = elements.filter((element) => element.getBoundingClientRect().top < 140);
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
      setCurrent((atEnd ? elements.at(-1) : passed.at(-1))?.id ?? headings[0].id);
    };
    addEventListener("scroll", update, { passive: true });
    return () => removeEventListener("scroll", update);
  }, [headings]);

  return (
    <nav className="contents" aria-label="On this page">
      <p>On this page</p>
      <ul>
        {headings.map(({ id, text, level }) => (
          <li key={id} className={level === 3 ? "sub" : ""}>
            <a href={`#${id}`} aria-current={id === current ? "location" : undefined}>
              {text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
