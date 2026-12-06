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
  WEST_CENTRE,
  type LonLat,
  type SkyName,
  type SkyVariant,
  type StarName,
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

const EASES = [
  { value: "inOutSine", label: "inOutSine (original)" },
  { value: "inOutQuad", label: "inOutQuad" },
  { value: "inOutCubic", label: "inOutCubic" },
  { value: "inOutExpo", label: "inOutExpo" },
  { value: "inOutBack", label: "inOutBack" },
  { value: "inOutElastic", label: "inOutElastic" },
  { value: "linear", label: "linear" },
];

/** A prop line for the code: `name={value}`, or a quoted string. */
const jsx = (name: string, v: unknown) => (typeof v === "string" ? `${name}="${v}"` : `${name}={${String(v)}}`);
const lines = (props: [string, unknown][], indent = "    ") => props.map(([n, v]) => indent + jsx(n, v)).join("\n");

/* ---------- 01 Deep Space ---------- */

const DEEP_KNOBS: Knob[] = [
  { key: "far", label: "Far stars drift", min: 20, max: 400, step: 5, initial: 160, show: secs },
  { key: "near", label: "Near stars drift", min: 10, max: 240, step: 5, initial: 90, show: secs },
  { key: "twinkle", label: "Shimmer", min: 0.5, max: 10, step: 0.1, initial: 3.8, show: secs },
  {
    kind: "select",
    key: "drift",
    label: "Drift direction",
    initial: "left",
    options: [
      { value: "left", label: "Left (original)" },
      { value: "right", label: "Right" },
      { value: "up", label: "Up" },
      { value: "down", label: "Down" },
    ],
  },
  {
    kind: "select",
    key: "tint",
    label: "Star colour",
    initial: "mixed",
    options: [
      { value: "mixed", label: "Mixed white, warm, cool (original)" },
      { value: "custom", label: "One colour (pick below)" },
    ],
  },
  { kind: "color", key: "color", label: "Custom star colour", initial: "#9fd0ff" },
  { kind: "toggle", key: "haze", label: "Haze", initial: true },
];

function DeepSpaceDemo({ copy }: { copy: Copy }) {
  const k = useKnobs(DEEP_KNOBS);
  const v = k.values;
  const props = {
    farDuration: ms(v.far),
    nearDuration: ms(v.near),
    twinkle: ms(v.twinkle),
    drift: v.drift as "left" | "right" | "up" | "down",
    starColor: v.tint === "custom" ? (v.color as string) : undefined,
    haze: v.haze as boolean,
  };
  const shown: [string, unknown][] = [
    ["farDuration", props.farDuration],
    ["nearDuration", props.nearDuration],
    ["twinkle", props.twinkle],
    ["drift", props.drift],
    ...(props.starColor ? ([["starColor", props.starColor]] as [string, unknown][]) : []),
    ["haze", props.haze],
  ];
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
${lines(shown)}
  />
</div>`}
        />
      }
    />
  );
}

/* ---------- 02 Dawn Orbit ---------- */

const PLACES: Record<string, { label: string; at: LonLat; code: string }> = {
  ph: { label: "Philippines (original)", at: PH_CENTRE, code: "PH_CENTRE" },
  london: { label: "London", at: WEST_CENTRE, code: "WEST_CENTRE" },
  tokyo: { label: "Tokyo", at: [139.7, 35.7], code: "[139.7, 35.7]" },
  newyork: { label: "New York", at: [-74, 40.7], code: "[-74, 40.7]" },
  sydney: { label: "Sydney", at: [151.2, -33.9], code: "[151.2, -33.9]" },
  cairo: { label: "Cairo", at: [31.2, 30], code: "[31.2, 30]" },
};
const PLACE_OPTIONS = Object.entries(PLACES).map(([value, p]) => ({ value, label: p.label }));

const DAWN_KNOBS: Knob[] = [
  { key: "clouds", label: "Cloud pass", min: 10, max: 240, step: 5, initial: 90, show: secs },
  { key: "sun", label: "Sun pulse", min: 1, max: 12, step: 0.1, initial: 4.2, show: secs },
  { key: "twinkle", label: "Star twinkle", min: 0.5, max: 8, step: 0.1, initial: 2.6, show: secs },
  { kind: "select", key: "place", label: "Place on the horizon", initial: "ph", options: PLACE_OPTIONS },
  { kind: "toggle", key: "showSun", label: "Sun and flare", initial: true },
  { kind: "toggle", key: "showClouds", label: "Clouds", initial: true },
  { kind: "toggle", key: "showStars", label: "Stars", initial: true },
];

function DawnDemo({ copy }: { copy: Copy }) {
  const [run, setRun] = useState(0);
  const k = useKnobs(DAWN_KNOBS);
  const v = k.values;
  const place = PLACES[v.place as string];
  const props = {
    cloudPeriod: ms(v.clouds),
    sunPulse: ms(v.sun),
    twinkle: ms(v.twinkle),
    sun: v.showSun as boolean,
    clouds: v.showClouds as boolean,
    stars: v.showStars as boolean,
  };
  return (
    <Body
      copy={copy}
      stage={
        <div className="jb-stage">
          {/* A new place re-mounts the planet there (and replays the sunrise). */}
          <DawnOrbitBackdrop key={`${run}-${v.place}`} place={place.at} {...props} />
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
          code={`import { DawnOrbitBackdrop${place.code.startsWith("[") ? "" : `, ${place.code}`} } from "o7-animations";
import "o7-animations/space.css";

<div style={{ position: "relative", height: 320, overflow: "hidden" }}>
  <DawnOrbitBackdrop
    place={${place.code}}
${lines(Object.entries(props))}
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
  { kind: "toggle", key: "atmosphere", label: "Atmosphere layers", initial: true },
  { kind: "toggle", key: "warp", label: "Hyperspeed streaks", initial: true },
  { kind: "toggle", key: "follow", label: "Box follows the sky's colour", initial: true },
];

