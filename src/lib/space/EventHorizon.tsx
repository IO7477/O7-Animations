import { useEffect, useRef, type Ref } from "react";
import { flushSync } from "react-dom";
import { createTimeline, stagger, svg, utils, type Timeline } from "animejs";
import { prefersReducedMotion } from "../core/motion";
import { buildSky } from "./horizonSky";
import { lensMaps, pullMap, stretchAt, warpFrames, type LensMaps, type ShiftMap } from "./horizonWarp";

/* ------------------------------------------------------------------ */
/* Event horizon: a page change. A black hole opens in the middle of */
/* the screen and pulls the page into itself as one piece, twisting  */
/* and stretching it as it falls. The next page then spins back out. */
/* `dir` sets the spin, so it can follow the order of your tabs.     */
/*                                                                    */
/* A View Transition supplies a picture of each page to bend; anime.js */
/* draws the hole, its disk and the falling light above them.         */
/* ------------------------------------------------------------------ */

type Direction = 1 | -1;
type Host = { run: (update: () => void, dir: Direction) => void; isBusy: () => boolean };
type Crossing = { ready: Promise<void>; finished: Promise<void>; skipTransition: () => void };
type CrossingDocument = Document & {
  startViewTransition?: (update: () => Promise<void>) => Crossing;
};

let host: Host | null = null;

/** True while a crossing is on screen. A new navigation must then go through it, so the newest one wins. */
export function isCrossing(): boolean {
  return host?.isBusy() ?? false;
}

/**
 * Run a page change through the event horizon: `update` changes the page (it runs inside flushSync, mid-crossing).
 * Needs <EventHorizonOverlay /> mounted once. Returns false when unavailable (no overlay, reduced motion, or a browser
 * without View Transitions), so the caller can apply `update` itself.
 */
export function runEventHorizon(update: () => void, dir: Direction = 1): boolean {
  if (!host || prefersReducedMotion() || !(document as CrossingDocument).startViewTransition) return false;
  host.run(update, dir);
  return true;
}

/** The old page falls in (ms). It races in, hangs at the edge, then is swallowed. */
const PULL = 1400;
/** Only the hole is left (ms). */
const BEAT = 60;
/** The new page comes out (ms). */
const PUSH = 700;

const SVG_NS = "http://www.w3.org/2000/svg";
const STREAKS = 24;
const STREAK_TONES = ["", " is-warm", " is-cool", " is-warm"];

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Hole size for a screen: where it opens, and how big it swells once fed. */
const holeSize = (w: number, h: number) => {
  const base = clamp(Math.min(w, h) * 0.1, 38, 90);
  return { base, full: base * 1.45 };
};

type HoleMaps = { pull: ShiftMap; lens: LensMaps };
/** Maps per screen size and spin, built once: a new size or spin is the only reason to rebuild. */
const maps = new Map<string, HoleMaps>();
function mapsFor(w: number, h: number, turn: Direction): HoleMaps {
  const key = `${w}x${h}:${turn}`;
  let found = maps.get(key);
  if (!found) {
    if (maps.size > 8) maps.clear();
    const { full } = holeSize(w, h);
    found = { pull: pullMap(w, h, turn, full), lens: lensMaps(w, h, turn, full) };
    maps.set(key, found);
  }
  return found;
}

/** Light trails: fainter copies pulled further in, so the page's own colours stream into the hole. */
const TRAILS = [{ reach: 1.3, alpha: 0.35 }];

/** Light falling into the centre on a tightening spiral. Deterministic, so every crossing looks designed. */
function buildStreaks(layer: SVGGElement, reach: number, dir: Direction) {
  layer.replaceChildren();
  for (let i = 0; i < STREAKS; i++) {
    const start = (((i * 137.5) % 360) * Math.PI) / 180;
    const far = reach * (0.4 + (((i * 29) % 23) / 23) * 0.7);
    const turn = (1.3 + ((i * 7) % 5) * 0.24) * dir;
    let d = "";
    for (let s = 0; s <= 32; s++) {
      const t = s / 32;
      const r = far * (1 - t) ** 1.3;
      const a = start + turn * t * (0.5 + t);
      d += `${s ? "L" : "M"}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r * 0.84).toFixed(1)}`;
    }
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    path.setAttribute("class", `hz-streak${STREAK_TONES[i % STREAK_TONES.length]}`);
    path.setAttribute("stroke-width", String(0.8 + ((i * 11) % 4) * 0.45));
    layer.appendChild(path);
  }
}

