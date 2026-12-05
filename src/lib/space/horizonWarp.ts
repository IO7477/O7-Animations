import { eases } from "animejs";

/* How a page bends as it falls into the event horizon: it spins, stretches along a turning */
/* axis, its edges are drawn inward into a twisted shape, and it shrinks to nothing.       */

/** Keyframes per page. The easing is built into them. */
const STEPS = 36;
/** Outline points per side of the screen: enough that the bent edges read as smooth curves. */
const SIDE = 56;

/** The page's outline at a given strength of pull (0 = the flat screen), as a clip path. */
function outline(w: number, h: number, pull: number, turn: number): string {
  const corners = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
  const reach = Math.hypot(w, h) / 2;
  const pinch = eases.inOutSine(Math.min(1, pull / 0.7));
  const points: string[] = [];
  corners.forEach(([ax, ay], side) => {
    const [bx, by] = corners[(side + 1) % 4];
    for (let j = 0; j < SIDE; j++) {
      const t = j / SIDE;
      const x = ax + (bx - ax) * t - w / 2;
      const y = ay + (by - ay) * t - h / 2;
      // 1 at a corner, 0 halfway along a side: the sides cave in first and the corners trail.
      const corner = Math.abs(2 * t - 1);
      // The sides bow inward in a deep curve; a ripple along each side adds a second, smaller bend.
      const ripple = Math.sin(t * Math.PI * 3) * (1 - corner) * 0.06;
      const r = Math.hypot(x, y) * (1 - pinch * (0.24 + 0.44 * (1 - corner * corner) + ripple));
      // Outer points lag behind the spin, so the edges sweep round into curved arms.
      const a = Math.atan2(y, x) - turn * pinch * 1.25 * (r / reach) ** 1.6;
      points.push(`${(w / 2 + r * Math.cos(a)).toFixed(1)}px ${(h / 2 + r * Math.sin(a)).toFixed(1)}px`);
    }
  });
  return `polygon(${points.join(",")})`;
}

/** Clamp to 0..1 and ease both ends. */
const smooth = (lo: number, hi: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - lo) / (hi - lo)));
  return x * x * (3 - 2 * x);
};

/**
 * How far into the hole the falling page is (0 flat, 1 swallowed) at time `t` (0..1). Seen from outside,
 * a falling object races in, then seems to freeze just short of the horizon, and only then is swallowed.
 */
export function infall(t: number): number {
  if (t < 0.45) return 0.8 * eases.outCubic(t / 0.45);
  if (t < 0.84) return 0.8 + 0.08 * eases.inOutSine((t - 0.45) / 0.39);
  return 0.88 + 0.12 * eases.inCubic((t - 0.84) / 0.16);
}

/** How hard the hole bends the falling page at time `t`: it keeps stretching while the page hangs at the edge. */
export function stretchAt(t: number): number {
  if (t < 0.45) return 0.55 * eases.outCubic(t / 0.45);
  if (t < 0.84) return 0.55 + 0.2 * eases.inOutSine((t - 0.45) / 0.39);
  return 0.75 + 0.25 * eases.inCubic((t - 0.84) / 0.16);
}

/**
 * Keyframes for one page picture. "in" takes the flat page down into the hole, slowing at the edge and
 * shifting dim and red as it hangs there; "out" brings a page back from it, still turning the same way.
 */
export function warpFrames(w: number, h: number, dir: 1 | -1, way: "in" | "out"): Keyframe[] {
  const turn = way === "in" ? dir : -dir;
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS;
    /** How far into the hole the page is: 0 flat, 1 swallowed. */
    const pull = way === "in" ? infall(t) : 1 - t;
    // Falling in, the page only shrinks to about half while it hangs at the edge (the hole's own bending
    // does the rest), then collapses as it is swallowed. Coming out, it grows straight back.
    const size =
      way === "in"
        ? t < 0.84
          ? 1 - 0.48 * (pull / 0.88) ** 1.3
          : 0.52 * (1 - eases.inCubic((t - 0.84) / 0.16)) + 0.001
        : Math.max(0.001, 1 - pull ** 2.4);
    const spin = turn * (way === "in" ? 110 : 160) * pull ** 2;
    const stretch = 0.3 * Math.sin(Math.PI * pull);
    const axis = turn * (35 + 150 * pull);
    // Redshift: light climbing out of the well loses energy, so the page dims and reddens.
    const red = way === "in" ? smooth(0.3, 0.92, t) : 0;
    return {
      transform: `rotate(${spin.toFixed(2)}deg) rotate(${axis.toFixed(2)}deg) scale(${(size * (1 + stretch)).toFixed(4)}, ${(size * (1 - stretch * 0.7)).toFixed(4)}) rotate(${(-axis).toFixed(2)}deg)`,
      clipPath: outline(w, h, pull, turn),
      filter: `brightness(${(1 - 0.3 * red).toFixed(3)}) sepia(${(0.9 * red).toFixed(3)}) saturate(${(1 + 2.6 * red).toFixed(3)}) hue-rotate(${(-38 * red).toFixed(1)}deg)`,
      opacity: pull < 0.9 ? 1 : Math.max(0, (1 - pull) * 10),
    };
  });
}

