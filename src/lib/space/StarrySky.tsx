import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { animate, createAnimatable, createScope, utils, type JSAnimation } from "animejs";
import { prefersReducedMotion, watchActive } from "../core/motion";
import { skyShape, type SkyVariant } from "./skyShapes";

/* ------------------------------------------------------------------ */
/* Starry sky: a living night sky for any box. Three depths of stars  */
/* turn slowly around a pole star, the way the real sky turns round   */
/* Polaris, with faint star trails, twinkling dots, glinting shaped   */
/* stars and the odd shooting star. The layers shift in depth with    */
/* the pointer. Everything is anime.js.                               */
/* ------------------------------------------------------------------ */

/** Small seeded generator. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* `shaped` is the share of a layer drawn as little stars of size `big`; the rest are dots of radius `r`. */
const LAYERS = [
  { depth: 6, count: 150, r: [0.4, 1], shaped: 0, big: [0, 0] },
  { depth: 14, count: 70, r: [0.8, 1.4], shaped: 0.3, big: [2.6, 4.6] },
  { depth: 26, count: 26, r: [1.2, 2], shaped: 1, big: [4, 9] },
] as const;

/** One turn of each layer (ms): the nearer the layer, the quicker it seems to turn. */
const TURNS = [720000, 540000, 380000];

export type StarrySkyProps = {
  /** Where the sky turns round, as % of the box. */
  pole?: { x: number; y: number };
  /** Same seed, same sky. Leave out for a new sky on every page load. */
  seed?: number;
  /** Speed-up for the slow turn: 1 is the real-sky pace of the original, 20 makes it easy to see. */
  speed?: number;
  /** Shooting stars on or off. */
  meteors?: boolean;
  /** Star colour (any CSS colour). */
  color?: string;
  /** The faint star trails circling the pole. */
  trails?: boolean;
  /** How many stars, as a multiple of the designed count. */
  density?: number;
  /** Shape of the bigger stars: "mixed" (original), "sparkle", "burst", "cross", "classic", "named" (the Morphing star outlines) or "dots". */
  variant?: SkyVariant;
  className?: string;
};

const VISIT_SEED = Math.floor(Math.random() * 0x7fffffff);

