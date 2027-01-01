import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { CopyButton } from "../copyButton.tsx";
import type { Block } from "./scene/parts.ts";
import type { Pile } from "./scene/pile.ts";

type Choice = { about: string; target: string; file: string; block: Block };

/** What `42space add` accepts, one of each kind, and the file it writes. */
const CHOICES: Choice[] = [
  {
    about: "Node.js, npm and npx",
    target: "node@22.11.0",
    file: "node.toml",
    block: { label: "node", color: "#ff7417", width: 1.66, height: 0.74, turn: 0.05, shift: 0 },
  },
  {
    about: "The Go toolchain",
    target: "go@1.24.0",
    file: "go.toml",
    block: { label: "go", color: "#ffffff", width: 1.1, height: 0.62, turn: -0.12, shift: 0.08 },
  },
  {
    about: "Neovim",
    target: "nvim@0.11.5",
    file: "nvim.toml",
    block: { label: "nvim", color: "#2336ef", width: 1.36, height: 0.58, turn: 0.1, shift: -0.06 },
  },
  {
    about: "Python 3.12, beside any other version",
    target: "python@3.12",
    file: "python.toml",
    block: { label: "python", color: "#ffc62e", width: 1.54, height: 0.68, turn: -0.07, shift: 0.05 },
  },
  {
    about: "Any global npm package",
    target: "npm:typescript",
    file: "npm-globals.toml",
    block: { label: "typescript", color: "#ffffff", width: 1.74, height: 0.52, turn: 0.06, shift: -0.03 },
  },
  {
    about: "Any Python command-line tool",
    target: "uv:ruff",
    file: "uv-tools.toml",
    block: { label: "ruff", color: "#ff7417", width: 1.16, height: 0.54, turn: -0.14, shift: 0.07 },
  },
  {
    about: "Extensions, pre-releases and profiles",
    target: "vscode:ms-python.python",
    file: "vscode-extensions.toml",
    block: { label: "VS Code", color: "#2336ef", width: 1.62, height: 0.76, turn: 0.08, shift: 0 },
  },
  {
    about: "A Git project and its .env",
    target: "repo:/goinfre/$USER/myproject",
    file: "repos.toml",
    block: { label: "myproject", color: "#ffc62e", width: 1.56, height: 0.56, turn: -0.09, shift: -0.05 },
  },
];

/** The pile in 3D. It starts loading shortly before it comes into view. */
function PileView({ blocks }: { blocks: Block[] }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pile = useRef<Pile>(undefined);
  const wanted = useRef(blocks);
  const [flat, setFlat] = useState(false);

  useEffect(() => {
    wanted.current = blocks;
    pile.current?.show(blocks);
  }, [blocks]);

  useEffect(() => {
    const frame = box.current;
    if (!frame) return;
    let gone = false;
    let started = false;

    const open = async () => {
      const [{ Pile }] = await Promise.all([
        import("./scene/pile.ts"),
        document.fonts.load('40px "Special Gothic Expanded One"'),
      ]);
      if (gone || !canvas.current) return;
      pile.current = new Pile(canvas.current, matchMedia("(prefers-reduced-motion: reduce)").matches);
      pile.current.show(wanted.current);
      sizes.observe(frame);
    };
    const sizes = new ResizeObserver(() => pile.current?.resize(frame.clientWidth, frame.clientHeight));
    const views = new IntersectionObserver(
      ([entry]) => {
        pile.current?.setVisible(entry.isIntersecting);
        if (!entry.isIntersecting || started) return;
        started = true;
        // Without WebGL the names are shown as a plain stack.
        open().catch(() => setFlat(true));
      },
      { rootMargin: "300px" },
    );
    views.observe(frame);
    return () => {
      gone = true;
      views.disconnect();
      sizes.disconnect();
      pile.current?.dispose();
      pile.current = undefined;
    };
  }, []);

  return (
    <div
      className="pile"
      ref={box}
      aria-hidden="true"
      onPointerMove={({ nativeEvent: event, currentTarget: { clientWidth, clientHeight } }) =>
        event.pointerType === "mouse" &&
        pile.current?.point((event.offsetX / clientWidth) * 2 - 1, (event.offsetY / clientHeight) * 2 - 1)
      }
    >
      {flat ? blocks.map(({ label }) => <span key={label}>{label}</span>) : <canvas ref={canvas} />}
    </div>
  );
}

export function Builder() {
  const [picked, setPicked] = useState(["node", "python", "VS Code"]);
  const chosen = picked.flatMap((name) => CHOICES.find(({ block }) => block.label === name) ?? []);
  const blocks = useMemo(() => picked.flatMap((name) => CHOICES.find(({ block }) => block.label === name)?.block ?? []), [picked]);
  const commands = chosen.map(({ target }) => `42space add ${target}`);

  const toggle = (name: string) =>
    setPicked((names) => (names.includes(name) ? names.filter((other) => other !== name) : [...names, name]));

  return (
    <section className="builder slab" aria-labelledby="builder">
      <div className="wrap">
        <div className="intro">
          <h2 id="builder">Pile up what you need</h2>
          <p>
            Each <code>add</code> installs a tool here and writes it down for every other machine. Anything else you can
            download works too, and the unusual cases can be a{" "}
            <Link to="/docs/$section/$page" params={{ section: "guide", page: "script-recipes" }}>
              script you approve
            </Link>
            .
          </p>
        </div>

        <fieldset className="shelf">
          <legend>Pick your tools</legend>
          {CHOICES.map(({ about, block: { label: name } }) => (
            <label key={name}>
              <input type="checkbox" checked={picked.includes(name)} onChange={() => toggle(name)} />
              <span>
                <b>{name}</b> {about}
              </span>
            </label>
          ))}
        </fieldset>

        <PileView blocks={blocks} />

        <div className="script">
          <div className="script-head">
            <p>Type this once</p>
            {commands.length > 0 && <CopyButton text={commands.join("\n")} label="Copy these commands" />}
          </div>
          <pre tabIndex={0}>
            {commands.length ? commands.join("\n") : "Pick a tool and its command appears here."}
          </pre>
          <p aria-live="polite">
            {chosen.length
              ? `Kept in HOME: ${chosen.map(({ file }) => file).join(", ")}`
              : "Nothing to carry yet."}
          </p>
        </div>
      </div>
    </section>
  );
}
