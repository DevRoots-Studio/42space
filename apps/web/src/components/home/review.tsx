import { useState } from "react";

const CHOICES = [
  { key: "a", label: "Accept", result: "It is in your setup now. Every machine you use will install it." },
  { key: "i", label: "Ignore", result: "It stays on this machine only, and you won’t be asked again." },
  { key: "s", label: "Skip", result: "Nothing changes. The next review shows it again." },
];

export function Review() {
  const [choice, setChoice] = useState<string>();
  const chosen = CHOICES.find(({ key }) => key === choice);
  return (
    <section className="review slab" aria-labelledby="review">
      <div className="wrap">
        <div>
          <h2 id="review">You installed prettier by hand. Keep it?</h2>
          <p>
            A background scan finds global packages, unpacked tools, new projects and PATH lines. Nothing joins your
            setup until you say so in <code>42space review</code>.
          </p>
        </div>
        <div className="answer">
          <div className="choices">
            {CHOICES.map(({ key, label }) => (
              <button key={key} type="button" aria-pressed={choice === key} onClick={() => setChoice(key)}>
                {label} <kbd>{key}</kbd>
              </button>
            ))}
          </div>
          <div className="file">
            <p>npm-globals.toml</p>
            <pre tabIndex={0}>
              {'name = "npm-globals"\npackages = ['}
              {choice === "a" && <ins>"prettier", </ins>}
              {'"typescript"]'}
            </pre>
            <p aria-live="polite">{chosen?.result ?? "Waiting for your answer."}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
