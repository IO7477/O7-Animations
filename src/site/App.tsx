import { useEffect, useRef } from "react";
import { animate, stagger } from "animejs";
import { prefersReducedMotion } from "../lib";
import { SpacePage } from "./pages/SpacePage";

/** The showcase's pages. New families of animations get a page each; Space is the first. */
const PAGES = [{ id: "space", label: "Space" }] as const;
const COMING = ["Interface", "Text", "Data"];
/** The header (brand plus page tabs) is hidden while Space is the only page. Set to true to bring it back. */
const SHOW_HEADER = false;

/* Every effect plays inside its own card, so the page itself stays still. */
export function App() {
  const headerRef = useRef<HTMLElement>(null);

  // The header drops in once.
  useEffect(() => {
    const header = headerRef.current;
    if (!header || prefersReducedMotion()) return;
    const a = animate(header.querySelectorAll(".jb-head-item"), {
      opacity: [0, 1],
      translateY: [-14, 0],
      delay: stagger(70, { start: 150 }),
      duration: 700,
      ease: "outExpo",
    });
    return () => void a.revert();
  }, []);

  return (
    <div className="jb-app">
      {SHOW_HEADER && (
      <header ref={headerRef} className="jb-header">
        <a className="jb-brand jb-head-item" href="#space" aria-label="O7-Animations home">
          <svg viewBox="-12 -12 24 24" width="22" height="22" aria-hidden="true">
            <path d="M0-11Q1.5-1.5 11 0Q1.5 1.5 0 11Q-1.5 1.5-11 0Q-1.5-1.5 0-11Z" fill="currentColor" />
          </svg>
          <span>O7-Animations</span>
        </a>
        <nav className="jb-tabs jb-head-item" aria-label="Pages">
          {PAGES.map((p) => (
            <a key={p.id} href={`#${p.id}`} className="jb-tab is-active" aria-current="page">
              {p.label}
            </a>
          ))}
          {COMING.map((label) => (
            <span key={label} className="jb-tab is-soon" title="Coming later">
              {label}
            </span>
          ))}
        </nav>
      </header>
      )}

      <main className="jb-main">
        <SpacePage />
      </main>

      <footer className="jb-footer">
        <p>
          Built on <a href="https://animejs.com">anime.js</a> (MIT, © Julian Garnier). Coastlines from Natural Earth via{" "}
          <a href="https://github.com/topojson/world-atlas">world-atlas</a>, drawn with{" "}
          <a href="https://github.com/d3/d3-geo">d3-geo</a>.
        </p>
      </footer>
    </div>
  );
}
