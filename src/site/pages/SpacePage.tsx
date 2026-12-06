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
  playWarp,
  prefersReducedMotion,
  turnEarth,
  type LonLat,
  type SkyName,
} from "../../lib";
import { Usage, useKnobs, type Knob } from "../Usage";

/* Every demo plays inside its own box, with sliders for its settings and the code to port it with those settings. */

type Copy = { what: string; tags: string[] };

const secs = (v: number) => `${v} s`;
const times = (v: number) => `${v}x`;
const pct = (v: number) => `${v}%`;
const ms = (s: number) => Math.round(s * 1000);

/** Everything below a card's title: the stage, its buttons, the write-up and the settings. */
function Body({
  stage,
  controls,
  copy,
  usage,
}: {
  stage: ReactNode;
  controls?: ReactNode;
  copy: Copy;
  usage: ReactNode;
}) {
  return (
    <>
      {stage}
      {controls && <div className="jb-card-controls">{controls}</div>}
      <p className="jb-card-what">{copy.what}</p>
      <ul className="jb-tags">
        {copy.tags.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      {usage}
    </>
  );
}

/* ---------- 01 Deep Space ---------- */

const DEEP_KNOBS: Knob[] = [
  { key: "far", label: "Far stars drift", min: 20, max: 400, step: 5, initial: 160, show: secs },
  { key: "near", label: "Near stars drift", min: 10, max: 240, step: 5, initial: 90, show: secs },
  { key: "twinkle", label: "Shimmer", min: 0.5, max: 10, step: 0.1, initial: 3.8, show: secs },
];

function DeepSpaceDemo({ copy }: { copy: Copy }) {
  const k = useKnobs(DEEP_KNOBS);
  const v = k.values;
  const props = { farDuration: ms(v.far), nearDuration: ms(v.near), twinkle: ms(v.twinkle) };
  return (
    <Body
      copy={copy}
      stage={
        <div className="jb-stage">
          <SpaceBackdrop {...props} />
        </div>
      }
      usage={
        <Usage
          knobs={DEEP_KNOBS}
          {...k}
          code={`import { SpaceBackdrop } from "o7-animations";
import "o7-animations/space.css";

<div style={{ position: "relative", height: 320, overflow: "hidden" }}>
  <SpaceBackdrop
    farDuration={${props.farDuration}}
    nearDuration={${props.nearDuration}}
    twinkle={${props.twinkle}}
  />
</div>`}
        />
      }
    />
  );
}

/* ---------- 02 Dawn Orbit ---------- */

const DAWN_KNOBS: Knob[] = [
  { key: "clouds", label: "Cloud pass", min: 10, max: 240, step: 5, initial: 90, show: secs },
  { key: "sun", label: "Sun pulse", min: 1, max: 12, step: 0.1, initial: 4.2, show: secs },
  { key: "twinkle", label: "Star twinkle", min: 0.5, max: 8, step: 0.1, initial: 2.6, show: secs },
];

function DawnDemo({ copy }: { copy: Copy }) {
  const [run, setRun] = useState(0);
  const k = useKnobs(DAWN_KNOBS);
  const v = k.values;
  const props = { cloudPeriod: ms(v.clouds), sunPulse: ms(v.sun), twinkle: ms(v.twinkle) };
  return (
    <Body
      copy={copy}
      stage={
        <div className="jb-stage">
          <DawnOrbitBackdrop key={run} {...props} />
        </div>
      }
      controls={
        <button type="button" className="jb-btn" onClick={() => setRun((n) => n + 1)}>
          Replay the sunrise
        </button>
      }
      usage={
        <Usage
          knobs={DAWN_KNOBS}
          {...k}
          code={`import { DawnOrbitBackdrop, PH_CENTRE } from "o7-animations";
import "o7-animations/space.css";

<div style={{ position: "relative", height: 320, overflow: "hidden" }}>
  <DawnOrbitBackdrop
    place={PH_CENTRE}
    cloudPeriod={${props.cloudPeriod}}
    sunPulse={${props.sunPulse}}
    twinkle={${props.twinkle}}
  />
</div>`}
        />
      }
    />
  );
}

/* ---------- 03 Telescope jump ---------- */

const TELESCOPE_KNOBS: Knob[] = [
  { key: "speed", label: "Playback speed", min: 0.25, max: 2, step: 0.05, initial: 1, show: times },
  { key: "eyepiece", label: "Eyepiece closes to", min: 10, max: 80, step: 1, initial: 28, show: pct },
];

function TelescopeDemo({ copy }: { copy: Copy }) {
  const [sky, setSky] = useState<SkyName>("dark");
  const [landed, setLanded] = useState<SkyName>("dark");
  const k = useKnobs(TELESCOPE_KNOBS);
  const v = k.values;
  return (
    <Body
      copy={copy}
      stage={
        <div id="telescope-stage" className="jb-stage">
          <SkyStage
            contained
            theme={sky}
            speed={v.speed}
            eyepiece={v.eyepiece}
            followers="#telescope-stage .jb-mini"
            onArrive={setLanded}
          />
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
      usage={
        <Usage
          knobs={TELESCOPE_KNOBS}
          {...k}
          code={`import { SkyStage } from "o7-animations";
import "o7-animations/space.css";

const [sky, setSky] = useState<"dark" | "dawn">("dark");

<div style={{ position: "relative", height: 320 }}>
  <SkyStage
    contained // leave out for a fixed, full-screen sky behind the page
    theme={sky}
    speed={${v.speed}}
    eyepiece={${v.eyepiece}}
    followers=".my-card"
    onArrive={(t) => console.log("landed", t)}
  />
</div>`}
        />
      }
    />
  );
}

/* ---------- 04 Earth turn ---------- */

const TURN_KNOBS: Knob[] = [
  { key: "lon", label: "Turn to longitude", min: -180, max: 180, step: 1, initial: 0, show: (v) => `${Math.abs(v)}° ${v < 0 ? "W" : "E"}` },
  { key: "lat", label: "Turn to latitude", min: -60, max: 70, step: 1, initial: 52, show: (v) => `${Math.abs(v)}° ${v < 0 ? "S" : "N"}` },
  { key: "duration", label: "Turn length", min: 0.3, max: 3, step: 0.02, initial: 0.86, show: secs },
];

/** Turn the short way round: going west carries the land east under the eye (dir 1). */
const spinFor = (from: LonLat, to: LonLat): 1 | -1 => (((to[0] - from[0] + 540) % 360) - 180 < 0 ? 1 : -1);

function EarthTurnDemo({ copy }: { copy: Copy }) {
  const stage = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<LonLat>(PH_CENTRE);
  const k = useKnobs(TURN_KNOBS);
  const v = k.values;
  const target: LonLat = [v.lon, v.lat];
  const go = (to: LonLat) => {
    turnEarth(to, { dir: spinFor(at, to), duration: ms(v.duration), within: stage.current });
    setAt(to);
  };
  const home = at[0] === PH_CENTRE[0] && at[1] === PH_CENTRE[1];
  return (
    <Body
      copy={copy}
      stage={
        <div ref={stage} className="jb-stage">
          <DawnOrbitBackdrop />
        </div>
      }
      controls={
        <>
          <button type="button" className="jb-btn is-primary" onClick={() => go(target)}>
            Turn to {TURN_KNOBS[0].show!(v.lon)}, {TURN_KNOBS[1].show!(v.lat)}
          </button>
          <button type="button" className="jb-btn" onClick={() => go(PH_CENTRE)} disabled={home}>
            Back to the Philippines
          </button>
        </>
      }
      usage={
        <Usage
          knobs={TURN_KNOBS}
          {...k}
          code={`import { DawnOrbitBackdrop, turnEarth } from "o7-animations";
import "o7-animations/space.css";

<div ref={box} style={{ position: "relative", height: 320, overflow: "hidden" }}>
  <DawnOrbitBackdrop />
</div>

// From the Philippines to [longitude, latitude]; dir 1 heads west, -1 east
turnEarth([${v.lon}, ${v.lat}], { dir: ${spinFor(PH_CENTRE, target)}, duration: ${ms(v.duration)}, within: box.current });`}
        />
      }
    />
  );
}

/* ---------- 05 Warp field ---------- */

const WARP_KNOBS: Knob[] = [
  { key: "duration", label: "Jump length", min: 0.4, max: 5, step: 0.1, initial: 1.8, show: secs },
  { key: "stars", label: "Stars", min: 40, max: 800, step: 10, initial: 260 },
  { key: "topSpeed", label: "Top speed", min: 0.5, max: 8, step: 0.1, initial: 2.6 },
  { key: "x", label: "Heading across", min: 0, max: 100, step: 1, initial: 50, show: pct },
  { key: "y", label: "Heading down", min: 0, max: 100, step: 1, initial: 50, show: pct },
];

function WarpDemo({ copy }: { copy: Copy }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const k = useKnobs(WARP_KNOBS);
  const v = k.values;
  const opts = {
    duration: ms(v.duration),
    heading: [v.x / 100, v.y / 100] as [number, number],
    stars: v.stars,
    topSpeed: v.topSpeed,
  };
  const engage = () => {
    if (canvas.current && !prefersReducedMotion()) void playWarp(canvas.current, opts);
  };
  return (
    <Body
      copy={copy}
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
      usage={
        <Usage
          knobs={WARP_KNOBS}
          {...k}
          code={`import { playWarp } from "o7-animations";

// Any canvas: it sizes itself to its box.
await playWarp(canvas, {
  duration: ${opts.duration},
  heading: [${opts.heading[0]}, ${opts.heading[1]}], // where the jump points, 0..1 across and down
  stars: ${opts.stars},
  topSpeed: ${opts.topSpeed},
});`}
        />
      }
    />
  );
}

/* ---------- 06 Event horizon ---------- */

const HORIZON_KNOBS: Knob[] = [
  { key: "speed", label: "Playback speed", min: 0.25, max: 2, step: 0.05, initial: 1, show: times },
  { key: "spin", label: "Spin", min: -1, max: 1, step: 2, initial: 1, show: (v) => (v > 0 ? "Clockwise" : "Anticlockwise") },
];

function HorizonDemo({ copy }: { copy: Copy }) {
  const [side, setSide] = useState<"here" | "beyond">("here");
  const k = useKnobs(HORIZON_KNOBS);
  const v = k.values;
  const spin = (v.spin > 0 ? 1 : -1) as 1 | -1;
  // Going back spins the other way.
  const dir = (side === "beyond" ? spin : -spin) as 1 | -1;
  return (
    <Body
      copy={copy}
      stage={
        <HorizonBox view={side} dir={dir} speed={v.speed} className="jb-stage">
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
      usage={
        <Usage
          knobs={HORIZON_KNOBS}
          {...k}
          code={`import { HorizonBox } from "o7-animations";
import "o7-animations/space.css";

<HorizonBox view={page} dir={${spin}} speed={${v.speed}} className="my-box">
  {page === "a" ? <PageA /> : <PageB />}
</HorizonBox>
// Whole-page version: <EventHorizonOverlay /> + runEventHorizon(update, ${spin})`}
        />
      }
    />
  );
}

/* ---------- 07 Starry sky ---------- */

const SKY_KNOBS: Knob[] = [
  { key: "speed", label: "Turn speed", min: 1, max: 60, step: 1, initial: 20, show: times },
  { key: "x", label: "Pole across", min: 0, max: 100, step: 1, initial: 50, show: pct },
  { key: "y", label: "Pole down", min: 0, max: 100, step: 1, initial: 18, show: pct },
  { key: "meteors", label: "Shooting stars", min: 0, max: 1, step: 1, initial: 1, show: (v) => (v ? "On" : "Off") },
];

function StarryDemo({ copy }: { copy: Copy }) {
  const k = useKnobs(SKY_KNOBS);
  const v = k.values;
  return (
    <Body
      copy={copy}
      stage={
        <div className="jb-stage">
          <StarrySky speed={v.speed} pole={{ x: v.x, y: v.y }} meteors={v.meteors === 1} seed={7477} />
        </div>
      }
      usage={
        <Usage
          knobs={SKY_KNOBS}
          {...k}
          code={`import { StarrySky } from "o7-animations";
import "o7-animations/space.css";

<div style={{ position: "relative", height: 320 }}>
  <StarrySky pole={{ x: ${v.x}, y: ${v.y} }} speed={${v.speed}} meteors={${v.meteors === 1}} />
</div>`}
        />
      }
    />
  );
}

/* ---------- 08 Morphing stars ---------- */

/** Each star's own colour as [hue, saturation %, lightness %]; the hue slider turns them all round the wheel. */
const STAR_HSL: [number, number, number][] = [
  [43, 100, 71],
  [26, 100, 65],
  [210, 100, 81],
  [343, 54, 68],
  [155, 64, 83],
];
const hsl = ([h, s, l]: [number, number, number], shift: number) => `hsl(${(h + shift + 360) % 360} ${s}% ${l}%)`;

const STAR_KNOBS: Knob[] = [
  { key: "size", label: "Size", min: 40, max: 160, step: 2, initial: 96, show: (v) => `${v} px` },
  { key: "breath", label: "Breath", min: 0.6, max: 6, step: 0.1, initial: 2.1, show: secs },
  { key: "hue", label: "Hue shift", min: -180, max: 180, step: 1, initial: 0, show: (v) => `${v}°` },
];

function StarsDemo({ copy }: { copy: Copy }) {
  const k = useKnobs(STAR_KNOBS);
  const v = k.values;
  return (
    <Body
      copy={copy}
      stage={
        <div className="jb-stage jb-stars-row">
          {STAR_NAMES.map((name, i) => (
            <figure key={name} className="jb-star">
              <MorphingStar name={name} size={v.size} color={hsl(STAR_HSL[i], v.hue)} breath={ms(v.breath) + i * 330} />
              <figcaption>{name}</figcaption>
            </figure>
          ))}
        </div>
      }
      usage={
        <Usage
          knobs={STAR_KNOBS}
          {...k}
          code={`import { MorphingStar } from "o7-animations";

// name: POLARIS, SOL, AERIS, AQUARIUS or ANTARES
<MorphingStar name="POLARIS" size={${v.size}} breath={${ms(v.breath)}} color="${hsl(STAR_HSL[0], v.hue)}" />`}
        />
      }
    />
  );
}

/* ---------- The page ---------- */

const DEMOS: { id: string; title: string; copy: Copy; Demo: (p: { copy: Copy }) => ReactNode }[] = [
  {
    id: "deep-space",
    title: "Deep Space",
    Demo: DeepSpaceDemo,
    copy: {
      what: "Two depths of stars drifting at different speeds over a faint haze, so the sky has parallax without a single canvas. Pauses itself when off screen or in a hidden tab.",
      tags: ["CSS gradients", "anime.js loops"],
    },
  },
  {
    id: "dawn-orbit",
    title: "Dawn Orbit",
    Demo: DawnDemo,
    copy: {
      what: "Orbit at sunrise: the real Earth (Natural Earth coastlines on an orthographic globe) along the bottom, the Sun breaking over the limb, clouds drifting and stars fading out where the sky is bright. The sunrise plays when it mounts.",
      tags: ["Canvas", "d3-geo", "anime.js timeline"],
    },
  },
  {
    id: "telescope",
    title: "Telescope jump",
    Demo: TelescopeDemo,
    copy: {
      what: "The theme change. Dawn to Deep Space: an eyepiece closes in, the view pans up through the atmosphere's layers and jumps to hyperspeed into the stars. Deep Space to Dawn runs it back down to the horizon. Boxes you name follow the sky's colour while it moves.",
      tags: ["anime.js timeline", "Canvas warp", "CSS masks"],
    },
  },
  {
    id: "earth-turn",
    title: "Earth turn",
    Demo: EarthTurnDemo,
    copy: {
      what: "The planet turns under the eye: the horizon stays put while the globe spins to any place you pick, and the sky smears into curved streaks while it moves fast.",
      tags: ["Canvas", "Motion blur", "anime.js timeline"],
    },
  },
  {
    id: "warp",
    title: "Warp field",
    Demo: WarpDemo,
    copy: {
      what: "A hyperspeed run on one canvas. Points of light fly past the camera in 3D and each is drawn as a streak from where it was a moment ago, so the faster the jump, the longer the streaks.",
      tags: ["Canvas", "3D projection"],
    },
  },
  {
    id: "event-horizon",
    title: "Event horizon",
    Demo: HorizonDemo,
    copy: {
      what: "A view change through a black hole. The hole opens in the middle and pulls everything in as one piece: spaghettified, wound round, lensed into a bright ring and redshifted, while time seems to slow at the edge. The next view spins back out.",
      tags: ["SVG filters", "Web Animations", "anime.js timeline"],
    },
  },
  {
    id: "starry-sky",
    title: "Starry sky",
    Demo: StarryDemo,
    copy: {
      what: "A living night sky for any box: three depths of stars turning round a pole star with faint trails, twinkling dots, glinting shaped stars and the odd shooting star. Move the pointer for depth.",
      tags: ["SVG", "anime.js animatable", "Seeded"],
    },
  },
  {
    id: "morphing-stars",
    title: "Morphing stars",
    Demo: StarsDemo,
    copy: {
      what: "Five hand-drawn stars whose outlines breathe between two forms. Both forms share one path structure, so anime.js tweens the outline and the tips stay sharp. Hover one: it springs a turn of one symmetry step and lands looking the same.",
      tags: ["SVG path morph", "Elastic ease"],
    },
  },
];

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

  return (
    <article ref={ref} className="jb-space">
      <section className="jb-hero">
        <p className="jb-kicker jb-reveal">Page 01 · Space</p>
        <h1 className="jb-hero-title">Space</h1>
        <p className="jb-lede jb-reveal">
          Skies, jumps and black holes, built for the GENESIS site and pulled out into reusable pieces. Everything moves
          with anime.js. Each one plays in its own box below: move its sliders, then copy the code with your settings.
        </p>
        <p className="jb-hero-hint jb-reveal">Respects reduced motion: with it on, the scenes stay still.</p>
      </section>

      <section className="jb-grid" aria-label="Space animations">
        {DEMOS.map(({ id, title, copy, Demo }, i) => (
          <div key={id} id={id} className="jb-card">
            <div className="jb-card-head">
              <span className="jb-card-num">{String(i + 1).padStart(2, "0")}</span>
              <h2>{title}</h2>
            </div>
            <Demo copy={copy} />
          </div>
        ))}
      </section>
    </article>
  );
}