/**
 * The black hole itself: the hole, its disk, the lensed sky and the light falling in (drawn in `el`), and the two
 * lens filters (in `lensSvg`) that bend whatever they are applied to. `play` runs one crossing for a w x h area and
 * calls `onPush` when the old view is gone and the new one should start coming out.
 */
export function createHole(el: SVGSVGElement, lensSvg: SVGSVGElement) {
  const one = <T extends Element = SVGElement>(sel: string) => el.querySelector(sel) as unknown as T;
  const center = one<SVGGElement>(".hz-center");
  const streakLayer = one<SVGGElement>(".hz-streaks");
  const halo = one(".hz-halo");
  const core = one(".hz-void");
  const rim = one(".hz-ring");
  const disc = one<SVGGElement>(".hz-disc");
  const bands = Array.from(el.querySelectorAll<SVGEllipseElement>(".hz-disc ellipse"));
  const exits = Array.from(el.querySelectorAll<SVGCircleElement>(".hz-exit"));
  const skyLayer = one<SVGGElement>(".hz-sky");
  const arcs = one<SVGGElement>(".hz-arcs");
  const arcBack = one<SVGPathElement>(".hz-arc.is-back");
  const arcUnder = one<SVGPathElement>(".hz-arc.is-under");
      /** One screen-space filter per phase: the old page falls with the spin, the new one unwinds against it. */
  const lenses = (["in", "out"] as const).map((way) => {
    const f = lensSvg.querySelector<SVGFilterElement>(`.hz-filter-${way}`)!;
    const pick = <T extends Element>(sel: string) => f.querySelector<T>(sel)!;
    return {
      filter: f,
      images: Array.from(f.querySelectorAll<SVGFEImageElement>("feImage")),
      pullImage: pick<SVGFEImageElement>(".hz-pull-map"),
      lensImage: pick<SVGFEImageElement>(".hz-lens-map"),
      maskImage: pick<SVGFEImageElement>(".hz-ring-mask"),
      bend: pick<SVGFEDisplacementMapElement>(".hz-bend"),
      trails: Array.from(f.querySelectorAll<SVGFEDisplacementMapElement>(".hz-trail")),
      mirror: pick<SVGFEDisplacementMapElement>(".hz-mirror"),
      ring: pick<SVGFEFuncAElement>(".hz-ring-alpha"),
    };
  });

const play = (w: number, h: number, dir: Direction, onPush?: () => void): Timeline => {
    const R = Math.ceil(Math.hypot(w, h) / 2) + 6;
    const { base, full } = holeSize(w, h);

    // The hole bends the pictures' light in screen space: stretch, trails and the lensing ring.
    const bending = lenses.map((lens, i) => {
      const m = mapsFor(w, h, i === 0 ? dir : (-dir as Direction));
      for (const node of [lens.filter, ...lens.images]) {
        node.setAttribute("width", String(w));
        node.setAttribute("height", String(h));
      }
      lens.pullImage.setAttribute("href", m.pull.href);
      lens.lensImage.setAttribute("href", m.lens.shift.href);
      lens.maskImage.setAttribute("href", m.lens.mask);
      lens.mirror.setAttribute("scale", (2 * m.lens.shift.reach).toFixed(1));
      const state = { k: i === 0 ? 0 : 1, ring: 0 };
      const apply = () => {
        const scale = 2 * m.pull.reach * state.k;
        lens.bend.setAttribute("scale", scale.toFixed(1));
        lens.trails.forEach((trail, t) => trail.setAttribute("scale", (scale * TRAILS[t].reach).toFixed(1)));
        lens.ring.setAttribute("slope", state.ring.toFixed(3));
      };
      apply();
      return { state, apply };
    });
    const clock = { t: 0 };

    center.setAttribute("transform", `translate(${w / 2} ${h / 2})`);
    // The stars around the hole, bent by it; and the far side of the disk, lensed over and under the hole.
    const sky = buildSky(skyLayer, w, h);
    const lensing = { ring: 0, spin: 0, show: 0 };
    const bendSky = () => {
      skyLayer.setAttribute("opacity", lensing.show.toFixed(3));
      sky.draw(lensing.ring, Number(core.getAttribute("r")) || 0, lensing.spin);
    };
    bendSky();
    arcBack.setAttribute("d", `M${-full * 1.42} 0A${full * 1.42} ${full * 1.24} 0 0 1 ${full * 1.42} 0`);
    arcUnder.setAttribute("d", `M${-full * 1.3} 0A${full * 1.3} ${full * 1.1} 0 0 0 ${full * 1.3} 0`);
    utils.set(arcs, { scale: 0, opacity: 0 });
    buildStreaks(streakLayer, R, dir);
    const streaks = svg.createDrawable(Array.from(streakLayer.querySelectorAll<SVGPathElement>(".hz-streak")));
    utils.set(streaks, { draw: "0 0", opacity: 0 });
    utils.set([halo, core, rim, ...exits], { r: 0 });
    utils.set(exits, { opacity: 0 });
    utils.set(bands, { rx: 0, ry: 0 });
    utils.set(disc, { opacity: 1, rotate: -16 * dir });

    const rx =
      (size: number) =>
      (_: unknown, i = 0) =>
        size * (2.7 - i * 0.55);
    const ry =
      (size: number) =>
      (_: unknown, i = 0) =>
        size * (0.62 - i * 0.13);
    const out = PULL + BEAT;

    const tl = createTimeline();
    // Only the filter for the picture in motion runs: a full-screen filter is the costly part.
    if (onPush) tl.call(onPush, out);
    const [fall, rise] = bending;
    tl.add(
      clock,
      {
        t: [0, 1],
        duration: PULL,
        ease: "linear",
        onUpdate: () => {
          fall.state.k = stretchAt(clock.t);
          fall.apply();
        },
      },
      0,
    )
      // The ring of bent light shows as the hole swells, and closes with it.
      .add(fall.state, { ring: [0, 1], duration: PULL * 0.4, ease: "inQuad", onUpdate: fall.apply }, 120)
      .add(rise.state, { k: [1, 0], duration: PUSH * 0.9, ease: "outQuad", onUpdate: rise.apply }, out)
      .add(rise.state, { ring: [0.9, 0], duration: 360, ease: "inQuad", onUpdate: rise.apply }, out);
    tl.add(lensing, { show: [0, 1], duration: 500, ease: "inOutSine", onUpdate: bendSky }, 150)
      .add(lensing, { ring: [0, full * 1.45], duration: PULL * 0.55, ease: "inOutCubic", onUpdate: bendSky }, 120)
      .add(lensing, { spin: [0, dir * 1.4], duration: PULL + PUSH, ease: "inOutSine", onUpdate: bendSky }, 0)
      .add(lensing, { ring: 0, duration: 360, ease: "inBack(1.4)", onUpdate: bendSky }, out)
      .add(lensing, { show: 0, duration: 420, ease: "inQuad", onUpdate: bendSky }, out + 60)
      .add(arcs, { scale: [0, 1], opacity: [0, 1], duration: PULL * 0.45, ease: "inOutCubic" }, 260)
      .add(arcs, { scale: 0, opacity: 0, duration: 320, ease: "inBack(1.6)" }, out);
    // The hole forms, then swells as the page feeds it.
    tl.add([core, rim], { r: [0, base], duration: 260, ease: "outBack(1.7)" }, 0)
      .add(halo, { r: [0, base * 1.5], duration: 260, ease: "outBack(1.7)" }, 0)
      .add(bands, { rx: rx(base), ry: ry(base), duration: 280, ease: "outCubic" }, 0)
      .add([core, rim], { r: full, duration: PULL * 0.4, ease: "inOutCubic" }, 260)
      .add(halo, { r: full * 1.5, duration: PULL * 0.4, ease: "inOutCubic" }, 260)
      .add(bands, { rx: rx(full), ry: ry(full), duration: PULL * 0.4, ease: "inOutCubic" }, 260)
      .add(disc, { rotate: [-16 * dir, 40 * dir], duration: PULL + PUSH, ease: "inOutSine" }, 0)
      .add(bands, { strokeDashoffset: [0, -420 * dir], duration: PULL + 300, ease: "inQuad" }, 0)
      .add(
        streaks,
        {
          draw: [
            { to: "0.05 0.5", duration: 280 },
            { to: "1 1", duration: 280 },
          ],
          // Faint while the page falls, so the page stays the subject.
          opacity: { to: 0.35, duration: 120 },
          delay: stagger(3),
          ease: "inQuad",
        },
        260,
      )
      // It closes behind the new page and throws the light back out.
      .add([core, rim], { r: 0, duration: 320, ease: "inBack(1.6)" }, out)
      .add(halo, { r: 0, duration: 320, ease: "inBack(1.6)" }, out)
      .add(bands, { rx: 0, ry: 0, duration: 340, ease: "inCubic" }, out)
      .add(disc, { opacity: 0, duration: 340, ease: "inCubic" }, out)
      .add(exits, { r: [0, R + 24], duration: PUSH - 40, ease: "outCubic" }, out + 40)
      .add(exits, { opacity: [1, 0], duration: PUSH - 40, ease: "inQuad" }, out + 40)
      .add(
        streaks,
        {
          draw: [
            { to: "0.5 0.92", duration: 220 },
            { to: "0 0", duration: 250 },
          ],
          opacity: [
            { to: 0.9, duration: 100 },
            { to: 0, duration: 370 },
          ],
          delay: stagger(2),
          ease: "outQuad",
        },
        out + 40,
      );
    return tl;
  };

  /** Back to rest, ready for the next crossing. */
  const reset = () => {
    streakLayer.replaceChildren();
    skyLayer.replaceChildren();
    for (const lens of lenses) {
      for (const node of [lens.bend, ...lens.trails]) node.setAttribute("scale", "0");
      lens.ring.setAttribute("slope", "0");
    }
  };

  return { play, reset };
}

