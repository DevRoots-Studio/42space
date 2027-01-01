import { useEffect, useId, useRef, useState } from "react";
import { devroots } from "../site.ts";

const HEXAGON =
  "M87.88,25Q100,18 112.12,25L158.89,52Q171.01,59 171.01,73L171.01,127Q171.01,141 158.89,148L112.12,175Q100,182 87.88,175L41.11,148Q28.99,141 28.99,127L28.99,73Q28.99,59 41.11,52Z";

/** The DevRoots hexagon in one colour, for small sizes. */
export function DevRootsMark() {
  const id = useId();
  return (
    <svg className="devroots-mark" viewBox="26 16 148 168" aria-hidden="true">
      <mask id={id}>
        <path d="M0 0h200v200H0z" fill="#fff" />
        <path d="M100 50V192M100 84 62 106V186M100 84l38 22v80" fill="none" stroke="#000" strokeWidth="13" />
      </mask>
      <path fill="currentColor" d={HEXAGON} mask={`url(#${id})`} />
    </svg>
  );
}

/** The same hexagon at full size. Its roots grow when it comes into view. */
function GrowingMark() {
  const id = useId();
  const mark = useRef<SVGSVGElement>(null);
  const [grown, setGrown] = useState(false);

  useEffect(() => {
    if (!mark.current) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setGrown(true), { threshold: 0.4 });
    observer.observe(mark.current);
    return () => observer.disconnect();
  }, []);

  return (
    <svg ref={mark} className={grown ? "devroots-hex grown" : "devroots-hex"} viewBox="26 16 148 168" aria-hidden="true">
      <defs>
        <clipPath id={`${id}-shape`}>
          <path d={HEXAGON} />
        </clipPath>
        <mask id={`${id}-roots`}>
          <path d="M0 0h200v200H0z" fill="#fff" />
          <g fill="none" stroke="#000" strokeWidth="13">
            <path pathLength="1" d="M100 50V192" />
            <path pathLength="1" d="M100 84 62 106V186" />
            <path pathLength="1" d="M100 84l38 22v80" />
          </g>
        </mask>
      </defs>
      <g clipPath={`url(#${id}-shape)`} mask={`url(#${id}-roots)`}>
        <path d="M0 0h100v200H0z" fill="#42f2a7" />
        <path d="M100 0h100v200H100z" fill="#0da366" />
      </g>
    </svg>
  );
}

export function DevRoots() {
  return (
    <section className="devroots" id="devroots" aria-labelledby="devroots-title">
      <div className="wrap">
        <GrowingMark />
        <div>
          <h2 id="devroots-title">Built by DevRoots Studio</h2>
          <p>
            DevRoots makes open-source tools, websites and custom software. 42space is one of the free ones, and the code
            is open for you to read, use and improve.
          </p>
          <p className="actions">
            <a className="button primary" href={devroots.github}>
              DevRoots on GitHub
            </a>
            <a className="button" href={devroots.selfhost}>
              See SelfHost Helper
            </a>
          </p>
          <ul>
            <li>
              SelfHost Helper is our free app that runs and watches all your projects from one window
            </li>
            <li>
              Follow us on <a href={devroots.youtube}>YouTube</a> and <a href={devroots.instagram}>Instagram</a>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