/* The hole bends the light of the page itself, in screen space, through an SVG filter on the pair of */
/* page pictures (see EventHorizon.tsx). Two displacement maps drive it:                            */
/*  - the pull: points near the hole show content from further out and further round, so the page  */
/*    is stretched into long strands toward the hole and wound around it (spaghettification);      */
/*  - the lens: a ring just outside the hole shows the far side of the page, flipped and curved,    */
/*    the way a black hole bends light from behind it into a ring.                                 */

/** Map resolution as a share of the screen. The filter stretches it back up smoothly. */
const MAP_SCALE = 0.25;

/** A displacement map. `reach` is its largest offset in px: a filter scale of `2 * reach` gives the full effect. */
export type ShiftMap = { href: string; reach: number };
export type LensMaps = { shift: ShiftMap; mask: string };

/** Fill a map from a field giving, for each screen point (from the centre), the point whose light it shows. */
function paint(w: number, h: number, field: (x: number, y: number) => [number, number, number]) {
  const mw = Math.max(8, Math.round(w * MAP_SCALE));
  const mh = Math.max(8, Math.round(h * MAP_SCALE));
  const dx = new Float32Array(mw * mh);
  const dy = new Float32Array(mw * mh);
  const alpha = new Float32Array(mw * mh);
  let reach = 1;
  for (let j = 0; j < mh; j++) {
    for (let i = 0; i < mw; i++) {
      const x = ((i + 0.5) / mw) * w - w / 2;
      const y = ((j + 0.5) / mh) * h - h / 2;
      const [qx, qy, a] = field(x, y);
      const k = j * mw + i;
      dx[k] = qx - x;
      dy[k] = qy - y;
      alpha[k] = a;
      reach = Math.max(reach, Math.abs(dx[k]), Math.abs(dy[k]));
    }
  }
  const draw = (fill: (data: Uint8ClampedArray, k: number) => void) => {
    const canvas = document.createElement("canvas");
    canvas.width = mw;
    canvas.height = mh;
    const ctx = canvas.getContext("2d")!;
    const img = ctx.createImageData(mw, mh);
    for (let k = 0; k < mw * mh; k++) fill(img.data, k);
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL("image/png");
  };
  const shift = draw((d, k) => {
    d[k * 4] = Math.round(127.5 + (dx[k] / reach) * 127.5);
    d[k * 4 + 1] = Math.round(127.5 + (dy[k] / reach) * 127.5);
    d[k * 4 + 2] = 128;
    d[k * 4 + 3] = 255;
  });
  const mask = draw((d, k) => {
    d[k * 4] = d[k * 4 + 1] = d[k * 4 + 2] = 255;
    d[k * 4 + 3] = Math.round(alpha[k] * 255);
  });
  return { shift: { href: shift, reach }, mask };
}

/** The pull of a hole of radius `hole` px, spinning with `turn`. */
export function pullMap(w: number, h: number, turn: 1 | -1, hole: number): ShiftMap {
  const R = Math.hypot(w, h) / 2;
  return paint(w, h, (x, y) => {
    const r = Math.max(1e-3, Math.hypot(x, y));
    const near = Math.exp(-Math.max(0, r - hole) / (1.8 * hole));
    // Show light from further out: stretched along the radius, squeezed across it.
    const from = r + 1.3 * hole * near;
    // Wound tighter close in, with a gentle swirl over the whole screen.
    const twist = -turn * (2.2 * Math.exp(-r / (3.2 * hole)) + 0.9 * (1 - Math.min(1, r / R)) ** 2);
    const a = Math.atan2(y, x) + twist;
    return [Math.cos(a) * from, Math.sin(a) * from, 1];
  }).shift;
}

/** The lensing ring around a hole of radius `hole` px: the far side of the page, flipped onto a ring. */
export function lensMaps(w: number, h: number, turn: 1 | -1, hole: number): LensMaps {
  const R = Math.hypot(w, h) / 2;
  const inner = hole * 1.0;
  const outer = hole * 1.85;
  const far = Math.min(0.42 * R, 4.2 * hole);
  return paint(w, h, (x, y) => {
    const r = Math.max(1e-3, Math.hypot(x, y));
    if (r < inner || r > outer) return [x, y, 0];
    const s = (r - inner) / (outer - inner);
    // Inner edge of the ring shows the far edge of the page; outer edge shows what lies just behind the hole.
    const from = far + (outer * 1.15 - far) * s ** 0.7;
    const a = Math.atan2(y, x) + Math.PI + turn * 0.5 * (1 - s);
    const fade = smooth(0, 0.14, s) * (1 - smooth(0.5, 1, s));
    return [Math.cos(a) * from, Math.sin(a) * from, fade];
  });
}
