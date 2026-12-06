/**
 * Star outlines, all centred on 0,0 inside the 120 x 120 star viewBox.
 *
 * Each function has its own shape. Every shape comes as a `rest` and an `alt` path with the same command
 * structure, so anime.js can tween the `d` attribute between them and the tips stay sharp.
 */

type Pt = [number, number];

const n = (v: number) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
const p = ([x, y]: Pt) => `${n(x)} ${n(y)}`;
/** Point at an angle (degrees, clockwise from straight up) and radius. */
const at = (deg: number, r: number): Pt => {
  const a = (deg * Math.PI) / 180;
  return [Math.sin(a) * r, -Math.cos(a) * r];
};

/* POLARIS: four long needles, four shorter ones on the diagonals. */
function polaris(R: number, diagonal: number, waist: number) {
  const tip = diagonal * Math.SQRT1_2;
  /* Control point for one flank of a diagonal needle: halfway along it, drawn slightly in toward the needle. */
  const flank = (x: number, y: number, inward: number): Pt => [(x + tip) / 2 + inward, (y - tip) / 2 + inward];
  const unit: Pt[] = [
    [0.017, -0.71],
    [0.054, -0.385],
    [waist, -0.218],
    flank(waist, -0.218, 0.014),
    [tip, -tip],
    flank(0.218, -waist, -0.014),
    [0.218, -waist],
    [0.385, -0.054],
    [0.71, -0.017],
    [1, 0],
  ];
  let d = `M0 ${n(-R)}`;
  for (let q = 0; q < 4; q++) {
    const [c1, c2, a, c3, point, c4, b, c5, c6, end] = unit.map(([x, y]): Pt => {
      for (let k = 0; k < q; k++) [x, y] = [-y, x];
      return [x * R, y * R];
    });
    d += `C${p(c1)} ${p(c2)} ${p(a)}Q${p(c3)} ${p(point)}Q${p(c4)} ${p(b)}C${p(c5)} ${p(c6)} ${p(end)}`;
  }
  return `${d}Z`;
}

/* SOL: a sunburst of twelve needles, long and short in turn. */
function sunburst(R: number, even: number, odd: number) {
  let d = `M${p(at(0, R * even))}`;
  for (let i = 0; i < 12; i++) {
    const a = i * 30;
    const next = R * (i % 2 ? even : odd);
    d += `Q${p(at(a + 10, R * 0.31))} ${p(at(a + 15, R * 0.27))}Q${p(at(a + 20, R * 0.31))} ${p(at(a + 30, next))}`;
  }
  return `${d}Z`;
}

/* AERIS: five blades swept the same way, like wind turning. */
function windblades(R: number, sweep: number) {
  let d = `M${p(at(-36, R * 0.25))}`;
  for (let i = 0; i < 5; i++) {
    const a = i * 72;
    d += `Q${p(at(a - 16, R * 0.62))} ${p(at(a + sweep, R))}Q${p(at(a + sweep * 0.25, R * 0.5))} ${p(at(a + 36, R * 0.25))}`;
  }
  return `${d}Z`;
}

/* AQUARIUS: six soft points with a droplet between each pair. */
function droplets(R: number, waist: number, drop: number, reach: number) {
  let d = `M0 ${n(-R)}`;
  for (let i = 0; i < 6; i++) {
    const a = i * 60;
    d += `C${p(at(a + 4, R * 0.62))} ${p(at(a + 14, R * waist))} ${p(at(a + 30, R * waist))}`;
    d += `C${p(at(a + 46, R * waist))} ${p(at(a + 56, R * 0.62))} ${p(at(a + 60, R))}`;
  }
  d += "Z";
  const r = R * drop;
  for (let i = 0; i < 6; i++) {
    const [x, y] = at(i * 60 + 30, R * reach);
    d += `M${p([x - r, y])}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0Z`;
  }
  return d;
}

