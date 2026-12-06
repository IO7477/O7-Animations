import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { animate, onScroll, splitText, stagger } from "animejs";
import {
  DawnOrbitBackdrop,
  HorizonBox,
  MorphingStar,
  PH_CENTRE,
  STAR_NAMES,
  SkyStage,
  SpaceBackdrop,
  StarrySky,
  WEST_CENTRE,
  playWarp,
  prefersReducedMotion,
  turnEarth,
  type SkyName,
} from "../../lib";

type DemoEntry = {
  id: string;
  title: string;
  what: string;
  tags: string[];
  stage: ReactNode;
  code: string;
};

const STAR_COLOURS = ["#ffd36b", "#ff9d4d", "#9fd0ff", "#d9809a", "#b6f0d8"];

/* ---------- One stage per demo: every effect plays inside its own box ---------- */

/** A demo's stage and controls; the card around it is drawn by the page. */
function Demo({ stage, controls }: { stage: ReactNode; controls?: ReactNode }) {
  return (
    <>
      {stage}
      {controls && <div className="jb-card-controls">{controls}</div>}
    </>
  );
}

function DawnDemo() {
  const [run, setRun] = useState(0);
  return (
    <Demo
      stage={
        <div className="jb-stage">
          <DawnOrbitBackdrop key={run} />
        </div>
      }
      controls={
        <button type="button" className="jb-btn" onClick={() => setRun((n) => n + 1)}>
          Replay the sunrise
        </button>
      }
    />
  );
}

function TelescopeDemo() {
  const [sky, setSky] = useState<SkyName>("dark");
  const [landed, setLanded] = useState<SkyName>("dark");
  return (
    <Demo
      stage={
        <div id="telescope-stage" className="jb-stage">
          <SkyStage contained theme={sky} followers="#telescope-stage .jb-mini" onArrive={setLanded} />
          <div className={`jb-mini jb-follow is-${landed}`}>
            <strong>{landed === "dark" ? "Deep Space" : "Dawn Orbit"}</strong>
            <span>This box follows the sky's colour mid-move.</span>
          </div>
        </div>
      }
      controls={
        <button
          type="button"
          className="jb-btn is-primary"
          onClick={() => setSky((s) => (s === "dark" ? "dawn" : "dark"))}
        >
          {sky === "dark" ? "Jump down to Dawn" : "Jump up to Deep Space"}
        </button>
      }
    />
  );
}

function EarthTurnDemo() {
  const stage = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<"home" | "west">("home");
  const turn = () => {
    const next = place === "home" ? "west" : "home";
    turnEarth(next === "west" ? WEST_CENTRE : PH_CENTRE, { dir: next === "west" ? 1 : -1, within: stage.current });
    setPlace(next);
  };
  return (
    <Demo
      stage={
        <div ref={stage} className="jb-stage">
          <DawnOrbitBackdrop />
        </div>
      }
      controls={
        <button type="button" className="jb-btn is-primary" onClick={turn}>
          {place === "home" ? "Turn west to London" : "Turn back to the Philippines"}
        </button>
      }
    />
  );
}

function WarpDemo() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engage = () => {
    if (canvas.current && !prefersReducedMotion()) void playWarp(canvas.current, { duration: 1800 });
  };
  return (
    <Demo
      stage={
        <div className="jb-stage">
          <SpaceBackdrop />
          <canvas ref={canvas} className="jb-stage-warp" aria-hidden="true" />
        </div>
      }
      controls={
        <button type="button" className="jb-btn is-primary" onClick={engage}>
          Engage warp
        </button>
      }
    />
  );
}

function HorizonDemo() {
  const [side, setSide] = useState<"here" | "beyond">("here");
  return (
    <Demo
      stage={
        <HorizonBox view={side} dir={side === "beyond" ? 1 : -1} className="jb-stage">
          {side === "here" ? (
            <div className="jb-mock is-here">
              <p className="jb-kicker">A page in a box</p>
              <h3>Everything in here is about to fall in.</h3>
              <p>Text, cards and colour all go together, as one piece: stretched, wound round and lensed into a ring.</p>
              <div className="jb-mock-row">
                <span />
                <span />
                <span />
              </div>
            </div>
          ) : (
            <div className="jb-mock is-beyond">
              <p className="jb-kicker">Past the event horizon</p>
              <h3>Nothing escapes. Except this page.</h3>
              <p>It spun out the other side. Cross back and the spin runs the other way.</p>
            </div>
          )}
        </HorizonBox>
      }
      controls={
        <button
          type="button"
          className="jb-btn is-primary"
          onClick={() => setSide((s) => (s === "here" ? "beyond" : "here"))}
        >
          {side === "here" ? "Fall in" : "Climb back out"}
        </button>
      }
    />
  );
}

