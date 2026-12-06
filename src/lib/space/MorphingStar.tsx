import { useEffect, useRef } from "react";
import { animate, type JSAnimation } from "animejs";
import { prefersReducedMotion, watchActive } from "../core/motion";
import { EVENODD, STAR_SHAPES, sparkle } from "./skyShapes";

/* ------------------------------------------------------------------ */
/* Morphing star: a hand-drawn star whose outline breathes between    */
/* two forms (anime.js tweens the path's `d`), with a soft halo and a */
/* dashed orbit. On hover the star springs a turn of one symmetry     */
/* step, so it lands looking the same.                                */
/* ------------------------------------------------------------------ */

export type StarName = keyof typeof STAR_SHAPES;
export const STAR_NAMES = Object.keys(STAR_SHAPES) as StarName[];

export type MorphingStarProps = {
  /** Which outline: POLARIS, SOL, AERIS, AQUARIUS, ANTARES, VEGA, SIRIUS, NOVA or RIGEL. */
  name?: StarName;
  /** Rendered size in px. */
  size?: number;
  /** Fill colour (any CSS colour). */
  color?: string;
  /** One breath (ms). */
  breath?: number;
  /** anime.js easing of the breath, such as "inOutSine" (as designed), "inOutBack", "inOutElastic" or "linear". */
  ease?: string;
  /** The dashed orbit with its little satellite. */
  orbit?: boolean;
  /** The soft glow behind the star. */
  halo?: boolean;
};

export function MorphingStar({
  name = "POLARIS",
  size = 120,
  color = "#ffd36b",
  breath = 2400,
  ease = "inOutSine",
  orbit: showOrbit = true,
  halo: showHalo = true,
}: MorphingStarProps) {
  const ref = useRef<SVGSVGElement>(null);
  const shape = STAR_SHAPES[name];

  useEffect(() => {
    const svg = ref.current;
    if (!svg || prefersReducedMotion()) return;
    const flare = svg.querySelector<SVGPathElement>(".mstar-flare")!;
    const rays = svg.querySelector<SVGGElement>(".mstar-rays")!;
    const halo = svg.querySelector<SVGCircleElement>(".mstar-halo")!;
    const orbit = svg.querySelector<SVGGElement>(".mstar-orbit")!;
    const loops: JSAnimation[] = [
      animate(flare, { d: [shape.rest, shape.alt], duration: breath, loop: true, alternate: true, ease }),
      animate(halo, { r: [54, 44], opacity: [0.5, 0.25], duration: breath * 1.1, loop: true, alternate: true, ease: "inOutSine" }),
      animate(orbit, { rotate: 360, duration: 26000, loop: true, ease: "linear" }),
    ];
    const over = () => animate(rays, { scale: 1.12, rotate: shape.spin, duration: 900, ease: "outElastic(1, .55)" });
    const out = () => animate(rays, { scale: 1, rotate: 0, duration: 700, ease: "outElastic(1, .6)" });
    svg.addEventListener("pointerenter", over);
    svg.addEventListener("pointerleave", out);
    const stop = watchActive(svg, (on) => loops.forEach((a) => (on ? a.play() : a.pause())));
    return () => {
      stop();
      svg.removeEventListener("pointerenter", over);
      svg.removeEventListener("pointerleave", out);
      loops.forEach((a) => a.revert());
    };
  }, [shape, breath, ease]);

  return (
    <svg ref={ref} className="mstar" viewBox="-60 -60 120 120" width={size} height={size} role="img" aria-label={`${name} star`}>
      <defs>
        <radialGradient id={`mstar-glow-${name}`}>
          <stop offset="0" stopColor={color} stopOpacity="0.55" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className="mstar-halo" r="50" fill={`url(#mstar-glow-${name})`} style={showHalo ? undefined : { display: "none" }} />
      <g className="mstar-orbit" style={showOrbit ? undefined : { display: "none" }}>
        <circle r={shape.orbit} fill="none" stroke={color} strokeOpacity="0.35" strokeWidth="0.8" strokeDasharray="2 6" />
        <path d={sparkle(3.4)} transform={`translate(0 ${-shape.orbit})`} fill={color} />
      </g>
      <g className="mstar-rays">
        <path className="mstar-flare" d={shape.rest} fill={color} fillRule={EVENODD.has(name) ? "evenodd" : undefined} />
      </g>
    </svg>
  );
}