/* ANTARES: a diagonal star, open in the middle, with a watching point at its centre. Needs fill-rule evenodd. */
function sentinel(R: number, hole: number, pupil: number) {
  const ring = (r: number, waist: number) => {
    let d = `M${p(at(45, r))}`;
    for (let i = 0; i < 4; i++) {
      const a = 45 + i * 90;
      d += `Q${p(at(a + 45, r * waist))} ${p(at(a + 90, r))}`;
    }
    return `${d}Z`;
  };
  const q = R * pupil;
  return (
    ring(R, 0.26) +
    ring(R * hole, 0.34) +
    `M${n(-q)} 0a${n(q)} ${n(q)} 0 1 0 ${n(q * 2)} 0a${n(q)} ${n(q)} 0 1 0 ${n(-q * 2)} 0Z`
  );
}

/* A concave star: `points` tips (every other one cut to `short` when the count is even), pinched to `waist`. */
function concave(R: number, points: number, waist: number, short = 1, tilt = 0) {
  const step = 360 / points;
  const reach = (i: number) => R * (i % 2 ? short : 1);
  let d = `M${p(at(tilt, reach(0)))}`;
  for (let i = 0; i < points; i++) {
    const a = tilt + i * step;
    d += `Q${p(at(a + step / 2, R * waist))} ${p(at(a + step, reach((i + 1) % points)))}`;
  }
  return `${d}Z`;
}

/* RIGEL: the classic straight-edged star. */
function pointed(R: number, points: number, inner: number) {
  const step = 360 / points;
  let d = `M${p(at(0, R))}`;
  for (let i = 0; i < points; i++) {
    const a = i * step;
    d += `L${p(at(a + step / 2, R * inner))}L${p(at(a + step, R))}`;
  }
  return `${d}Z`;
}

/* VEGA: a compass rose, four long points over four short ones, with a ring cut through the middle. */
function compass(R: number, waist: number, short: number, ring: number) {
  const q = R * ring;
  return (
    concave(R, 8, waist, short) +
    `M${n(-q)} 0a${n(q)} ${n(q)} 0 1 0 ${n(q * 2)} 0a${n(q)} ${n(q)} 0 1 0 ${n(-q * 2)} 0Z`
  );
}

export type StarShape = {
  rest: string;
  alt: string;
  /** Radius of the dashed focus ring. */
  orbit: number;
  /** Degrees of one symmetry step; hover turns the star by this much, so it lands looking the same. */
  spin: number;
};

export const STAR_SHAPES: Record<string, StarShape> = {
  POLARIS: { rest: polaris(48, 0.73, 0.127), alt: polaris(48, 0.86, 0.112), orbit: 44, spin: 90 },
  SOL: { rest: sunburst(42, 1, 0.66), alt: sunburst(42, 0.8, 0.92), orbit: 35, spin: 60 },
  AERIS: { rest: windblades(43, 22), alt: windblades(43, 34), orbit: 36, spin: 72 },
  AQUARIUS: { rest: droplets(41, 0.34, 0.085, 0.68), alt: droplets(41, 0.41, 0.06, 0.82), orbit: 36, spin: 60 },
  ANTARES: { rest: sentinel(45, 0.55, 0.13), alt: sentinel(45, 0.62, 0.19), orbit: 35, spin: 90 },
  VEGA: { rest: compass(48, 0.17, 0.55, 0.12), alt: compass(46, 0.22, 0.72, 0.16), orbit: 40, spin: 90 },
  SIRIUS: { rest: concave(48, 6, 0.13, 0.6), alt: concave(45, 6, 0.19, 0.82), orbit: 38, spin: 120 },
  NOVA: { rest: concave(50, 4, 0.07), alt: concave(42, 4, 0.17), orbit: 40, spin: 90 },
  RIGEL: { rest: pointed(46, 5, 0.4), alt: pointed(42, 5, 0.52), orbit: 38, spin: 72 },
};

/** Shapes with a hole cut through them, drawn with fill-rule evenodd. */
export const EVENODD = new Set(["ANTARES", "VEGA"]);

/** A function added later still gets a star until it is given a shape of its own. */
export const shapeFor = (id: string): StarShape => STAR_SHAPES[id] ?? STAR_SHAPES.POLARIS;

/** A small concave four-point star, used for the waypoints along each link. */
export function sparkle(r: number): string {
  let d = `M${p(at(0, r))}`;
  for (let i = 0; i < 4; i++) d += `Q${p(at(i * 90 + 45, r * 0.18))} ${p(at(i * 90 + 90, r))}`;
  return `${d}Z`;
}

