import { docsPage, site } from "./site.ts";
import { DevRoots } from "./devroots.tsx";
import { Logo } from "./logo.tsx";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <DevRoots />
      <div className="wrap">
        <div>
          <a href={site.url} aria-label="42space home">
            <Logo />
          </a>
          <p>Open source under the MIT license. Not affiliated with 42 Network.</p>
        </div>
        <nav aria-label="Footer">
          <a href={docsPage("guide/introduction")}>
            Guide
          </a>
          <a href={docsPage("reference/cli")}>
            Commands
          </a>
          <a href={`${site.repo}/blob/main/CHANGELOG.md`}>Changelog</a>
          <a href={`${site.repo}/issues`}>Report a bug</a>
          <a href={site.repo}>GitHub</a>
        </nav>
      </div>
    </footer>
  );
}