/** A decorative, animated night sky that fills its positioned parent. */
export function StarrySky({
  pole = { x: 50, y: 18 },
  seed = VISIT_SEED,
  speed = 1,
  meteors = true,
  color,
  trails = true,
  density: more = 1,
  variant = "mixed",
  className,
}: StarrySkyProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const hx = (pole.x / 100) * size.w;
  const hy = (pole.y / 100) * size.h;
  // Squares centred on the pole, big enough to cover the box at any angle.
  const R = Math.ceil(Math.hypot(Math.max(hx, size.w - hx), Math.max(hy, size.h - hy)) * 1.15);
  const density = Math.min(1, Math.max(0.45, (size.w * size.h) / (1440 * 820))) * more;

  const layers = useMemo(() => {
    const rand = seeded(seed);
    return LAYERS.map((layer) =>
      Array.from({ length: Math.round(layer.count * density) }, () => {
        const angle = rand() * Math.PI * 2;
        const dist = Math.sqrt(rand()) * R;
        const shape =
          rand() < layer.shaped ? skyShape(variant, rand, layer.big[0] + rand() * (layer.big[1] - layer.big[0])) : null;
        return {
          shape,
          x: R + Math.cos(angle) * dist,
          y: R + Math.sin(angle) * dist,
          r: layer.r[0] + rand() * (layer.r[1] - layer.r[0]),
          o: 0.25 + rand() * 0.55,
          twinkle: rand() < 0.24,
        };
      }),
    );
  }, [R, density, seed, variant]);

  const ready = size.w > 0;

  // The living sky: slow turn, twinkle, glints and shooting stars, paused while off screen.
  useEffect(() => {
    const el = ref.current;
    if (!el || !ready || prefersReducedMotion()) return;
    const q = <T extends Element = HTMLElement>(sel: string) => Array.from(el.querySelectorAll<T>(sel));
    let loops: JSAnimation[] = [];
    const scope = createScope({ root: el });
    scope.add(() => {
      loops = [
        ...q(".sky-turn").map((layer, i) =>
          animate(layer, { rotate: [0, 360], duration: (TURNS[i] ?? 600000) / speed, loop: true, ease: "linear" }),
        ),
        animate(q(".sky-star.is-twinkle"), {
          opacity: () => [utils.random(0.5, 0.9, 2), utils.random(0.05, 0.2, 2)],
          duration: () => utils.random(900, 3200),
          delay: () => utils.random(0, 2600),
          loop: true,
          alternate: true,
          ease: "inOutSine",
        }),
        // The shaped stars glint: a slow swell with a slight turn.
        animate(q(".sky-shape.is-twinkle"), {
          scale: () => [1, utils.random(0.35, 0.65, 2)],
          rotate: () => [0, utils.random(-45, 45)],
          duration: () => utils.random(1400, 3600),
          delay: () => utils.random(0, 2600),
          loop: true,
          alternate: true,
          ease: "inOutSine",
        }),
      ];
    });

    const meteor = el.querySelector<HTMLElement>(".sky-meteor");
    let flight: JSAnimation | null = null;
    let alive = true;
    let active = true;
    const shoot = (first = false) => {
      if (!alive || !meteor || !meteors) return;
      const x = utils.random(8, 70);
      const y = utils.random(4, 40);
      flight = animate(meteor, {
        left: [`${x}%`, `${x + utils.random(14, 26)}%`],
        top: [`${y}%`, `${y + utils.random(8, 18)}%`],
        opacity: [0, 1, 0],
        scaleX: [0.2, 1, 0.4],
        delay: first ? 1600 : utils.random(4200, 9500),
        duration: 900,
        ease: "inQuad",
        onBegin: () => {
          meteor.style.rotate = `${Math.atan2(0.55 * el.clientHeight, el.clientWidth)}rad`;
        },
        onComplete: () => shoot(),
      });
      if (!active) flight.pause();
    };
    shoot(true);

    const stop = watchActive(el, (on) => {
      active = on;
      for (const a of loops) on ? a.play() : a.pause();
      if (flight) on ? flight.play() : flight.pause();
    });

    // Pointer parallax: nearer layers move further.
    const fine = window.matchMedia("(pointer: fine)").matches;
    const depthLayers = q(".sky-layer").map((layer) => ({
      depth: Number(layer.dataset.depth),
      move: createAnimatable(layer, { x: 900, y: 900, ease: "outCubic" }),
    }));
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      for (const l of depthLayers) {
        l.move.x(-nx * l.depth * 2);
        l.move.y(-ny * l.depth * 2);
      }
    };
    if (fine) window.addEventListener("pointermove", onMove, { passive: true });

    return () => {
      alive = false;
      stop();
      window.removeEventListener("pointermove", onMove);
      flight?.revert();
      scope.revert();
    };
  }, [ready, layers, speed, meteors]);

  const box = { left: hx - R, top: hy - R, width: R * 2, height: R * 2 };

  return (
    <div
      ref={ref}
      className={`sky${className ? ` ${className}` : ""}`}
      aria-hidden="true"
      style={color ? ({ "--sky-star": color } as CSSProperties) : undefined}
    >
      {ready &&
        LAYERS.map((layer, i) => (
          <div key={layer.depth} className="sky-layer" data-depth={layer.depth}>
            <div className="sky-turn" style={box}>
              <svg width={R * 2} height={R * 2}>
                {i === 0 &&
                  trails &&
                  /* Star trails: faint arcs around the pole. */
                  [0.16, 0.3, 0.47, 0.66].map((f, k) => (
                    <circle
                      key={f}
                      className="sky-trail"
                      cx={R}
                      cy={R}
                      r={R * f}
                      transform={`rotate(${k * 83} ${R} ${R})`}
                    />
                  ))}
                {layers[i].map((s, k) => {
                  const cls = `sky-star${s.twinkle ? " is-twinkle" : ""}`;
                  return s.shape ? (
                    <g key={k} transform={`translate(${s.x} ${s.y})`}>
                      <path
                        className={`${cls} sky-shape${s.shape.filled ? "" : " is-line"}`}
                        d={s.shape.d}
                        opacity={s.o}
                      />
                    </g>
                  ) : (
                    <circle key={k} className={cls} cx={s.x} cy={s.y} r={s.r} opacity={s.o} />
                  );
                })}
              </svg>
            </div>
          </div>
        ))}
      <i className="sky-meteor" />
    </div>
  );
}