export type SkyShape = { d: string; filled: boolean };

/**
 * A small background star built from random parameters, so no two are alike: concave sparkles (solid or
 * outlined) with three to eight points, or bursts of fine lines.
 */
export function randomSkyShape(rand: () => number, r: number): SkyShape {
  const tilt = rand() < 0.55 ? 0 : rand() * 90;
  const kind = rand();

  if (kind < 0.22) {
    const rays = 3 + Math.floor(rand() * 4);
    let d = "";
    for (let i = 0; i < rays; i++) {
      const a = tilt + (i * 180) / rays;
      const len = i % 2 ? r * (0.4 + rand() * 0.4) : r;
      d += `M${p(at(a, len))}L${p(at(a + 180, len))}`;
    }
    return { d, filled: false };
  }

  const points = [4, 4, 4, 5, 6, 8][Math.floor(rand() * 6)];
  const step = 360 / points;
  const waist = 0.12 + rand() * 0.2;
  const short = points % 2 === 0 && rand() < 0.5 ? 0.4 + rand() * 0.3 : 1;
  const narrow = points === 4 ? 0.62 + rand() * 0.38 : 1; // squeezes some four-point stars sideways
  const reach = (i: number) => r * (i % 2 ? short : 1) * (points === 4 && i % 2 ? narrow : 1);
  let d = `M${p(at(tilt, reach(0)))}`;
  for (let i = 0; i < points; i++) {
    const a = tilt + i * step;
    d += `Q${p(at(a + step / 2, r * waist))} ${p(at(a + step, reach((i + 1) % points)))}`;
  }
  return { d: `${d}Z`, filled: kind < 0.86 };
}

/** Which shapes a StarrySky draws for its bigger stars. */
export type SkyVariant = "mixed" | "sparkle" | "burst" | "cross" | "classic" | "named" | "dots";
export const SKY_VARIANTS: SkyVariant[] = ["mixed", "sparkle", "burst", "cross", "classic", "named", "dots"];

const NAMED_AT: ((r: number) => string)[] = [
  (r) => polaris(r, 0.73, 0.127),
  (r) => sunburst(r, 1, 0.66),
  (r) => windblades(r, 22),
  (r) => concave(r, 6, 0.13, 0.6),
  (r) => concave(r, 8, 0.17, 0.55),
  (r) => pointed(r, 5, 0.4),
];

/** A background star of one variant; "mixed" is the original random blend. Returns null for "dots". */
export function skyShape(variant: SkyVariant, rand: () => number, r: number): SkyShape | null {
  const tilt = rand() < 0.6 ? 0 : rand() * 90;
  switch (variant) {
    case "dots":
      return null;
    case "sparkle":
      return { d: concave(r, 4, 0.1 + rand() * 0.12, 1, tilt), filled: true };
    case "burst": {
      const rays = 3 + Math.floor(rand() * 4);
      let d = "";
      for (let i = 0; i < rays; i++) {
        const a = tilt + (i * 180) / rays;
        const len = i % 2 ? r * (0.4 + rand() * 0.4) : r;
        d += `M${p(at(a, len))}L${p(at(a + 180, len))}`;
      }
      return { d, filled: false };
    }
    case "cross": {
      /* A lens flare: a long upright spike, a shorter level one and a tiny core. */
      const c = r * 0.16;
      const d =
        `M0 ${n(-r)}L0 ${n(r)}M${n(-r * 0.62)} 0L${n(r * 0.62)} 0` +
        `M${n(-c)} 0a${n(c)} ${n(c)} 0 1 0 ${n(c * 2)} 0a${n(c)} ${n(c)} 0 1 0 ${n(-c * 2)} 0`;
      return { d, filled: false };
    }
    case "classic":
      return { d: pointed(r, 5, 0.42), filled: rand() < 0.8 };
    case "named":
      return { d: NAMED_AT[Math.floor(rand() * NAMED_AT.length)](r), filled: true };
    default:
      return randomSkyShape(rand, r);
  }
}
