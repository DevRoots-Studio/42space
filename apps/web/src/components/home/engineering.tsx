import { useState } from "react";
import { site } from "@42space/ui/site.ts";

/** The layers enforced by apps/cli/tests/test_architecture.py, top to bottom. */
const LAYERS = [
  ["cli", "Arguments and output, the only layer that prints"],
  ["maintenance", "Doctor checks, HOME quota, migration"],
  ["discovery", "Scanners and the review inbox"],
  ["engine", "Planning and running a sync"],
  ["integrations", "Git, the shell, VS Code, projects"],
  ["core", "Manifest, lock file, paths, machine state"],
  ["lib", "Atomic files, downloads, archives"],
];
const STEP = 62;
const SIDE = 20;

export function Engineering() {
  const [raised, setRaised] = useState(-1);
  return (
    <section className="engineering slab" aria-labelledby="engineering">
      <div className="wrap">
        <div className="intro">
          <h2 id="engineering">One file. Seven layers. Nothing to install first.</h2>
          <p>
            A locked-down machine is a bad place to debug someone else’s packages, so 42space needs only Python 3.11 and
            its standard library. Inside, each layer may import only from those below it, and a test fails the build when
            one doesn’t.
          </p>
        </div>

        <div className="layers">
          <svg viewBox={`0 0 420 ${STEP * 6 + 190}`} aria-hidden="true">
            {LAYERS.map(([name], index) => ({ name, index }))
              .reverse()
              .map(({ name, index }) => (
                <g key={name} className={raised === index ? "plate raised" : "plate"}>
                  <g transform={`translate(0 ${index * STEP})`}>
                    <path className="left" d={`M10 85v${SIDE}l200 75v-${SIDE}z`} />
                    <path className="right" d={`M410 85v${SIDE}l-200 75v-${SIDE}z`} />
                    <path className="top" d="M210 10 410 85 210 160 10 85z" />
                  </g>
                </g>
              ))}
          </svg>
          <ol aria-label="Layers, from top to bottom">
            {LAYERS.map(([name, text], index) => (
              <li key={name} onPointerEnter={() => setRaised(index)} onPointerLeave={() => setRaised(-1)}>
                <b>{name}</b>
                <span>{text}</span>
              </li>
            ))}
          </ol>
        </div>

        <dl>
          <div>
            <dt>The whole app</dt>
            <dd>116 KB</dd>
          </div>
          <div>
            <dt>Dependencies</dt>
            <dd>None</dd>
          </div>
          <div>
            <dt>Tests on every change</dt>
            <dd>200+</dd>
          </div>
          <div>
            <dt>Python versions tested</dt>
            <dd>3.11–3.14</dd>
          </div>
        </dl>
        <p className="actions">
          <a className="button primary" href={`${site.repo}/tree/main/apps/cli/src/space42`}>
            Read the source
          </a>
          <a className="button" href={`${site.repo}/blob/main/CONTRIBUTING.md`}>
            Contribute
          </a>
        </p>
      </div>
    </section>
  );
}
