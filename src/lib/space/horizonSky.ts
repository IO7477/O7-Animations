/* Lensed sky for the event horizon: stars around the hole are bent by it. A star's light reaches us */
/* on two paths, so it shows twice: pushed outward and smeared into an arc, and faintly on the far  */
/* side. As the hole grows, the stars near it pile up into a ring.                                  */

const SVG_NS = "http://www.w3.org/2000/svg";

export type Sky = {
  /** Bend the stars for a lens of Einstein radius `ring` around a hole of radius `hole`, wound by `spin` radians. */
  draw: (ring: number, hole: number, spin: number) => void;
};

/** Fill `layer` with stars scattered over the screen (deterministic, so every crossing looks designed). */
export function buildSky(layer: SVGGElement, w: number, h: number): Sky {
  layer.replaceChildren();
  const reach = Math.hypot(w, h) / 2;
  const stars: { b: number; a: number; size: number; main: SVGEllipseElement; echo: SVGEllipseElement }[] = [];
  const count = Math.round(Math.min(110, (w * h) / 13000));
  for (let i = 0; i < count; i++) {
    // Spread evenly over the screen; the lens itself gathers them into arcs near the hole.
    const b = reach * (0.04 + 0.96 * Math.sqrt((i * 0.618034) % 1));
    const a = (i * 2.399963) % (Math.PI * 2);
    const size = 0.6 + ((i * 7) % 5) * 0.28;
    const make = (cls: string) => {
      const e = document.createElementNS(SVG_NS, "ellipse");
      e.setAttribute("class", cls);
      layer.appendChild(e);
      return e;
    };
    stars.push({ b, a, size, main: make(`hz-star${i % 5 === 0 ? " is-warm" : ""}`), echo: make("hz-star is-echo") });
  }
  const draw = (ring: number, hole: number, spin: number) => {
    const e2 = 4 * ring * ring;
    for (const s of stars) {
      // Stars near the hole are dragged round with it.
      const a = s.a + spin * Math.exp(-s.b / (reach * 0.35));
      const root = Math.sqrt(s.b * s.b + e2);
      const far = (s.b + root) / 2;
      const near = (root - s.b) / 2;
      // The outer image is stretched round the hole by how far the lens moved it.
      const smear = Math.min(14, far / s.b);
      place(s.main, far, a, s.size * smear, s.size, 1);
      place(
        s.echo,
        near,
        a + Math.PI,
        s.size * Math.min(6, near / Math.max(1, s.b)),
        s.size * 0.8,
        near > hole * 1.04 ? 0.6 : 0,
      );
    }
  };
  return { draw };
}

function place(e: SVGEllipseElement, r: number, a: number, along: number, across: number, alpha: number) {
  const x = r * Math.cos(a);
  const y = r * Math.sin(a);
  e.setAttribute("cx", x.toFixed(1));
  e.setAttribute("cy", y.toFixed(1));
  e.setAttribute("rx", across.toFixed(2));
  e.setAttribute("ry", along.toFixed(2));
  e.setAttribute("transform", `rotate(${((a * 180) / Math.PI).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})`);
  e.setAttribute("opacity", alpha.toFixed(2));
}
