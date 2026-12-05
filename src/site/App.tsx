import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { animate, stagger } from "animejs";
import {
  EventHorizonOverlay,
  SkyStage,
  fadeThemeColours,
  isCrossing,
  playWarp,
  prefersReducedMotion,
  runEventHorizon,
  turnEarth,
  PH_CENTRE,
  WEST_CENTRE,
  type SkyName,
} from "../lib";
import { SpacePage } from "./pages/SpacePage";
import { BeyondPage } from "./pages/BeyondPage";

/** The showcase's pages. New families of animations get a page each; Space is the first. */
const PAGES = [{ id: "space", label: "Space" }] as const;
const COMING = ["Interface", "Text", "Data"];

export type ShowcaseActions = {
  sky: SkyName;
  setSky: (sky: SkyName) => void;
  jump: () => void;
  turn: () => void;
  place: "home" | "west";
  fallIn: () => void;
  warp: () => void;
};

export function App() {
  // The sky moves first; the page's own colours follow once the new sky has taken over.
  const [sky, setSky] = useState<SkyName>("dark");
  const [pageTheme, setPageTheme] = useState<SkyName>("dark");
  const [view, setView] = useState<"space" | "beyond">("space");
  const [place, setPlace] = useState<"home" | "west">("home");
  const warpRef = useRef<HTMLCanvasElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const pending = useRef<number | null>(null);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = pageTheme;
  }, [pageTheme]);

  const onArrive = useCallback((theme: SkyName) => {
    fadeThemeColours();
    setPageTheme(theme);
  }, []);

  const jump = useCallback(() => setSky((s) => (s === "dark" ? "dawn" : "dark")), []);

  const turn = useCallback(() => {
    const go = () =>
      setPlace((p) => {
        const next = p === "home" ? "west" : "home";
        turnEarth(next === "west" ? WEST_CENTRE : PH_CENTRE, { dir: next === "west" ? 1 : -1 });
        return next;
      });
    if (pending.current) window.clearTimeout(pending.current);
    if (sky === "dawn") go();
    else {
      // The Earth is only under the Dawn sky: go there first, then turn once the sunrise has played.
      setSky("dawn");
      pending.current = window.setTimeout(go, prefersReducedMotion() ? 50 : 4200);
    }
  }, [sky]);

  const fallIn = useCallback(() => {
    if (isCrossing()) return;
    const next = view === "space" ? "beyond" : "space";
    const dir = next === "beyond" ? 1 : -1;
    if (!runEventHorizon(() => setView(next), dir)) setView(next);
  }, [view]);

  const warp = useCallback(() => {
    const canvas = warpRef.current;
    if (!canvas || prefersReducedMotion()) return;
    canvas.classList.add("is-on");
    playWarp(canvas, { duration: 1800 }).then(() => canvas.classList.remove("is-on"));
  }, []);

  useEffect(() => () => void (pending.current && window.clearTimeout(pending.current)), []);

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

  const actions: ShowcaseActions = { sky, setSky, jump, turn, place, fallIn, warp };

  return (
    <div className="jb-app">
      <SkyStage theme={sky} onArrive={onArrive} />
      <canvas ref={warpRef} className="jb-warp-overlay" aria-hidden="true" />
      <EventHorizonOverlay />

      <header ref={headerRef} className="jb-header jb-follow">
        <a className="jb-brand jb-head-item" href="#space" aria-label="Jb-Animations home">
          <svg viewBox="-12 -12 24 24" width="22" height="22" aria-hidden="true">
            <path d="M0-11Q1.5-1.5 11 0Q1.5 1.5 0 11Q-1.5 1.5-11 0Q-1.5-1.5 0-11Z" fill="currentColor" />
          </svg>
          <span>Jb-Animations</span>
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
        <div className="jb-theme jb-head-item" role="group" aria-label="Sky">
          {(["dark", "dawn"] as const).map((t) => (
            <button
              key={t}
              type="button"
              className={`jb-theme-btn${sky === t ? " is-active" : ""}`}
              aria-pressed={sky === t}
              onClick={() => setSky(t)}
            >
              {t === "dark" ? "Deep Space" : "Dawn Orbit"}
            </button>
          ))}
        </div>
      </header>

      <main className="jb-main">{view === "space" ? <SpacePage actions={actions} /> : <BeyondPage onBack={fallIn} />}</main>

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
