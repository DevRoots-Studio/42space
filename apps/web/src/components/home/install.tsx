import { Fragment } from "react";
import { docsPage, site } from "@42space/ui/site.ts";
import { CopyButton } from "@42space/ui/copyButton.tsx";

/** Where a long address may break on a narrow screen. */
const HOST = "https://github.com/";

const STEPS = [
  [`git clone ${site.repo} ~/42space`, "Get the source"],
  ["~/42space/install.sh", "Build the app. Your shell files are not touched"],
  ["~/.local/bin/42space migrate", "See a diff, then add one block to .zshrc and .bashrc"],
  ["42space add node@22.11.0", "In a new terminal, add your first tool"],
];

export function Install() {
  return (
    <section className="install slab" id="install" aria-labelledby="install-title">
      <div className="wrap">
        <div className="intro">
          <h2 id="install-title">Set it up once</h2>
          <p>
            You need Linux, git and Python 3.11 or newer. Then log in on another machine and open a terminal. The{" "}
            <a href={docsPage("guide/quick-start")}>
              quick start
            </a>{" "}
            covers the rest.
          </p>
        </div>
        <ol>
          {STEPS.map(([command, text]) => (
            <li key={command}>
              <p>{text}</p>
              <div className="command">
                <code>
                  {command.split(HOST).map((part, index) => (
                    <Fragment key={part}>
                      {index > 0 && (
                        <>
                          {HOST}
                          <wbr />
                        </>
                      )}
                      {part}
                    </Fragment>
                  ))}
                </code>
                <CopyButton text={command} label={`Copy: ${command}`} />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
