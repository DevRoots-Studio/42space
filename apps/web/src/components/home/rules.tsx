const RULES = [
  ["It never asks for root", "Everything installs as your user. A script that calls sudo is refused."],
  ["It installs exact versions", "Downloads are checked against a sha256, and packages are locked to one version."],
  ["A failed upgrade changes nothing", "New versions are staged and verified first. Until then the old one stays on your PATH."],
  ["Going back is one command", "42space rollback returns a tool to its previous version."],
  ["Your shell starts as fast as before", "Startup reads two files and sources one. No Python, no network."],
  ["You can remove it cleanly", "One marked block in your shell config, and one command to take it out."],
];

export function Rules() {
  return (
    <section className="rules slab" aria-labelledby="rules">
      <div className="wrap">
        <h2 id="rules">Safe on a machine you don’t own</h2>
        <dl>
          {RULES.map(([rule, text]) => (
            <div key={rule}>
              <dt>{rule}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
