import { useLayoutEffect, useRef, type ReactNode } from "react";
import { animate, onScroll, splitText, stagger } from "animejs";
import { MorphingStar, STAR_NAMES, StarrySky, prefersReducedMotion } from "../../lib";
import type { ShowcaseActions } from "../App";

type Demo = {
  id: string;
  title: string;
  what: string;
  tags: string[];
  stage?: ReactNode;
  controls: ReactNode;
  code: string;
};

const STAR_COLOURS = ["#ffd36b", "#ff9d4d", "#9fd0ff", "#d9809a", "#b6f0d8"];

export function SpacePage({ actions }: { actions: ShowcaseActions }) {
  const ref = useRef<HTMLElement>(null);
  const { sky, setSky, jump, turn, place, fallIn, warp } = actions;

  // Hero: the title's letters fall into place; the cards rise in as they scroll into view.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    const title = el.querySelector<HTMLElement>(".jb-hero-title")!;
    const split = splitText(title, { chars: true });
    const intro = [
      animate(split.chars, {
        opacity: [0, 1],
        translateY: ["0.6em", "0em"],
        rotateX: [-80, 0],
        filter: ["blur(8px)", "blur(0px)"],
        delay: stagger(70, { start: 250 }),
        duration: 1100,
        ease: "outExpo",
      }),
      animate(el.querySelectorAll(".jb-hero .jb-reveal"), {
        opacity: [0, 1],
        translateY: [18, 0],
        delay: stagger(110, { start: 650 }),
        duration: 900,
        ease: "outCubic",
      }),
    ];
    const cards = Array.from(el.querySelectorAll<HTMLElement>(".jb-card"));
    const reveals = cards.map((card) =>
      animate(card, {
        opacity: [0, 1],
        translateY: [40, 0],
        scale: [0.97, 1],
        duration: 900,
        ease: "outCubic",
        autoplay: onScroll({ enter: "bottom-=60 top" }),
      }),
    );
    return () => {
      for (const a of [...intro, ...reveals]) a.revert();
      split.revert();
    };
  }, []);

  const demos: Demo[] = [
    {
      id: "deep-space",
      title: "Deep Space",
      what: "Two depths of stars drifting at different speeds over a faint haze, so the sky has parallax without a single canvas. Pauses itself when off screen or in a hidden tab.",
      tags: ["CSS gradients", "anime.js loops"],
      controls: (
        <button type="button" className="jb-btn" onClick={() => setSky("dark")} disabled={sky === "dark"}>
          {sky === "dark" ? "Showing now" : "Show Deep Space"}
        </button>
      ),
      code: `import { SpaceBackdrop } from "o7-animations";

<div style={{ position: "fixed", inset: 0 }}>
  <SpaceBackdrop />
</div>`,
    },
    {
      id: "dawn-orbit",
      title: "Dawn Orbit",
      what: "Orbit at sunrise: the real Earth (Natural Earth coastlines on an orthographic globe) along the bottom, the Sun breaking over the limb, clouds drifting and stars fading out where the sky is bright. The sunrise plays when it mounts.",
      tags: ["Canvas", "d3-geo", "anime.js timeline"],
      controls: (
        <button type="button" className="jb-btn" onClick={() => setSky("dawn")} disabled={sky === "dawn"}>
          {sky === "dawn" ? "Showing now" : "Show Dawn Orbit"}
        </button>
      ),
      code: `import { DawnOrbitBackdrop, PH_CENTRE } from "o7-animations";

<div style={{ position: "fixed", inset: 0 }}>
  <DawnOrbitBackdrop place={PH_CENTRE} />
</div>`,
    },
    {
      id: "telescope",
      title: "Telescope jump",
      what: "The theme change. Dawn to Deep Space: an eyepiece closes in, the view pans up through the atmosphere's layers and jumps to hyperspeed into the stars. Deep Space to Dawn runs it back down to the horizon. Only the sky moves; the page's colours follow when it lands.",
      tags: ["anime.js timeline", "Canvas warp", "CSS masks"],
      controls: (
        <button type="button" className="jb-btn is-primary" onClick={jump}>
          {sky === "dark" ? "Jump down to Dawn" : "Jump up to Deep Space"}
        </button>
      ),
      code: `import { SkyStage, fadeThemeColours } from "o7-animations";

const [sky, setSky] = useState<"dark" | "dawn">("dark");

<SkyStage
  theme={sky}
  followers=".jb-follow" // boxes that follow the sky's colour mid-move
  onArrive={(t) => { fadeThemeColours(); document.documentElement.dataset.theme = t; }}
/>`,
    },
    {
      id: "earth-turn",
      title: "Earth turn",
      what: "The planet turns under the eye: the horizon stays put while the globe spins from the Philippines west to London (or back), and the sky smears into curved streaks while it moves fast. Switches to Dawn Orbit first if needed.",
      tags: ["Canvas", "Motion blur", "anime.js timeline"],
      controls: (
        <button type="button" className="jb-btn is-primary" onClick={turn}>
          {place === "home" ? "Turn west to London" : "Turn back to the Philippines"}
        </button>
      ),
      code: `import { turnEarth, WEST_CENTRE } from "o7-animations";

// With <DawnOrbitBackdrop /> mounted:
turnEarth(WEST_CENTRE, { dir: 1 });      // [lon, lat], spin direction
turnEarth([139.7, 35.7], { dir: -1 });   // anywhere: Tokyo`,
    },
    {
      id: "warp",
      title: "Warp field",
      what: "A hyperspeed run on one canvas. Points of light fly past the camera in 3D and each is drawn as a streak from where it was a moment ago, so the faster the jump, the longer the streaks.",
      tags: ["Canvas", "3D projection"],
      controls: (
        <button type="button" className="jb-btn is-primary" onClick={warp}>
          Engage warp
        </button>
      ),
      code: `import { playWarp } from "o7-animations";

// Any full-screen canvas:
await playWarp(canvas, { duration: 1800, heading: [0.5, 0.5] });`,
    },
    {
      id: "event-horizon",
      title: "Event horizon",
      what: "A page change through a black hole. The hole opens mid-screen and pulls the whole page in as one piece: spaghettified, wound round, lensed into a bright ring and redshifted, while time seems to slow at the edge. The next page spins back out.",
      tags: ["View Transitions", "SVG filters", "anime.js timeline"],
      controls: (
        <button type="button" className="jb-btn is-primary" onClick={fallIn}>
          Fall in
        </button>
      ),
      code: `import { EventHorizonOverlay, runEventHorizon } from "o7-animations";

<EventHorizonOverlay />  // once, anywhere

// Returns false where unsupported, so fall back to a plain update:
if (!runEventHorizon(() => setPage("next"), 1)) setPage("next");`,
    },
    {
      id: "starry-sky",
      title: "Starry sky",
      what: "A living night sky for any box: three depths of stars turning round a pole star with faint trails, twinkling dots, glinting shaped stars and the odd shooting star. Move the pointer for depth. Sped up 20x here so the turn shows.",
      tags: ["SVG", "anime.js animatable", "Seeded"],
      stage: (
        <div className="jb-stage">
          <StarrySky speed={20} />
        </div>
      ),
      controls: null,
      code: `import { StarrySky } from "o7-animations";

<div style={{ position: "relative", height: 320 }}>
  <StarrySky pole={{ x: 50, y: 18 }} speed={1} meteors />
</div>`,
    },
    {
      id: "morphing-stars",
      title: "Morphing stars",
      what: "Five hand-drawn stars whose outlines breathe between two forms. Both forms share one path structure, so anime.js tweens the outline and the tips stay sharp. Hover one: it springs a turn of one symmetry step and lands looking the same.",
      tags: ["SVG path morph", "Elastic ease"],
      stage: (
        <div className="jb-stage jb-stars-row">
          {STAR_NAMES.map((name, i) => (
            <figure key={name} className="jb-star">
              <MorphingStar name={name} size={96} color={STAR_COLOURS[i % STAR_COLOURS.length]} breath={2100 + i * 330} />
              <figcaption>{name}</figcaption>
            </figure>
          ))}
        </div>
      ),
      controls: null,
      code: `import { MorphingStar } from "o7-animations";

<MorphingStar name="POLARIS" size={120} color="#ffd36b" />`,
    },
  ];

  return (
    <article ref={ref} className="jb-space">
      <section className="jb-hero">
        <p className="jb-kicker jb-reveal">Page 01 · Space</p>
        <h1 className="jb-hero-title">Space</h1>
        <p className="jb-lede jb-reveal">
          Skies, jumps and black holes, built for the GENESIS site and pulled out into reusable pieces. Everything moves
          with anime.js. Try each one below: most of them play across the whole screen.
        </p>
        <p className="jb-hero-hint jb-reveal">Respects reduced motion: with it on, the scenes stay still.</p>
      </section>

      <section className="jb-grid" aria-label="Space animations">
        {demos.map((d, i) => (
          <div key={d.id} id={d.id} className={`jb-card jb-follow${d.stage ? " has-stage" : ""}`}>
            <div className="jb-card-head">
              <span className="jb-card-num">{String(i + 1).padStart(2, "0")}</span>
              <h2>{d.title}</h2>
            </div>
            {d.stage}
            <p className="jb-card-what">{d.what}</p>
            <ul className="jb-tags">
              {d.tags.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            {d.controls && <div className="jb-card-controls">{d.controls}</div>}
            <details className="jb-code">
              <summary>Usage</summary>
              <pre>
                <code>{d.code}</code>
              </pre>
            </details>
          </div>
        ))}
      </section>
    </article>
  );
}
