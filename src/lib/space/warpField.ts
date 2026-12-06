import { animate } from "animejs";

/* ------------------------------------------------------------------ */
/* Warp field: the jump between Earth's atmosphere and deep space,    */
/* drawn like a sci-fi hyperspeed run. Points of light are placed in  */
/* 3D in front of the camera and fly past it; each is drawn as a      */
/* streak from where it was a moment ago to where it is now, so the   */
/* faster the jump, the longer the streaks. That stretch is the       */
/* motion blur, and it costs one canvas line per star per frame.      */
/* The caller drives `speed` (0..1) and `glow` (0..1) on its own      */
/* timeline; this only draws.                                         */
/* ------------------------------------------------------------------ */

const STARS = 260;
/** Depth range of the field, in units of the screen's half-diagonal. */
const NEAR = 0.04;
const FAR = 1.6;
/** How far the field moves per second at full speed, in the same units. */
const TOP_SPEED = 2.6;
/** Streak length per unit of speed, in seconds of travel. */
const SHUTTER = 0.09;

type Star = { x: number; y: number; z: number; tint: number };
const TINTS = ["255,255,255", "214,232,255", "255,238,214", "188,214,255"];

export type Warp = {
  /** Size the canvas to its box and scatter a fresh field, flying toward the point (vx, vy) (fractions of the screen). */
  start: (vx?: number, vy?: number) => void;
  /** Advance by `dt` seconds at `speed` (0..1) and draw at `glow` (0..1). */
  frame: (speed: number, glow: number, dt: number) => void;
  /** Clear the canvas. */
  stop: () => void;
};

export type WarpOptions = {
  /** Points of light in the field (260 as designed). */
  stars?: number;
  /** Top speed through the field, in screen half-diagonals per second (2.6 as designed). */
  topSpeed?: number;
  /** Star colours as hex, such as ["#ffffff", "#bcd6ff"]. Leave out for the designed white, blue and warm mix. */
  colors?: string[];
  /** Streak length: how long the camera's shutter stays open (0.09 as designed). */
  shutter?: number;
};

/** "#rrggbb" or "#rgb" to "r,g,b". */
const rgbOf = (hex: string) => {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h.slice(0, 6);
  const n = parseInt(full, 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
};

export function createWarp(
  canvas: HTMLCanvasElement,
  { stars: count = STARS, topSpeed = TOP_SPEED, colors, shutter = SHUTTER }: WarpOptions = {},
): Warp {
  const tints = colors?.length ? colors.map(rgbOf) : TINTS;
  const ctx = canvas.getContext("2d", { alpha: true })!;
  let stars: Star[] = [];
  let w = 0;
  let h = 0;
  let reach = 1;
  let vpx = 0;
  let vpy = 0;
  let seed = 7477;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const place = (s: Star, z: number) => {
    // Spread across a disc that is wider than the screen, so streaks reach every edge.
    const a = rand() * Math.PI * 2;
    // Wide enough to fill the screen even when the vanishing point sits at an edge.
    const r = 0.08 + Math.sqrt(rand()) * 2;
    s.x = Math.cos(a) * r;
    s.y = Math.sin(a) * r;
    s.z = z;
    s.tint = Math.floor(rand() * tints.length);
  };

  const start = (vx = 0.5, vy = 0.5) => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = canvas.clientWidth || window.innerWidth;
    h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    reach = Math.hypot(w, h) / 2;
    vpx = w * vx;
    vpy = h * vy;
    // The streaks pour out of the vanishing point, so the canvas is clear right at it.
    canvas.style.setProperty(
      "mask-image",
      `radial-gradient(circle at ${(vx * 100).toFixed(1)}% ${(vy * 100).toFixed(1)}%, transparent 3%, #000 24%)`,
    );
    seed = 7477;
    stars = Array.from({ length: count }, () => {
      const s = { x: 0, y: 0, z: 0, tint: 0 };
      place(s, NEAR + rand() * (FAR - NEAR));
      return s;
    });
    ctx.clearRect(0, 0, w, h);
  };

  const frame = (speed: number, glow: number, dt: number) => {
    ctx.clearRect(0, 0, w, h);
    if (glow <= 0.002) return;
    const step = speed * topSpeed * Math.min(dt, 0.05);
    const trail = Math.max(0.004, speed * topSpeed * shutter);
    const cx = vpx;
    const cy = vpy;
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (const s of stars) {
      s.z -= step;
      if (s.z <= NEAR) place(s, FAR - rand() * 0.2);
      const z0 = s.z + trail;
      const x1 = cx + (s.x / s.z) * reach * 0.35;
      const y1 = cy + (s.y / s.z) * reach * 0.35;
      const x0 = cx + (s.x / z0) * reach * 0.35;
      const y0 = cy + (s.y / z0) * reach * 0.35;
      // Nearer stars are brighter and thicker; the far ones fade in from nothing.
      const near = 1 - s.z / FAR;
      const alpha = glow * Math.min(1, near * 1.6) * 0.9;
      if (alpha < 0.01) continue;
      ctx.strokeStyle = `rgba(${tints[s.tint]},${alpha.toFixed(3)})`;
      ctx.lineWidth = 0.6 + near * 2.2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  };

  const stop = () => {
    ctx.clearRect(0, 0, w, h);
  };

  return { start, frame, stop };
}

/**
 * Play one hyperspeed jump on `canvas` with anime.js: the field speeds up to a peak and slows again, its streaks
 * stretching with the speed. `heading` is where the jump is going, as fractions of the screen (0.5, 0.5 is dead ahead).
 * Returns the anime.js animation, so it can be paused, reversed or awaited (`.then()`).
 */
export function playWarp(
  canvas: HTMLCanvasElement,
  {
    duration = 1600,
    heading = [0.5, 0.5] as [number, number],
    ...field
  }: { duration?: number; heading?: [number, number] } & WarpOptions = {},
) {
  const warp = createWarp(canvas, field);
  warp.start(heading[0], heading[1]);
  const clock = { t: 0 };
  let last = performance.now();
  return animate(clock, {
    t: [0, 1],
    duration,
    ease: "linear",
    onUpdate: () => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      const t = clock.t;
      // Speed builds slowly, peaks just past the middle, and drops away; the glow fades in and out round it.
      const speed = Math.sin(Math.PI * Math.min(1, t ** 0.85)) ** 1.6;
      const glow = Math.min(1, t / 0.2, (1 - t) / 0.3);
      warp.frame(speed, Math.max(0, glow), dt);
    },
    onComplete: () => warp.stop(),
  });
}
