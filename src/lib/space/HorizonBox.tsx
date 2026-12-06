import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { prefersReducedMotion } from "../core/motion";
import { HOLE_TIMING, HoleLensFilters, HoleMarkup, createHole } from "./EventHorizon";
import { warpFrames } from "./horizonWarp";

/* ------------------------------------------------------------------ */
/* Horizon box: the event horizon inside a box instead of across the  */
/* whole page. Whenever `view` changes, the current content falls     */
/* into a black hole in the middle of the box, as one piece, and the  */
/* new content spins back out. No View Transition is needed: the live */
/* content itself is bent, so it works in any modern browser.         */
/* ------------------------------------------------------------------ */

const { PULL, BEAT, PUSH } = HOLE_TIMING;

export type HorizonBoxProps = {
  /** A key for what is shown. Changing it plays the crossing. */
  view: string;
  /** Spin direction: 1 or -1. */
  dir?: 1 | -1;
  /** The content for `view`. */
  children: ReactNode;
  /** Playback speed of the crossing: 1 as designed, 0.5 half speed. */
  speed?: number;
  /** Colour of the hot side of the disk, the glow and the light thrown out (any CSS colour). */
  hot?: string;
  /** Colour of the cool outer band and halo (any CSS colour). */
  cool?: string;
  /** The light falling into the hole on a tightening spiral. */
  streaks?: boolean;
  /** The stars around the hole, bent by it. */
  sky?: boolean;
  /** The spinning accretion disk. */
  disc?: boolean;
  className?: string;
};

export function HorizonBox({
  view,
  dir = 1,
  speed = 1,
  hot,
  cool,
  streaks = true,
  sky = true,
  disc = true,
  children,
  className,
}: HorizonBoxProps) {
  const id = `hzb${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const boxRef = useRef<HTMLDivElement>(null);
  const bendRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const holeRef = useRef<SVGSVGElement>(null);
  const lensRef = useRef<SVGSVGElement>(null);
  const hole = useRef<ReturnType<typeof createHole> | null>(null);
  // What is on screen: the old content stays until it has fallen in.
  const [shown, setShown] = useState({ view, children });
  const busy = useRef(false);
  const latest = useRef({ view, children, dir, speed });
  latest.current = { view, children, dir, speed };

  useEffect(() => {
    if (holeRef.current && lensRef.current) hole.current = createHole(holeRef.current, lensRef.current);
    return () => hole.current?.reset();
  }, []);

  // Same view: keep its content live.
  useLayoutEffect(() => {
    if (!busy.current && view === shown.view && children !== shown.children) setShown({ view, children });
  }, [view, children, shown]);

  useEffect(() => {
    if (view === shown.view || busy.current) return;
    const box = boxRef.current;
    const bend = bendRef.current;
    const page = pageRef.current;
    const h0 = hole.current;
    if (!box || !bend || !page || !h0 || prefersReducedMotion()) {
      setShown({ view, children });
      return;
    }
    busy.current = true;
    const w = box.clientWidth;
    const h = box.clientHeight;
    const d = latest.current.dir;
    const rate = Math.max(0.1, latest.current.speed);
    holeRef.current!.classList.add("is-live");
    bend.style.filter = `url(#${id}-in)`;
    const fall = page.animate(warpFrames(w, h, d, "in"), { duration: PULL / rate, fill: "both" });
    let rise: Animation | null = null;
    const tl = h0.play(w, h, d, () => {
      bend.style.filter = `url(#${id}-out)`;
      // Swap in the newest content, then bring it out of the hole.
      setShown({ view: latest.current.view, children: latest.current.children });
      fall.cancel();
      rise = page.animate(warpFrames(w, h, d, "out"), { duration: PUSH / rate, fill: "both" });
    });
    tl.speed = rate;
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      fall.cancel();
      rise?.cancel();
      bend.style.removeProperty("filter");
      holeRef.current?.classList.remove("is-live");
      h0.reset();
      tl.revert();
      busy.current = false;
      const next = latest.current;
      setShown((s) => (s.view === next.view ? s : { ...s }));
    };
    // Not cleared on re-render: the swap mid-crossing re-renders, and the crossing must still finish.
    window.setTimeout(end, (PULL + BEAT + PUSH) / rate + 80);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, shown]);

  return (
    <div
      ref={boxRef}
      className={`horizon-box${streaks ? "" : " no-streaks"}${sky ? "" : " no-sky"}${disc ? "" : " no-disc"}${className ? ` ${className}` : ""}`}
      style={{ ...(hot && { "--hz-hot": hot }), ...(cool && { "--hz-cool": cool }) } as CSSProperties}
    >
      <div ref={bendRef} className="horizon-box-bend">
        <div ref={pageRef} className="horizon-box-page">
          {shown.children}
        </div>
      </div>
      <HoleLensFilters id={id} ref={lensRef} />
      <svg ref={holeRef} className="horizon-box-hole" aria-hidden="true" focusable="false">
        <HoleMarkup id={id} />
      </svg>
    </div>
  );
}