export function SpacePage() {
  const ref = useRef<HTMLElement>(null);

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
    const reveals = Array.from(el.querySelectorAll<HTMLElement>(".jb-card")).map((card) =>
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

  const demos: DemoEntry[] = [
    {
      id: "deep-space",
      title: "Deep Space",
      what: "Two depths of stars drifting at different speeds over a faint haze, so the sky has parallax without a single canvas. Pauses itself when off screen or in a hidden tab.",
      tags: ["CSS gradients", "anime.js loops"],
      stage: (
        <div className="jb-stage">
          <SpaceBackdrop />
        </div>
      ),
      code: `import { SpaceBackdrop } from "o7-animations";

<div style={{ position: "relative", height: 320, overflow: "hidden" }}>
  <SpaceBackdrop />
</div>`,
    },
    {
      id: "dawn-orbit",
      title: "Dawn Orbit",
      what: "Orbit at sunrise: the real Earth (Natural Earth coastlines on an orthographic globe) along the bottom, the Sun breaking over the limb, clouds drifting and stars fading out where the sky is bright. The sunrise plays when it mounts.",
      tags: ["Canvas", "d3-geo", "anime.js timeline"],
      stage: <DawnDemo />,
      code: `import { DawnOrbitBackdrop, PH_CENTRE } from "o7-animations";

<div style={{ position: "relative", height: 320, overflow: "hidden" }}>
  <DawnOrbitBackdrop place={PH_CENTRE} />
</div>`,
    },
    {
      id: "telescope",
      title: "Telescope jump",
      what: "The theme change. Dawn to Deep Space: an eyepiece closes in, the view pans up through the atmosphere's layers and jumps to hyperspeed into the stars. Deep Space to Dawn runs it back down to the horizon. Boxes you name follow the sky's colour while it moves.",
      tags: ["anime.js timeline", "Canvas warp", "CSS masks"],
      stage: <TelescopeDemo />,
      code: `import { SkyStage } from "o7-animations";

const [sky, setSky] = useState<"dark" | "dawn">("dark");

<div style={{ position: "relative", height: 320 }}>
  <SkyStage contained theme={sky} followers=".my-card" onArrive={(t) => console.log("landed", t)} />
</div>
// Leave out \`contained\` for a fixed, full-screen sky behind the page.`,
    },
    {
      id: "earth-turn",
      title: "Earth turn",
      what: "The planet turns under the eye: the horizon stays put while the globe spins from the Philippines west to London (or back), and the sky smears into curved streaks while it moves fast.",
      tags: ["Canvas", "Motion blur", "anime.js timeline"],
      stage: <EarthTurnDemo />,
      code: `import { turnEarth, WEST_CENTRE } from "o7-animations";

// With <DawnOrbitBackdrop /> inside \`box\`:
turnEarth(WEST_CENTRE, { dir: 1, within: box });     // [lon, lat]
turnEarth([139.7, 35.7], { dir: -1, within: box });  // anywhere: Tokyo`,
    },
    {
      id: "warp",
      title: "Warp field",
      what: "A hyperspeed run on one canvas. Points of light fly past the camera in 3D and each is drawn as a streak from where it was a moment ago, so the faster the jump, the longer the streaks.",
      tags: ["Canvas", "3D projection"],
      stage: <WarpDemo />,
      code: `import { playWarp } from "o7-animations";

// Any canvas: it sizes itself to its box.
await playWarp(canvas, { duration: 1800, heading: [0.5, 0.5] });`,
    },
    {
      id: "event-horizon",
      title: "Event horizon",
      what: "A view change through a black hole. The hole opens in the middle and pulls everything in as one piece: spaghettified, wound round, lensed into a bright ring and redshifted, while time seems to slow at the edge. The next view spins back out.",
      tags: ["SVG filters", "Web Animations", "anime.js timeline"],
      stage: <HorizonDemo />,
      code: `import { HorizonBox } from "o7-animations";

<HorizonBox view={page} dir={1} className="my-box">
  {page === "a" ? <PageA /> : <PageB />}
</HorizonBox>
// Whole-page version: <EventHorizonOverlay /> + runEventHorizon(update, dir)`,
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
              <MorphingStar
                name={name}
                size={96}
                color={STAR_COLOURS[i % STAR_COLOURS.length]}
                breath={2100 + i * 330}
              />
              <figcaption>{name}</figcaption>
            </figure>
          ))}
        </div>
      ),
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
          with anime.js, and each one plays in its own box below.
        </p>
        <p className="jb-hero-hint jb-reveal">Respects reduced motion: with it on, the scenes stay still.</p>
      </section>

      <section className="jb-grid" aria-label="Space animations">
        {demos.map((d, i) => (
          <div key={d.id} id={d.id} className="jb-card">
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