function TelescopeDemo({ copy }: { copy: Copy }) {
  const [sky, setSky] = useState<SkyName>("dark");
  const [landed, setLanded] = useState<SkyName>("dark");
  const k = useKnobs(TELESCOPE_KNOBS);
  const v = k.values;
  const props = {
    speed: v.speed as number,
    eyepiece: v.eyepiece as number,
    atmosphere: v.atmosphere as boolean,
    warp: v.warp as boolean,
    followers: v.follow ? ".my-card" : "",
  };
  return (
    <Body
      copy={copy}
      stage={
        <div id="telescope-stage" className="jb-stage">
          <SkyStage
            contained
            theme={sky}
            {...props}
            followers={v.follow ? "#telescope-stage .jb-mini" : ""}
            onArrive={setLanded}
          />
          <div className={`jb-mini jb-follow is-${landed}`}>
            <strong>{landed === "dark" ? "Deep Space" : "Dawn Orbit"}</strong>
            <span>{v.follow ? "This box follows the sky's colour mid-move." : "This box changes only when the sky lands."}</span>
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
${lines(Object.entries(props))}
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
  {
    kind: "select",
    key: "preset",
    label: "Destination",
    initial: "custom",
    options: [{ value: "custom", label: "Sliders below" }, ...PLACE_OPTIONS.filter((o) => o.value !== "ph")],
  },
  {
    key: "lon",
    label: "Longitude",
    min: -180,
    max: 180,
    step: 1,
    initial: 0,
    show: (v) => `${Math.abs(v)}° ${v < 0 ? "W" : "E"}`,
  },
  {
    key: "lat",
    label: "Latitude",
    min: -60,
    max: 70,
    step: 1,
    initial: 52,
    show: (v) => `${Math.abs(v)}° ${v < 0 ? "S" : "N"}`,
  },
  { key: "duration", label: "Turn length", min: 0.3, max: 3, step: 0.02, initial: 0.86, show: secs },
  { kind: "select", key: "ease", label: "Easing", initial: "inOutSine", options: EASES },
  { kind: "toggle", key: "streaks", label: "Sky streaks", initial: true },
];

/** Turn the short way round: going west carries the land east under the eye (dir 1). */
const spinFor = (from: LonLat, to: LonLat): 1 | -1 => (((to[0] - from[0] + 540) % 360) - 180 < 0 ? 1 : -1);
const where = (p: LonLat) =>
  `${Math.abs(p[0])}° ${p[0] < 0 ? "W" : "E"}, ${Math.abs(p[1])}° ${p[1] < 0 ? "S" : "N"}`;

function EarthTurnDemo({ copy }: { copy: Copy }) {
  const stage = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<LonLat>(PH_CENTRE);
  const k = useKnobs(TURN_KNOBS);
  const v = k.values;
  const preset = v.preset !== "custom" ? PLACES[v.preset as string] : null;
  const target: LonLat = preset ? preset.at : [v.lon, v.lat];
  const opts = { duration: ms(v.duration), ease: v.ease as string, streaks: v.streaks as boolean };
  const go = (to: LonLat) => {
    turnEarth(to, { dir: spinFor(at, to), ...opts, within: stage.current });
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
            Turn to {preset ? preset.label : where(target)}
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
turnEarth([${target[0]}, ${target[1]}], {
  dir: ${spinFor(PH_CENTRE, target)},
  duration: ${opts.duration},
  ease: "${opts.ease}",
  streaks: ${opts.streaks},
  within: box.current,
});`}
        />
      }
    />
  );
}

/* ---------- 05 Warp field ---------- */

const PALETTES: Record<string, { label: string; colors?: string[] }> = {
  classic: { label: "Starlight (original)" },
  sunset: { label: "Sunset", colors: ["#ffd36b", "#ff9d4d", "#d9809a", "#ffffff"] },
  neon: { label: "Neon", colors: ["#00e5ff", "#ff3df2", "#7cff6b", "#ffffff"] },
  ice: { label: "Ice", colors: ["#e8f6ff", "#9fd0ff", "#5b93d3"] },
  ember: { label: "Ember", colors: ["#ff5a1f", "#ffb347", "#ffe7c8"] },
  custom: { label: "One colour (pick below)" },
};

const WARP_KNOBS: Knob[] = [
  { key: "duration", label: "Jump length", min: 0.4, max: 5, step: 0.1, initial: 1.8, show: secs },
  { key: "stars", label: "Stars", min: 40, max: 800, step: 10, initial: 260 },
  { key: "topSpeed", label: "Top speed", min: 0.5, max: 8, step: 0.1, initial: 2.6 },
  { key: "shutter", label: "Streak length", min: 0.01, max: 0.4, step: 0.01, initial: 0.09 },
  { key: "x", label: "Heading across", min: 0, max: 100, step: 1, initial: 50, show: pct },
  { key: "y", label: "Heading down", min: 0, max: 100, step: 1, initial: 50, show: pct },
  {
    kind: "select",
    key: "palette",
    label: "Colours",
    initial: "classic",
    options: Object.entries(PALETTES).map(([value, p]) => ({ value, label: p.label })),
  },
  { kind: "color", key: "color", label: "Custom colour", initial: "#7cff6b" },
  { kind: "toggle", key: "backdrop", label: "Deep Space behind", initial: true },
];

function WarpDemo({ copy }: { copy: Copy }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const k = useKnobs(WARP_KNOBS);
  const v = k.values;
  const colors = v.palette === "custom" ? [v.color as string] : PALETTES[v.palette as string].colors;
  const opts = {
    duration: ms(v.duration),
    heading: [v.x / 100, v.y / 100] as [number, number],
    stars: v.stars as number,
    topSpeed: v.topSpeed as number,
    shutter: v.shutter as number,
    colors,
  };
  const engage = () => {
    if (canvas.current && !prefersReducedMotion()) void playWarp(canvas.current, opts);
  };
  return (
    <Body
      copy={copy}
      stage={
        <div className="jb-stage">
          {v.backdrop && <SpaceBackdrop />}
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
  shutter: ${opts.shutter},${colors ? `\n  colors: [${colors.map((c) => `"${c}"`).join(", ")}],` : ""}
});`}
        />
      }
    />
  );
}

