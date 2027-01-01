import { Link } from "@tanstack/react-router";
import { type KeyboardEvent, type MouseEvent, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { commandLine, type Outcome, PANELS, Session } from "./session.ts";

const TRY = [
  { label: "Install Ruff", line: "add uv:ruff" },
  { label: "Upgrade Node", line: "upgrade node" },
  { label: "Clear browser caches", line: "clean browsers" },
];

const HELP_KEYS = [
  ["← →  [ ]", "switch panel"],
  ["↑ ↓  j k", "move, or scroll"],
  ["PgUp PgDn", "scroll faster"],
  ["Enter", "run, or act on the selected row"],
  [": or /", "type any command (Esc cancels)"],
  ["r", "run this panel again"],
  ["a x u b", "prefill add, remove, upgrade, rollback"],
  ["s  S", "sync (asks first) / sync --dry-run"],
  ["c", "scan for untracked changes"],
  ["g  G", "gc --dry-run / gc (asks first)"],
  ["C", "clean browsers --dry-run"],
  ["v", "the inbox"],
  ["h", "activity: everything run here, with output"],
  ["d", "doctor"],
  ["?", "this help"],
  ["q", "quit"],
];

const KEYS: Record<string, string> = {
  ArrowUp: "UP",
  ArrowDown: "DOWN",
  ArrowLeft: "LEFT",
  ArrowRight: "RIGHT",
  PageUp: "PGUP",
  PageDown: "PGDN",
  Enter: "ENTER",
  Escape: "ESC",
  Backspace: "BACK",
};
/** How far the scrolling keys move, in lines. */
const SCROLL: Record<string, number> = { UP: -1, k: -1, DOWN: 1, j: 1, PGUP: -10, PGDN: 10 };

/** A command that the output tells you to run: in quotes, in brackets, or at the end after an arrow or a colon. */
const SUGGESTED = /(?<=[`(]|→ |(?<!usage): )(42space [^`()<>[\]]+)(?=[`)]|$)/;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function lineStyle(line: string): string | undefined {
  const text = line.trimStart();
  if (/^(error|✗)/.test(text)) return "error";
  if (/^(!|warning|⚠)/.test(text)) return "warn";
  if (/^(✓|ok)/.test(text)) return "ok";
}

/** One line of output. A command it suggests can be clicked to run it. */
function Line({ text, run }: { text: string; run: (line: string) => void }) {
  const parts = text.split(SUGGESTED);
  const columns = /\S {2,}\S/.test(text) ? "columns" : "";
  return (
    <div className={`line ${columns} ${lineStyle(text) ?? ""}`}>
      {parts.map((part, index) =>
        index % 2 ? (
          <button key={index} type="button" className="quoted" onClick={() => run(part.slice(8))}>
            {part}
          </button>
        ) : (
          part
        ),
      )}
      {text ? null : "\u00a0"}
    </div>
  );
}

function Output({ shown, run }: { shown: Outcome; run: (line: string) => void }) {
  return (
    <>
      <div className="line">
        <span className="head">
          {commandLine(shown.argv)}
          {"   "}exit {shown.code} · {shown.seconds.toFixed(1)}s
        </span>
      </div>
      {(shown.output || "(no output)").split("\n").map((text, index) => (
        <Line key={index} text={text} run={run} />
      ))}
    </>
  );
}

function Rows({ session }: { session: Session }) {
  const { view, cursor, history, machine } = session;
  const rows =
    view === "inbox"
      ? machine.findings.map(({ id, summary, hint }) => ({ label: `${summary}  [${id}]`, sub: `→ ${hint || "npm"}` }))
      : view === "activity"
        ? history.map((entry) => ({
            label: `${entry.code ? "✗" : "✓"} ${entry.at}  ${commandLine(entry.argv)}`,
            sub: `exit ${entry.code} · ${entry.seconds.toFixed(1)}s`,
          }))
        : session.items.map(({ label, sub }) => ({ label, sub }));
  if (!rows.length) {
    return (
      <div className="line muted">
        {view === "inbox"
          ? "nothing to decide. Press c to scan for untracked changes."
          : "nothing here yet: add one with : (for example  : add node@22.11.0)"}
      </div>
    );
  }
  return (
    <ul className={`rows ${view}`}>
      {rows.map(({ label, sub }, index) => (
        <li key={index}>
          <button
            type="button"
            aria-current={index === cursor || undefined}
            onClick={() => session.point(index)}
          >
            <span>{label}</span>
            <span className="sub">{sub}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Item({ session }: { session: Session }) {
  const item = session.items[session.cursor];
  if (!item) return null;
  const last = session.shown;
  return (
    <div className="item">
      <div className="line">
        <span className="head">{item.label}</span>
      </div>
      {item.facts.map((fact) => (
        <div key={fact} className="line">
          {fact}
        </div>
      ))}
      <div className="acts">
        {item.actions.map(({ key, label }) => (
          <button key={key} type="button" onClick={() => session.press(key)}>
            [{key}] {label}
          </button>
        ))}
      </div>
      {last && (
        <div className="line muted">
          last: {commandLine(last.argv)} → exit {last.code}
        </div>
      )}
    </div>
  );
}

function Help() {
  return (
    <>
      <div className="line">The console runs every 42space command in this window and keeps each result.</div>
      <div className="line">{"Type a command after : (or /), for example  : add node@22.11.0"}</div>
      <dl>
        {HELP_KEYS.map(([keys, meaning]) => (
          <div key={keys}>
            <dt>{keys}</dt>
            <dd>{meaning}</dd>
          </div>
        ))}
      </dl>
      <div className="line">
        Inbox: Enter applies the fix, d marks it done by hand, i ignores it forever.
      </div>
      <div className="line">Commands that change this machine ask for y first. Nothing keeps running when you quit.</div>
    </>
  );
}

export function Console() {
  const [session] = useState(() => new Session());
  useSyncExternalStore(session.subscribe, session.getVersion, session.getVersion);
  const screen = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { mode, view, shown, panel, cursor, detail, running, busy, machine } = session;

  // The command line takes the keyboard while it is open, and gives it back to the console.
  const wasTyping = useRef(false);
  useLayoutEffect(() => {
    const typing = mode === "input" && !busy;
    if (typing) {
      input.current?.focus({ preventScroll: true });
      input.current?.setSelectionRange(999, 999);
    } else if (wasTyping.current && document.activeElement === document.body) {
      screen.current?.focus({ preventScroll: true });
    }
    wasTyping.current = typing;
  }, [mode, busy]);

  useLayoutEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [shown, panel, view]);

  // Keep the chosen row and the chosen panel in sight, without moving the page.
  useLayoutEffect(() => {
    for (const box of [body.current, menu.current]) {
      const target = detail && box === body.current ? box?.querySelector(".item") : box?.querySelector("[aria-current]");
      if (!box || !target) continue;
      const outer = box.getBoundingClientRect();
      const inner = target.getBoundingClientRect();
      box.scrollTop += Math.min(0, inner.top - outer.top) || Math.max(0, inner.bottom - outer.bottom);
      box.scrollLeft += Math.min(0, inner.left - outer.left - 24) || Math.max(0, inner.right - outer.right + 24);
    }
  }, [cursor, detail, panel]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.nativeEvent.isComposing) return;
    const typing = event.target === input.current;
    const key = KEYS[event.key] ?? (event.key.length === 1 && event.key !== " " ? event.key : "");
    if (!key || (typing && !["ENTER", "ESC", "UP"].includes(key))) return;
    if (key === "ENTER" && event.target instanceof HTMLButtonElement) return;
    if (key in SCROLL && mode === "browse" && (view === "output" || view === "help") && body.current) {
      const before = body.current.scrollTop;
      body.current.scrollBy(0, SCROLL[key] * 22);
      if (body.current.scrollTop !== before) event.preventDefault();
      return;
    }
    event.preventDefault();
    session.press(key);
  };

  /** After a click with a mouse or a finger, the keys should work too. */
  const takeKeys = (event: MouseEvent) => {
    if (event.detail && session.mode !== "input" && !getSelection()?.toString()) {
      screen.current?.focus({ preventScroll: true });
    }
  };
  const run = (line: string) => session.demonstrate(line, calm());

  return (
    <section className="console slab" aria-labelledby="console">
      <div className="wrap">
        <div className="intro">
          <h2 id="console">Try it before you install it</h2>
          <p>
            This is a working copy of <code>42space tui</code>. Click around, or type any command. It runs on a pretend
            computer, so nothing gets installed on yours.
          </p>
        </div>
        <div className="tries" onClick={takeKeys}>
          {TRY.map(({ label, line }) => (
            <button key={line} type="button" onClick={() => run(line)}>
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              session.restart(machine);
              session.open("Inbox");
            }}
          >
            Decide what to keep
          </button>
          <button type="button" className="seat" onClick={() => session.move()}>
            {machine.host === "c2r4s5" ? "Move to another computer" : "Go back to the first computer"}
          </button>
        </div>
        <div
          ref={screen}
          className="tui"
          tabIndex={0}
          role="group"
          aria-label="42space console, a copy you can use"
          data-mode={running ? mode : "closed"}
          onKeyDown={onKeyDown}
          onClick={takeKeys}
        >
          {running ? (
            <>
              <div className="bar">
                <span>42space · {session.title}</span>
                <span>{machine.host}</span>
              </div>
              <nav ref={menu} className="panels" aria-label="Console panels">
                <span className="legend">panels</span>
                {PANELS.map(({ title }, index) => (
                  <button
                    key={title}
                    type="button"
                    aria-current={index === panel || undefined}
                    onClick={() => session.select(index)}
                  >
                    {title}
                    {title === "Inbox" && ` ${machine.findings.length}`}
                  </button>
                ))}
              </nav>
              <div className="output">
                <span className="legend">{session.title.toLowerCase()}</span>
                <div ref={body} className="body" aria-busy={busy}>
                  {view === "output" && shown && <Output shown={shown} run={run} />}
                  {view === "help" && <Help />}
                  {view !== "output" && view !== "help" && <Rows session={session} />}
                  {view === "items" && detail && <Item session={session} />}
                </div>
              </div>
              <div className="status">
                <span className="legend">status</span>
                {mode === "input" ? (
                  <label>
                    <span>42space&nbsp;</span>
                    <input
                      ref={input}
                      aria-label="42space command"
                      value={session.buffer}
                      readOnly={busy}
                      onChange={(event) => session.setBuffer(event.target.value)}
                      autoCapitalize="none"
                      autoComplete="off"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="go"
                    />
                  </label>
                ) : (
                  <p role="status" className={mode === "confirm" ? "warn" : session.level}>
                    {session.message || (
                      <button type="button" className="hint" onClick={() => session.press(":")}>
                        Click here or press : to type a command
                      </button>
                    )}
                  </p>
                )}
              </div>
              <div className="keys">
                {session.keys.map(({ key, label, ...rest }) => (
                  <button key={key} type="button" onClick={() => session.press(key)}>
                    <kbd>{"shown" in rest && rest.shown ? rest.shown : key}</kbd> {label}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="closed">
              <p>student@{machine.host} ~ $</p>
              <button type="button" onClick={() => session.restart(machine)}>
                42space tui
              </button>
              <p className="muted">You quit the console. Click the command, or press Enter, to open it again.</p>
            </div>
          )}
        </div>
        <p className="caption">
          It answers the way the real tool does. The student, the computers and the versions are examples, and installs
          are sped up.{" "}
          <Link to="/docs/$section/$page" params={{ section: "guide", page: "console" }}>
            Read the console guide
          </Link>{" "}
          or{" "}
          <button type="button" onClick={() => session.restart()}>
            start over
          </button>
          .
        </p>
      </div>
    </section>
  );
}
