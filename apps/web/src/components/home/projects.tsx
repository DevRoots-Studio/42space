import { docsPage } from "@42space/ui/site.ts";

export function Projects() {
  return (
    <section className="projects slab" aria-labelledby="projects">
      <div className="wrap">
        <h2 id="projects">Your projects come back with their .env</h2>
        <div>
          <p>
            A project in <code>/goinfre</code> is gone when you change machines. 42space remembers its remote, clones it
            again, and links back the files git ignores.
          </p>
          <p>
            Secrets never enter a repository. If two machines hold different copies, the newer one is kept and the other
            is saved beside it.
          </p>
          <p>
            <a href={docsPage("guide/repos")}>
              How projects and secrets work
            </a>
          </p>
        </div>
        <pre tabIndex={0}>
          <b>$ 42space add repo:/goinfre/$USER/myproject</b>
          {"\n"}syncing repo myproject: git@github.com:you/myproject.git{"\n"}
          {"  "}secret files: <mark>.env</mark>
          {"\n"}
          {"  "}kept in ~/.local/state/42space/secrets/myproject{"\n"}
          {"  "}(HOME, mode 600), never in git; linked into the repo{"\n"}
          {"  "}
          <i>✓</i> repos{"            "}installed{"\n\n"}
          <b>$ ls -l myproject/.env</b>
          {"\n"}.env <mark>→ ~/.local/state/42space/secrets/myproject/.env</mark>
        </pre>
      </div>
    </section>
  );
}