/* ---------- 06 Event horizon ---------- */

const HORIZON_KNOBS: Knob[] = [
  { key: "speed", label: "Playback speed", min: 0.25, max: 2, step: 0.05, initial: 1, show: times },
  {
    kind: "select",
    key: "spin",
    label: "Spin",
    initial: "1",
    options: [
      { value: "1", label: "Clockwise (original)" },
      { value: "-1", label: "Anticlockwise" },
    ],
  },
  { kind: "color", key: "hot", label: "Hot glow", initial: "#ff9d4d" },
  { kind: "color", key: "cool", label: "Cool glow", initial: "#3db4ff" },
  { kind: "toggle", key: "disc", label: "Accretion disk", initial: true },
  { kind: "toggle", key: "streaks", label: "Light falling in", initial: true },
  { kind: "toggle", key: "sky", label: "Lensed stars", initial: true },
];

function HorizonDemo({ copy }: { copy: Copy }) {
  const [side, setSide] = useState<"here" | "beyond">("here");
  const k = useKnobs(HORIZON_KNOBS);
  const v = k.values;
  const spin = (Number(v.spin) > 0 ? 1 : -1) as 1 | -1;
  // Going back spins the other way.
  const dir = (side === "beyond" ? spin : -spin) as 1 | -1;
  const looks = {
    speed: v.speed as number,
    hot: v.hot as string,
    cool: v.cool as string,
    disc: v.disc as boolean,
    streaks: v.streaks as boolean,
    sky: v.sky as boolean,
  };
  return (
    <Body
      copy={copy}
      stage={
        <HorizonBox view={side} dir={dir} {...looks} className="jb-stage">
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

<HorizonBox
  view={page}
  dir={${spin}}
${lines(Object.entries(looks), "  ")}
  className="my-box"
>
  {page === "a" ? <PageA /> : <PageB />}
</HorizonBox>`}
        />
      }
    />
  );
}

/* ---------- 07 Starry sky ---------- */

const SKY_KNOBS: Knob[] = [
  { key: "speed", label: "Turn speed", min: 1, max: 60, step: 1, initial: 20, show: times },
  { key: "density", label: "Star density", min: 0.25, max: 3, step: 0.05, initial: 1, show: times },
  { key: "x", label: "Pole across", min: 0, max: 100, step: 1, initial: 50, show: pct },
  { key: "y", label: "Pole down", min: 0, max: 100, step: 1, initial: 18, show: pct },
  { key: "seed", label: "Sky layout (seed)", min: 1, max: 9999, step: 1, initial: 7477 },
  {
    kind: "select",
    key: "variant",
    label: "Star variant",
    initial: "mixed",
    options: [
      { value: "mixed", label: "Mixed (original)" },
      { value: "sparkle", label: "Sparkles" },
      { value: "burst", label: "Line bursts" },
      { value: "cross", label: "Lens-flare crosses" },
      { value: "classic", label: "Classic five-point" },
      { value: "named", label: "Morphing star outlines" },
      { value: "dots", label: "Dots only" },
    ],
  },
  { kind: "color", key: "color", label: "Star colour", initial: "#dbe8ff" },
  { kind: "toggle", key: "meteors", label: "Shooting stars", initial: true },
  { kind: "toggle", key: "trails", label: "Star trails", initial: true },
];

function StarryDemo({ copy }: { copy: Copy }) {
  const k = useKnobs(SKY_KNOBS);
  const v = k.values;
  const props = {
    speed: v.speed as number,
    density: v.density as number,
    variant: v.variant as SkyVariant,
    seed: v.seed as number,
    color: v.color as string,
    meteors: v.meteors as boolean,
    trails: v.trails as boolean,
  };
  return (
    <Body
      copy={copy}
      stage={
        <div className="jb-stage">
          <StarrySky pole={{ x: v.x, y: v.y }} {...props} />
        </div>
      }
      usage={
        <Usage
          knobs={SKY_KNOBS}
          {...k}
          code={`import { StarrySky } from "o7-animations";
import "o7-animations/space.css";

<div style={{ position: "relative", height: 320 }}>
  <StarrySky
    pole={{ x: ${v.x}, y: ${v.y} }}
${lines(Object.entries(props))}
  />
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
  [265, 90, 80],
  [190, 95, 72],
  [0, 0, 96],
  [8, 95, 70],
];
const hsl = ([h, s, l]: [number, number, number], shift: number) => `hsl(${(h + shift + 360) % 360} ${s}% ${l}%)`;

const STAR_KNOBS: Knob[] = [
  { key: "size", label: "Size", min: 40, max: 160, step: 2, initial: 96, show: (v) => `${v} px` },
  { key: "breath", label: "Breath", min: 0.6, max: 6, step: 0.1, initial: 2.1, show: secs },
  { key: "hue", label: "Hue shift", min: -180, max: 180, step: 1, initial: 0, show: (v) => `${v}°` },
  {
    kind: "select",
    key: "only",
    label: "Star variant",
    initial: "all",
    options: [{ value: "all", label: `All ${STAR_NAMES.length} variants` }, ...STAR_NAMES.map((n) => ({ value: n, label: n }))],
  },
  { key: "count", label: "How many stars", min: 1, max: 9, step: 1, initial: 5 },
  { kind: "select", key: "ease", label: "Breath easing", initial: "inOutSine", options: EASES },
  {
    kind: "select",
    key: "paint",
    label: "Colouring",
    initial: "own",
    options: [
      { value: "own", label: "Each star's own (original)" },
      { value: "one", label: "One colour (pick below)" },
    ],
  },
  { kind: "color", key: "color", label: "Custom colour", initial: "#ffd36b" },
  { kind: "toggle", key: "orbit", label: "Orbit ring", initial: true },
  { kind: "toggle", key: "halo", label: "Glow", initial: true },
];

function StarsDemo({ copy }: { copy: Copy }) {
  const k = useKnobs(STAR_KNOBS);
  const v = k.values;
  const count = v.count as number;
  /* All variants: the first `count` of them. One variant: `count` copies of it, breathing out of step. */
  const names: StarName[] =
    v.only === "all" ? STAR_NAMES.slice(0, count) : Array.from({ length: count }, () => v.only as StarName);
  const colourOf = (i: number) =>
    v.paint === "one" ? (v.color as string) : hsl(STAR_HSL[(v.only === "all" ? i : STAR_NAMES.indexOf(v.only as StarName)) % STAR_HSL.length], v.hue);
  const first = STAR_NAMES.indexOf(names[0]);
  const props = {
    size: v.size as number,
    breath: ms(v.breath),
    ease: v.ease as string,
    color: colourOf(first),
    orbit: v.orbit as boolean,
    halo: v.halo as boolean,
  };
  return (
    <Body
      copy={copy}
      stage={
        <div className="jb-stage jb-stars-row">
          {names.map((name, slot) => {
            const i = v.only === "all" ? STAR_NAMES.indexOf(name) : slot;
            return (
              <figure key={`${name}-${slot}`} className="jb-star">
                <MorphingStar {...props} name={name} color={colourOf(i)} breath={props.breath + i * 330} />
                <figcaption>{name}</figcaption>
              </figure>
            );
          })}
        </div>
      }
      usage={
        <Usage
          knobs={STAR_KNOBS}
          {...k}
          code={`import { MorphingStar } from "o7-animations";

// name: ${STAR_NAMES.join(", ")}
<MorphingStar
  name="${names[0]}"
${lines(Object.entries(props), "  ")}
/>`}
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
      what: "Nine hand-drawn stars whose outlines breathe between two forms. Both forms share one path structure, so anime.js tweens the outline and the tips stay sharp. Hover one: it springs a turn of one symmetry step and lands looking the same.",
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
        <p className="jb-kicker jb-reveal">O7-Animations · Page 01</p>
        <h1 className="jb-hero-title">Space</h1>
        <p className="jb-lede jb-reveal">
          Starry skies, telescope jumps, hyperspeed warps and black holes, ready to drop into your own project. Everything
          moves with anime.js. Each one plays in its own box below: tweak its settings, then copy the code with your values.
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
