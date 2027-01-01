import { MoonIcon, SunIcon } from "@42space/ui/icons.tsx";

/** Runs before the first paint: a saved choice wins over the system setting. */
export const themeScript = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}`;

function toggle() {
  const root = document.documentElement;
  const current = root.dataset.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const next = current === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  try {
    localStorage.setItem("theme", next);
  } catch {
    // Storage is blocked: the choice lasts until the page is closed.
  }
}

export function ThemeToggle() {
  return (
    <button type="button" className="icon-button theme-toggle" aria-label="Switch between light and dark" onClick={toggle}>
      <span className="when-light">
        <MoonIcon />
      </span>
      <span className="when-dark">
        <SunIcon />
      </span>
    </button>
  );
}
