import { useEffect, useRef } from "react";
import { animate, createTimeline, stagger, utils, type JSAnimation, type Timeline } from "animejs";
import { createSkyStreaks } from "./skyStreaks";
import { between, drawGlobe, fitCanvas, loadLand, restView, PH_CENTRE, type LonLat } from "./globe";
import { prefersReducedMotion, watchActive } from "../core/motion";

/* ------------------------------------------------------------------ */
/* Dawn Orbit: the lighter of the two space skies. The view from      */
/* orbit at sunrise: the curve of the Earth along the bottom, a thin  */
/* bright atmosphere, the Sun breaking over the edge, and a sky that  */
/* runs from blue to gold. Stars show only where the sky is darkest.  */
/* anime.js plays the sunrise when it mounts, then keeps the Earth    */
/* turning slowly beneath. Call turnEarth() to spin the planet to     */
/* another place: the sky smears into streaks while it turns.         */
/* ------------------------------------------------------------------ */

/** The turn itself (ms). */
export const EARTH_TURN_MS = 860;
/** How far the sky streaks travel during a turn (deg). */
const TURN_ANGLE = 42;
const TURN_EVENT = "jb:earth-turn";

type TurnDetail = {
  to: LonLat;
  dir: 1 | -1;
  duration: number;
  within?: Element | null;
  ease?: string;
  streaks?: boolean;
};

/**
 * Turn the Dawn Orbit planet so `to` ([longitude, latitude]) rests on the horizon. `dir` 1 carries everything to the
 * right (the land slides east under the eye, as the Earth really turns when you travel west).
 */
export function turnEarth(
  to: LonLat,
  {
    dir = 1,
    duration = EARTH_TURN_MS,
    within = null,
    ease = "inOutSine",
    streaks = true,
  }: {
    dir?: 1 | -1;
    duration?: number;
    /** Only turn the planets inside this element (by default every mounted Dawn Orbit turns). */
    within?: Element | null;
    /** anime.js easing of the turn, such as "inOutSine" (as designed), "inOutCubic", "inOutExpo" or "linear". */
    ease?: string;
    /** Smear the sky into streaks while it turns. */
    streaks?: boolean;
  } = {},
) {
  window.dispatchEvent(
    new CustomEvent<TurnDetail>(TURN_EVENT, { detail: { to, dir, duration, within, ease, streaks } }),
  );
}

/** Stars in the upper sky: [x %, y %, radius px]. Fixed, so the sky looks designed rather than noisy. */
const STARS: [number, number, number][] = [
  [6, 8, 1.2],
  [14, 22, 0.9],
  [21, 5, 1.4],
  [29, 15, 0.8],
  [36, 28, 1],
  [43, 7, 1.1],
  [51, 19, 0.8],
  [58, 4, 1.3],
  [64, 26, 0.9],
  [71, 11, 1.1],
  [78, 21, 0.8],
  [85, 6, 1.4],
  [92, 17, 1],
  [97, 29, 0.8],
  [10, 34, 0.7],
  [33, 40, 0.7],
  [48, 33, 0.9],
  [68, 38, 0.7],
  [88, 36, 0.8],
  [3, 24, 0.9],
  [25, 31, 0.7],
];

/**
 * The Dawn Orbit sky. Fills its positioned parent: full-screen behind a page, or inside any box.
 * `place` is the [longitude, latitude] resting on the horizon when it mounts (the Philippines by default).
 */
export type DawnOrbitBackdropProps = {
  /** [longitude, latitude] resting on the horizon when it mounts. */
  place?: LonLat;
  /** One pass of the clouds round the planet (ms). Lower is faster. */
  cloudPeriod?: number;
  /** One pulse of the Sun's glow (ms). */
  sunPulse?: number;
  /** One twinkle of the stars (ms). */
  twinkle?: number;
  /** The Sun and its flare along the horizon. */
  sun?: boolean;
  /** The clouds drifting over the planet. */
  clouds?: boolean;
  /** The stars in the upper sky. */
  stars?: boolean;
};

/* The pace each loop was built at; the props scale them live, without replaying the sunrise. */
const BASE = { cloudPeriod: 90000, sunPulse: 4200, twinkle: 2600 };