/** When the old view has fallen in (ms), and the new one has come back out. */
export const HOLE_TIMING = { PULL, BEAT, PUSH };

/** Resolves once the next page has had a moment to paint. Timers, not animation frames: frames are paused while a */
/* View Transition waits for its update. */
function pageReady(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 30));
}

/** Mount once, anywhere in the app: the black hole drawn over the page while runEventHorizon() plays. */
export function EventHorizonOverlay() {
  const svgRef = useRef<SVGSVGElement>(null);
  const lensRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = svgRef.current;
    const lensSvg = lensRef.current;
    if (!el || !lensSvg) return;
    const root = document.documentElement;
    const hole = createHole(el, lensSvg);
    /** Warm the maps for this screen so the first crossing does not build them mid-click. */
    const warm = () => {
      mapsFor(window.innerWidth, window.innerHeight, 1);
      mapsFor(window.innerWidth, window.innerHeight, -1);
    };
    const idle = window.setTimeout(warm, 600);

    let busy = false;
    let swapped = false;
    let pending: (() => void) | null = null;
    let crossing: Crossing | null = null;
    let tl: Timeline | null = null;
    /** The animations bending the two page pictures. */
    let warps: Animation[] = [];

    const finish = () => {
      for (const warp of warps) warp.cancel();
      warps = [];
      tl?.revert();
      tl = null;
      busy = false;
      swapped = false;
      crossing = null;
      root.classList.remove("vt-horizon", "hz-pulling", "hz-pushing");
      el.classList.remove("is-live");
      hole.reset();
    };

    /** Bend the pictures of the two pages and draw the hole over them, on one shared clock. */
    const play = (dir: Direction) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      warps = [
        root.animate(warpFrames(w, h, dir, "in"), {
          duration: PULL,
          fill: "both",
          pseudoElement: "::view-transition-old(root)",
        }),
        root.animate(warpFrames(w, h, dir, "out"), {
          duration: PUSH,
          delay: PULL + BEAT,
          fill: "both",
          pseudoElement: "::view-transition-new(root)",
        }),
      ];
      root.classList.add("hz-pulling");
      tl = hole.play(w, h, dir, () => root.classList.replace("hz-pulling", "hz-pushing"));
    };

    /** Bend the pictures of the two pages and draw the hole over them, on one shared clock. */
    const run = (update: () => void, dir: Direction) => {
      if (busy) {
        // Another navigation arrived mid-crossing. Before the swap the newest target wins;
        // after it, the incoming picture is live, so the change can be applied straight away.
        if (swapped) flushSync(update);
        else pending = update;
        return;
      }
      busy = true;
      swapped = false;
      pending = update;
      root.classList.add("vt-horizon");

      const swap = () => {
        const apply = pending;
        pending = null;
        swapped = true;
        if (apply) flushSync(apply);
        window.scrollTo(0, 0);
      };

      try {
        crossing = (document as CrossingDocument).startViewTransition!(() => {
          swap();
          // Shown only now, so the overlay is not part of the old page's picture.
          el.classList.add("is-live");
          return pageReady();
        });
      } catch {
        swap();
        finish();
        return;
      }
      // A skipped transition (hidden tab, or another transition starting) still swaps the page.
      crossing.ready.then(
        () => play(dir),
        () => {},
      );
      crossing.finished.then(finish, finish);
    };

    host = { run, isBusy: () => busy };

    return () => {
      window.clearTimeout(idle);
      host = null;
      // Unmounting mid-crossing: do not lose the navigation.
      const apply = pending;
      pending = null;
      crossing?.skipTransition();
      finish();
      apply?.();
    };
  }, []);

  return (
    <>
      <HoleLensFilters id="hz-bend" ref={lensRef} />
      <svg ref={svgRef} className="horizon" aria-hidden="true" focusable="false">
        <HoleMarkup id="hz" />
      </svg>
    </>
  );
}

