import { useRouter } from "@tanstack/react-router";
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import type { SearchEntry } from "../../plugins/docs.ts";
import { SearchIcon } from "@42space/ui/icons.tsx";

const LIMIT = 8;

/** Every word must appear. Titles count most, then headings, then the text below them. */
function find(entries: SearchEntry[], query: string): SearchEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return entries
    .map((entry) => {
      const page = entry.page.toLowerCase();
      const heading = entry.heading.toLowerCase();
      const text = entry.text.toLowerCase();
      let score = 0;
      for (const word of words) {
        const points =
          (heading.includes(word) ? 6 : 0) +
          (heading.startsWith(word) ? 4 : 0) +
          (page.includes(word) ? (entry.heading ? 2 : 8) : 0) +
          (text.includes(word) ? 1 : 0);
        if (!points) return { entry, score: 0 };
        score += points;
      }
      return { entry, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, LIMIT)
    .map(({ entry }) => entry);
}

/** The part of the text around the first word that matched. */
function excerpt(text: string, query: string): string {
  const word = query.toLowerCase().split(/\s+/).find((part) => part && text.toLowerCase().includes(part));
  const at = word ? text.toLowerCase().indexOf(word) : 0;
  const from = at > 50 ? text.indexOf(" ", at - 40) + 1 : 0;
  return `${from ? "…" : ""}${text.slice(from, from + 130)}${text.length > from + 130 ? "…" : ""}`;
}

export function Search() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [entries, setEntries] = useState<SearchEntry[]>();
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const results = useMemo(() => find(entries ?? [], query), [entries, query]);

  const open = () => {
    dialog.current?.showModal();
    setFailed(false);
    import("virtual:docs/search").then(
      (module) => setEntries(module.default),
      () => setFailed(true),
    );
  };

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      const typing = (event.target as HTMLElement).closest?.("input, textarea, [contenteditable]");
      const shortcut = (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing);
      if (!shortcut || dialog.current?.open) return;
      event.preventDefault();
      open();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const go = (entry: SearchEntry) => {
    dialog.current?.close();
    setQuery("");
    router.history.push(entry.hash ? `${entry.path}#${entry.hash}` : entry.path);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length) setActive((active + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
    } else if (event.key === "Enter" && results[active]) {
      event.preventDefault();
      go(results[active]);
    }
  };

  return (
    <>
      <button type="button" className="search-button" onClick={open}>
        <SearchIcon />
        <span>Search the docs</span>
        <kbd>/</kbd>
      </button>
      <dialog
        ref={dialog}
        className="search"
        aria-label="Search the docs"
        onClick={(event) => event.target === dialog.current && dialog.current.close()}
      >
        <div>
          <label>
            <SearchIcon />
            <input
              type="search"
              name="q"
              autoComplete="off"
              spellCheck={false}
              placeholder="Try “rollback” or “.env”"
              aria-label="Search the docs"
              role="combobox"
              aria-expanded={results.length > 0}
              aria-controls="search-results"
              aria-activedescendant={results[active] ? `result-${active}` : undefined}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
            />
          </label>
          <ul id="search-results" role="listbox" aria-label="Results">
            {results.map((entry, index) => (
              // The keyboard moves through results from the input.
              <li
                key={`${entry.path}#${entry.hash}`}
                id={`result-${index}`}
                role="option"
                aria-selected={index === active}
                onPointerMove={() => setActive(index)}
                onClick={() => go(entry)}
              >
                <strong>{entry.heading || entry.page}</strong>
                {entry.heading && <small>{entry.page}</small>}
                <span>{excerpt(entry.text, query)}</span>
              </li>
            ))}
          </ul>
          <p role="status">
            {failed
              ? "Search couldn’t load. Check your connection, then close and open it again."
              : query.trim() && entries && !results.length
                ? `Nothing matches “${query.trim()}”. Try a command name, such as sync.`
                : ""}
          </p>
        </div>
      </dialog>
    </>
  );
}