export function DawnOrbitBackdrop({
  place = PH_CENTRE,
  cloudPeriod = BASE.cloudPeriod,
  sunPulse = BASE.sunPulse,
  twinkle = BASE.twinkle,
  sun = true,
  clouds = true,
  stars: showStars = true,
}: DawnOrbitBackdropProps = {}) {
  const ref = useRef<HTMLDivElement>(null);
  const placeRef = useRef(place);
  const loopsRef = useRef<JSAnimation[]>([]);
  const pace = useRef({ cloudPeriod, sunPulse, twinkle });
  pace.current = { cloudPeriod, sunPulse, twinkle };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // With reduced motion the planet still shows; only the movement is left out.
    const still = prefersReducedMotion();
    const q = <T extends Element>(sel: string) => el.querySelector(sel) as T;
    const earth = q<HTMLElement>(".dawn-earth");
    const glow = q<HTMLElement>(".dawn-sun");
    const rays = q<HTMLElement>(".dawn-rays");
    const wash = q<HTMLElement>(".dawn-wash");
    const stars = Array.from(el.querySelectorAll<HTMLElement>(".dawn-star"));

    // The continents on the planet. `face` is the place resting on the horizon; during a turn `t` (0 to 1) is part
    // way from `face` to `toward`.
    let globeData: Awaited<ReturnType<typeof loadLand>> | null = null;
    let landCtx: CanvasRenderingContext2D | null = null;
    let face: LonLat = placeRef.current;
    let toward: LonLat = face;
    const paintLand = (t = 0) => {
      if (!globeData) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      landCtx ??= fitCanvas(q<HTMLCanvasElement>(".dawn-land"), w, h);
      drawGlobe(landCtx, w, h, globeData, between(restView(w, h, face), restView(w, h, toward), t), {
        sea: 0,
        world: 1,
        islands: 1,
        coast: 0,
        haze: true,
        tone: 0,
      });
    };
    // The box can change size without the window doing so.
    const ro = new ResizeObserver(() => {
      landCtx = null;
      paintLand();
    });
    ro.observe(el);
    let alive = true;
    void loadLand().then((data) => {
      if (!alive) return;
      globeData = data;
      paintLand();
    });

    // Container units, in px: a box is measured once here.
    const cqh = (n: number) => (el.clientHeight * n) / 100;
    const cqmax = (n: number) => (Math.max(el.clientWidth, el.clientHeight) * n) / 100;

    // Sunrise: the Earth rises into view, the Sun breaks over its edge and the sky warms.
    const rise: Timeline = createTimeline({ defaults: { ease: "outCubic" } })
      .add(earth, { translateY: [cqh(6), 0], duration: 1400 }, 0)
      .add(wash, { opacity: [0.35, 1], duration: 1500, ease: "inOutSine" }, 0)
      .add(glow, { opacity: [0, 1], scale: [0.45, 1], duration: 1300, ease: "outExpo" }, 250)
      .add(rays, { opacity: [0, 1], scaleX: [0.3, 1], duration: 1200 }, 450)
      .add(stars, { opacity: [0, 0.55], duration: 900, delay: stagger(35) }, 150);
    if (still) rise.complete();

    const loops: JSAnimation[] = [
      // The planet turns slowly beneath the station.
      animate(q<HTMLElement>(".dawn-clouds"), {
        translateX: [0, -cqmax(24)],
        duration: 90000,
        ease: "linear",
        loop: true,
        autoplay: false,
      }),
      animate(glow, {
        scale: [1, 1.08],
        opacity: [1, 0.86],
        duration: 4200,
        ease: "inOutSine",
        loop: true,
        alternate: true,
        autoplay: false,
      }),
      animate(rays, {
        rotate: [-2, 2],
        duration: 9000,
        ease: "inOutSine",
        loop: true,
        alternate: true,
        autoplay: false,
      }),
      animate(stars, {
        opacity: [0.2, 0.75],
        duration: 2600,
        delay: stagger(310),
        ease: "inOutSine",
        loop: true,
        alternate: true,
        autoplay: false,
      }),
    ];

    loopsRef.current = loops;
    applyPace(loops, pace.current);

    // A turn is the Earth spinning under the eye: the horizon stays put while the globe turns, the sky smearing into
    // short streaks as it speeds up (skyStreaks.ts).
    const surface = q<HTMLElement>(".dawn-surface");
    const sky = q<HTMLElement>(".dawn-stars");
    const streaks = createSkyStreaks(q<HTMLCanvasElement>(".dawn-streaks"));
    let turning: Timeline | null = null;
    const onTurn = (e: Event) => {
      const { to, dir, duration, within, ease = "inOutSine", streaks: smear = true } = (e as CustomEvent<TurnDetail>).detail;
      if (within && !within.contains(el)) return;
      turning?.revert();
      // A turn cut short starts from wherever the globe was heading.
      face = toward;
      toward = to;
      if (still) {
        face = to;
        paintLand();
        return;
      }
      streaks.start((TURN_ANGLE * Math.PI) / 180);
      const clock = { turned: 0 };
      turning = createTimeline({ defaults: { ease } })
        // One whole cloud period (24cqmax), so the surface ends where it began and nothing jumps.
        .add(surface, { translateX: [0, dir * cqmax(24)], duration }, 0)
        .add(sky, { opacity: [1, 0, 0, 1], duration }, 0)
        .add(
          clock,
          {
            turned: [0, 1],
            duration,
            // Speed is the curve's slope: zero at both ends and fastest in the middle, which the streaks follow.
            onUpdate: () => {
              if (smear) streaks.frame(clock.turned, Math.sin(Math.PI * clock.turned), dir);
              paintLand(clock.turned);
            },
          },
          0,
        )
        .call(() => {
          streaks.clear();
          utils.set(surface, { translateX: 0 });
          face = toward;
          paintLand();
        }, duration);
    };
    window.addEventListener(TURN_EVENT, onTurn);

    let started = false;
    const begin = window.setTimeout(() => {
      if (still) return;
      started = true;
      for (const a of loops) a.play();
    }, 2600);
    const stop = watchActive(el, (active) => {
      if (!started) return;
      for (const a of loops) {
        if (active) a.play();
        else a.pause();
      }
    });

    return () => {
      alive = false;
      window.removeEventListener(TURN_EVENT, onTurn);
      ro.disconnect();
      turning?.revert();
      window.clearTimeout(begin);
      stop();
      rise.revert();
      for (const a of loops) a.revert();
    };
  }, []);

  // Live pace changes: scale each loop's speed rather than rebuild it.
  useEffect(() => {
    applyPace(loopsRef.current, { cloudPeriod, sunPulse, twinkle });
  }, [cloudPeriod, sunPulse, twinkle]);

  return (
    <div
      ref={ref}
      className={`dawn${sun ? "" : " no-sun"}${clouds ? "" : " no-clouds"}${showStars ? "" : " no-stars"}`}
      aria-hidden="true"
    >
      <i className="dawn-wash" />
      <div className="dawn-stars">
        {STARS.map(([x, y, r], i) => (
          <i key={i} className="dawn-star" style={{ left: `${x}%`, top: `${y}%`, width: r * 2, height: r * 2 }} />
        ))}
      </div>
      <div className="dawn-earth">
        <canvas className="dawn-land" />
        <div className="dawn-surface">
          <i className="dawn-clouds" />
        </div>
        <i className="dawn-limb" />
      </div>
      <i className="dawn-rays" />
      <i className="dawn-sun" />
      <canvas className="dawn-streaks" />
    </div>
  );
}

/** Loops in build order: clouds, sun glow, rays (follow the sun), stars. */
function applyPace(loops: JSAnimation[], p: { cloudPeriod: number; sunPulse: number; twinkle: number }) {
  const [clouds, sun, rays, stars] = loops;
  if (clouds) clouds.speed = BASE.cloudPeriod / p.cloudPeriod;
  if (sun) sun.speed = BASE.sunPulse / p.sunPulse;
  if (rays) rays.speed = BASE.sunPulse / p.sunPulse;
  if (stars) stars.speed = BASE.twinkle / p.twinkle;
}