/** The two lens filters (ids `${id}-in` and `${id}-out`) that bend a view as it falls in and as it comes back out. */
export function HoleLensFilters({ id, ref }: { id: string; ref?: Ref<SVGSVGElement> }) {
  return (
    <svg ref={ref} className="hz-lens" aria-hidden="true" focusable="false" width="0" height="0">
      {(["in", "out"] as const).map((way) => (
        <filter
          key={way}
          id={`${id}-${way}`}
          className={`hz-filter-${way}`}
          filterUnits="userSpaceOnUse"
          primitiveUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="1"
          height="1"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            className="hz-pull-map"
            x="0"
            y="0"
            width="1"
            height="1"
            preserveAspectRatio="none"
            result="pull"
          />
          <feImage
            className="hz-lens-map"
            x="0"
            y="0"
            width="1"
            height="1"
            preserveAspectRatio="none"
            result="lens"
          />
          <feImage
            className="hz-ring-mask"
            x="0"
            y="0"
            width="1"
            height="1"
            preserveAspectRatio="none"
            result="mask"
          />
          {/* The page, stretched and wound toward the hole. */}
          <feDisplacementMap
            className="hz-bend"
            in="SourceGraphic"
            in2="pull"
            scale="0"
            xChannelSelector="R"
            yChannelSelector="G"
            result="bent"
          />
          {/* Its light streaming in ahead of it. */}
          {TRAILS.map((trail, t) => (
            <feDisplacementMap
              key={`d${t}`}
              className="hz-trail"
              in="SourceGraphic"
              in2="pull"
              scale="0"
              xChannelSelector="R"
              yChannelSelector="G"
              result={`trail${t}`}
            />
          ))}
          {TRAILS.map((trail, t) => (
            <feComponentTransfer key={`c${t}`} in={`trail${t}`} result={`glow${t}`}>
              <feFuncR type="linear" slope="1.3" />
              <feFuncG type="linear" slope="1.2" />
              <feFuncB type="linear" slope="1.1" />
              <feFuncA type="linear" slope={String(trail.alpha)} />
            </feComponentTransfer>
          ))}
          {/* The far side of the page, flipped onto a ring around the hole. */}
          <feDisplacementMap
            className="hz-mirror"
            in="bent"
            in2="lens"
            scale="0"
            xChannelSelector="R"
            yChannelSelector="G"
            result="mirror"
          />
          <feComposite in="mirror" in2="mask" operator="in" result="ring" />
          <feComponentTransfer in="ring" result="ringlit">
            <feFuncR type="linear" slope="1.7" intercept="0.04" />
            <feFuncG type="linear" slope="1.55" intercept="0.03" />
            <feFuncB type="linear" slope="1.4" intercept="0.02" />
            <feFuncA className="hz-ring-alpha" type="linear" slope="0" />
          </feComponentTransfer>
          <feMerge>
            {TRAILS.map((_, t) => (
              <feMergeNode key={t} in={`glow${TRAILS.length - 1 - t}`} />
            ))}
            <feMergeNode in="bent" />
            <feMergeNode in="ringlit" />
          </feMerge>
        </filter>
      ))}
    </svg>
  );
}

