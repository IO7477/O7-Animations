/* ------------------------------------------------------------------ */
/* Sky streaks: the Earth turning under the eye. Every point of light */
/* in the sky travels along an arc round the Earth's centre, the same */
/* way the pages do, and smears into a short dash while it moves fast */
/* (motion blur). Drawn on a canvas, stopping at the horizon (the top */
/* of .dawn-earth: 85% down, radius 1.6x the longer side).            */
/* ------------------------------------------------------------------ */

type Streak = { r: number; a: number; w: number; alpha: number; colour: string; depth: number };

const COUNT = 210;
/** The sunset palette (index.css): navy, violet, sea blue, rose, teal and a little gold. */
const TINTS = [
  "31, 42, 92",
  "107, 74, 154",
  "44, 90, 158",
  "168, 64, 95",
  "19, 107, 98",
  "91, 147, 211",
  "224, 168, 60",
];
/** How much of its own travel each dash shows at full speed: a camera shutter. */
const SHUTTER = 0.22;

/** A fixed, seeded spread, so the streaks look the same every time. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export function createSkyStreaks(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  let w = 0;
  let h = 0;
  let R = 0;
  let cx = 0;
  let cy = 0;
  let span = 0;
  let streaks: Streak[] = [];

  return {
    /** Get ready for a turn of `span` radians round the Earth's centre. */
    start(turn: number) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth || window.innerWidth;
      h = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      R = Math.max(w, h) * 1.6;
      cx = w / 2;
      cy = h * 0.85 + R;
      span = turn;
      const rand = seeded(7477);
      // The screen seen from the Earth's centre: the angles and radii a streak needs to cross it.
      const half = Math.atan2(w / 2, cy - 0) + span * 1.5;
      const far = Math.hypot(w / 2, cy);
      streaks = Array.from({ length: COUNT }, () => {
        const bright = rand();
        // Near streaks rush past, far ones drift: the parallax that makes the trip feel long.
        const depth = 0.5 + rand() * 1.1;
        return {
          depth,
          r: R + 6 + rand() * (far - R),
          // Upright is -90deg on the canvas; spread either side, wide enough that streaks keep entering.
          a: -Math.PI / 2 - half + rand() * half * 2,
          w: (bright > 0.9 ? 2.2 : bright > 0.55 ? 1.5 : 1) * depth,
          alpha: 0.45 + bright * 0.5,
          colour: TINTS[Math.floor(rand() * TINTS.length)],
        };
      });
      ctx.clearRect(0, 0, w, h);
    },
    /**
     * Draw one moment: `turned` (0 to 1) is how far the turn has gone, `speed` (0 to 1) how fast it is going now.
     * `dir` 1 turns clockwise, carrying everything to the right and over the right shoulder of the planet.
     */
    frame(turned: number, speed: number, dir: 1 | -1) {
      ctx.clearRect(0, 0, w, h);
      if (speed < 0.02) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.clip("evenodd");
      ctx.lineCap = "round";
      const moved = dir * span * turned;
      const reach = dir * span * SHUTTER * speed;
      for (const s of streaks) {
        const head = s.a + moved * s.depth;
        const tail = reach * s.depth;
        ctx.strokeStyle = `rgba(${s.colour}, ${(s.alpha * speed).toFixed(3)})`;
        ctx.lineWidth = s.w;
        ctx.beginPath();
        ctx.arc(cx, cy, s.r, head - tail, head, dir < 0);
        ctx.stroke();
      }
      ctx.restore();
    },
    clear() {
      ctx.clearRect(0, 0, w, h);
    },
  };
}
