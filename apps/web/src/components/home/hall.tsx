import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { HomeHeader } from "./homeHeader.tsx";
import type { Hall as HallScene } from "./scene/hall.ts";

/** The opening and the story after it share one 3D hall, which stays in place while the text scrolls. */
export function Hall() {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const story = useRef<HTMLDivElement>(null);
  const scene = useRef<HallScene>(undefined);
  const [seat, setSeat] = useState("");
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<"loading" | "on" | "off">("loading");

  useEffect(() => {
    let stop = () => {};
    let gone = false;

    async function open() {
      if (!stage.current || !canvas.current || !story.current) return;
      const [{ Hall: HallScene }] = await Promise.all([
        import("./scene/hall.ts"),
        // The names on the blocks are drawn once, so their font has to be there first.
        document.fonts.load('40px "Special Gothic Expanded One"'),
      ]);
      if (gone) return;
      const box = stage.current;
      const hall = new HallScene(
        canvas.current,
        {
          onMove: ({ name }) => {
            setSeat(name);
            setReady(false);
          },
          onReady: () => setReady(true),
          onPlace: (x, y) => {
            if (!tag.current) return;
            const left = Math.min(x, box.clientWidth - tag.current.offsetWidth - 12);
            tag.current.style.transform = `translate(${left.toFixed(1)}px, ${y.toFixed(1)}px)`;
          },
        },
        matchMedia("(prefers-reduced-motion: reduce)").matches,
      );
      scene.current = hall;

      const parts = [...story.current.children] as HTMLElement[];
      const onScroll = () => {
        const middle = scrollY + innerHeight / 2;
        const centres = parts.map((part) => part.offsetTop + part.offsetHeight / 2);
        const next = centres.findIndex((centre) => centre > middle);
        if (next === 0) hall.setPart(0);
        else if (next < 0) hall.setPart(parts.length - 1);
        else hall.setPart(next - 1 + (middle - centres[next - 1]) / (centres[next] - centres[next - 1]));
      };
      const sizes = new ResizeObserver(() => {
        hall.resize(box.clientWidth, box.clientHeight);
        onScroll();
      });
      const views = new IntersectionObserver(([entry]) => hall.setVisible(entry.isIntersecting));
      sizes.observe(box);
      views.observe(box);
      addEventListener("scroll", onScroll, { passive: true });
      setState("on");
      stop = () => {
        sizes.disconnect();
        views.disconnect();
        removeEventListener("scroll", onScroll);
        hall.dispose();
        scene.current = undefined;
      };
    }

    // Without WebGL the page shows a picture of the hall instead.
    open().catch(() => setState("off"));
    return () => {
      gone = true;
      stop();
    };
  }, []);

  return (
    <div className="hall" data-state={state}>
      <div className="stage" ref={stage}>
        {state === "off" && <img src="/hall.webp" alt="" />}
        <canvas
          ref={canvas}
          aria-hidden="true"
          onPointerMove={({ nativeEvent: event }) =>
            event.pointerType === "mouse" && scene.current?.point(event.offsetX, event.offsetY)
          }
          onClick={({ nativeEvent }) => scene.current?.choose(nativeEvent.offsetX, nativeEvent.offsetY)}
        />
        <div className="seat-tag" ref={tag} hidden={state !== "on"}>
          <p role="status">
            <b>{seat}</b> {ready ? "Your setup is ready" : "Setting up"}
          </p>
        </div>
      </div>

      <div className="story" ref={story}>
        <section className="opening" aria-labelledby="title">
          <HomeHeader />
          <div className="wrap">
            <h1 id="title">Your setup, at every seat</h1>
            <p>
              Log in to any machine at 42 and your tools, editor, projects and secret files are already there. Even the
              ones your quota has no room for.
            </p>
            <p className="actions">
              <a className="button primary" href="#install">
                Install 42space
              </a>
              <Link className="button" to="/docs/$section/$page" params={{ section: "guide", page: "introduction" }}>
                Read the guide
              </Link>
            </p>
            <button type="button" className="move" hidden={state !== "on"} onClick={() => scene.current?.moveAnywhere()}>
              Change seats
            </button>
          </div>
        </section>

        <section aria-labelledby="small">
          <div className="wrap">
            <h2 id="small">Carry the list, not the tools</h2>
            <p>
              Your 42 HOME follows you to every machine, but it holds about 4&nbsp;GB. The big disk, <code>/goinfre</code>,
              stays behind when you leave. So 42space keeps a short list in the first and installs the tools in the second.
            </p>
            <dl>
              <div>
                <dt>in HOME</dt>
                <dd>2.3 KB</dd>
              </div>
              <div>
                <dt>in goinfre</dt>
                <dd>282 MB</dd>
              </div>
            </dl>
            <p className="note">Measured with Node, TypeScript, jq and one small project.</p>
          </div>
        </section>

        <section aria-labelledby="move">
          <div className="wrap">
            <h2 id="move">Sit somewhere else and keep working</h2>
            <p>
              Your first terminal on a new machine opens as fast as ever. Behind it, 42space reads the list and puts
              everything back. That same setup took 13.2 seconds.
            </p>
            <p className="notice">42space: environment ready (4 tools, 13.2s). Open a new shell to load it.</p>
          </div>
        </section>

        <section aria-labelledby="everywhere">
          <div className="wrap">
            <h2 id="everywhere">One setup fills the whole hall</h2>
            <p>
              Add a tool at one seat and it is installed at the next one you take. Machines you have used before are
              ready the moment you sit down.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
