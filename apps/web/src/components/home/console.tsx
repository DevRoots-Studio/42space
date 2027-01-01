import { Link } from "@tanstack/react-router";
import { useState } from "react";
import screens from "../../data/console.json";

type Name = keyof typeof screens;

const VIEWS: { name: Name; label: string; text: string }[] = [
  { name: "overview", label: "Overview", text: "What is installed on this machine and when it last synced." },
  { name: "inbox", label: "Inbox", text: "What you installed by hand, waiting for a decision." },
  { name: "tools", label: "Tools", text: "Open a tool to upgrade it, roll it back or stop managing it." },
];

/** The characters that draw a frame, and the class that draws the same piece in CSS. */
const FRAME: Record<string, string> = { "─": "h", "│": "v", "┌": "tl", "┐": "tr", "└": "bl", "┘": "br" };

function Run({ text, kind }: { text: string; kind: string }) {
  if (kind !== "border" && kind !== "focus") {
    return (
      <span className={kind || undefined}>
        {text.startsWith("▸") ? <span className="cell">▸</span> : null}
        {text.replace("▸", "")}
      </span>
    );
  }
  return (text.match(/─+|./g) ?? []).map((piece, index) => (
    <span key={index} className={`frame ${kind} ${FRAME[piece[0]]}`} style={{ width: `${piece.length}ch` }}>
      {piece}
    </span>
  ));
}

export function Console() {
  const [name, setName] = useState<Name>("overview");
  const view = VIEWS.find((entry) => entry.name === name) ?? VIEWS[0];
  return (
    <section className="console slab" aria-labelledby="console">
      <div className="wrap">
        <div className="intro">
          <h2 id="console">Every command in one window</h2>
          <p>
            <code>42space tui</code> runs the same commands and keeps their output. Anything that changes the machine
            asks first.{" "}
            <Link to="/docs/$section/$page" params={{ section: "guide", page: "console" }}>
              See all the keys
            </Link>
          </p>
        </div>
        <fieldset className="views">
          <legend className="visually-hidden">Console panel</legend>
          {VIEWS.map((entry) => (
            <label key={entry.name}>
              <input type="radio" name="view" checked={entry.name === name} onChange={() => setName(entry.name)} />
              <span>{entry.label}</span>
            </label>
          ))}
        </fieldset>
        <figure>
          <div className="tui" tabIndex={0} role="region" aria-label={`Console, ${view.label} panel`}>
            <pre>
              {screens[name].map((row, index) => (
                <span key={index} className="tui-row">
                  {row.map(([text, kind], run) => (
                    <Run key={run} text={text} kind={kind} />
                  ))}
                  {"\n"}
                </span>
              ))}
            </pre>
          </div>
          <figcaption aria-live="polite">{view.text} Captured from a test machine; the names are examples.</figcaption>
        </figure>
      </div>
    </section>
  );
}
