import { Link } from "@tanstack/react-router";
import nav from "virtual:docs/nav";

const SECTIONS = [
  ["guide", "Guide"],
  ["reference", "Reference"],
];

export function DocsNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="docs-nav" aria-label="Documentation">
      {SECTIONS.map(([section, label]) => (
        <div key={section}>
          <p>{label}</p>
          <ul>
            {nav
              .filter((item) => item.section === section)
              .map(({ path, title }) => (
                <li key={path}>
                  <Link to={path} activeOptions={{ exact: true, includeHash: false }} onClick={onNavigate}>
                    {title}
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