/** The drawing of the hole: put it inside an <svg> that covers the area the hole plays over. */
export function HoleMarkup({ id }: { id: string }) {
  return (
    <>
      <defs>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0.62" style={{ stopColor: "var(--hz-hot, #ff9d4d)" }} stopOpacity="0" />
          <stop offset="0.667" stopColor="#fff1d6" stopOpacity="0.95" />
          <stop offset="0.74" style={{ stopColor: "var(--hz-hot, #ff9d4d)" }} stopOpacity="0.55" />
          <stop offset="0.87" style={{ stopColor: "var(--hz-cool, #3da9ff)" }} stopOpacity="0.16" />
          <stop offset="1" style={{ stopColor: "var(--hz-cool, #3da9ff)" }} stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className="hz-center">
        <g className="hz-sky" />
        <g className="hz-streaks" />
        <circle className="hz-halo" r="0" fill={`url(#${id}-glow)`} />
        <circle className="hz-void" r="0" />
        <g className="hz-disc">
          <g className="hz-arcs">
            <path className="hz-arc is-back" />
            <path className="hz-arc is-under" />
          </g>
          <ellipse className="hz-band is-outer" rx="0" ry="0" />
          <ellipse className="hz-band is-middle" rx="0" ry="0" />
          <ellipse className="hz-band is-inner" rx="0" ry="0" />
        </g>
        <circle className="hz-ring" r="0" />
        <circle className="hz-exit is-glow" r="0" />
        <circle className="hz-exit" r="0" />
      </g>
    </>
  );
}
