import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createTimeline, utils, type Timeline } from "animejs";
import { prefersReducedMotion } from "../core/motion";
import { SpaceBackdrop } from "./SpaceBackdrop";
import { DawnOrbitBackdrop } from "./DawnOrbitBackdrop";
import { createWarp, type Warp } from "./warpField";

/* ------------------------------------------------------------------ */
/* Sky stage: a full-screen sky behind the page, and the camera that */
/* moves between skies when the theme changes: the view through a    */
/* telescope on Earth. The sky moves first; the page's colours should */
/* change once the new sky has taken over (onArrive).                 */
/*  - Dawn to Space: tilt up from the horizon, put an eye to the      */
/*    eyepiece, and the telescope magnifies into deep space; then the */
/*    view opens out from the eyepiece into the night sky.            */
/*  - Space to Dawn: the eyepiece closes round the stars and the      */
/*    magnification pulls back; the telescope comes down until the    */
/*    dawn horizon rises into view, and the view opens out again.     */
/* The eyepiece's edge is a wide, soft fade: nothing has a hard edge. */
/* ------------------------------------------------------------------ */

export type SkyName = "dark" | "dawn";

const SKIES: Record<SkyName, () => ReactNode> = {
  dark: () => <SpaceBackdrop />,
  dawn: () => <DawnOrbitBackdrop />,
};

/** Default selector for floating containers that follow the sky's colour while it moves (see .sky-shifting in space.css). */
export const SKY_FOLLOWERS = ".jb-follow";
const FOLLOW_VARS = ["--sky-follow-bg", "--sky-follow-border", "--sky-follow-ink"];

type Layer = { theme: SkyName; key: number };
let nextKey = 1;

export type SkyStageProps = {
  /** The sky to show. Changing it plays the telescope move between skies. */
  theme: SkyName;
  /** Called at the moment the new sky has taken over: the right time to switch the page's own colours. */
  onArrive?: (theme: SkyName) => void;
  /** Containers (CSS selector) whose background, border and text follow the sky's colour during a move. "" for none. */
  followers?: string;
  /** Play inside the positioned parent instead of fixed full-screen behind the page. */
  contained?: boolean;
  /** Playback speed of the move: 1 as designed, 0.5 half speed, 2 double. */
  speed?: number;
  /** How far the eyepiece closes in, as % of the stage's longer side (28 as designed). */
  eyepiece?: number;
  /** Pass through the atmosphere's layers (clouds, wisps, airglow) on the way. */
  atmosphere?: boolean;
  /** The hyperspeed star streaks during the jump. */
  warp?: boolean;
};

/** A sky behind the page (or inside a box, with `contained`) that moves like a telescope when `theme` changes. */
export function SkyStage({
  theme,
  onArrive,
  followers = SKY_FOLLOWERS,
  contained = false,
  speed = 1,
  eyepiece = 28,
  atmosphere = true,
  warp: showWarp = true,
}: SkyStageProps) {
  const look = useRef({ speed, eyepiece, atmosphere, showWarp });
  look.current = { speed, eyepiece, atmosphere, showWarp };
  const stageRef = useRef<HTMLDivElement>(null);
  const [layers, setLayers] = useState<Layer[]>([{ theme, key: 0 }]);
  const refs = useRef(new Map<number, HTMLDivElement>());
  const moving = useRef<Timeline | null>(null);
  const scopeRef = useRef<HTMLDivElement>(null);
  const atmoRef = useRef<HTMLDivElement>(null);
  const warpRef = useRef<HTMLCanvasElement>(null);
  const warp = useRef<Warp | null>(null);
  const arrive = useRef(onArrive);
  arrive.current = onArrive;
  const follow = useRef(followers);
  follow.current = followers;

  // A new sky goes on top of the current one; the move then takes the old one away.
  useEffect(() => {
    setLayers((current) => {
      const top = current[current.length - 1];
      if (top.theme === theme) return current;
      return [top, { theme, key: nextKey++ }];
    });
  }, [theme]);

  useLayoutEffect(() => {
    if (layers.length < 2) return;
    const [from, to] = layers;
    const oldEl = refs.current.get(from.key);
    const newEl = refs.current.get(to.key);
    let arrived = false;
    let cancelled = false;
    const land = () => {
      if (arrived || cancelled) return;
      arrived = true;
      arrive.current?.(to.theme);
    };
    const settle = () => {
      if (cancelled) return;
      land();
      moving.current = null;
      const root = document.documentElement;
      root.classList.remove("sky-shifting");
      for (const el of (follow.current ? document.querySelectorAll<HTMLElement>(follow.current) : [])) {
        for (const v of FOLLOW_VARS) el.style.removeProperty(v);
      }
      warp.current?.stop();
      for (const el of [oldEl, newEl, atmoRef.current]) {
        if (!el) continue;
        el.style.removeProperty("filter");
        el.style.removeProperty("mix-blend-mode");
        el.style.removeProperty("mask-image");
        el.style.removeProperty("--fade");
        el.style.removeProperty("scale");
        // The move ends at rest, so nothing from it may linger into the next one.
        el.style.removeProperty("transform");
      }
      setLayers((current) => (current[current.length - 1].key === to.key ? [to] : current));
    };
    if (moving.current) {
      moving.current.complete();
      moving.current = null;
    }
    if (!oldEl || !newEl || prefersReducedMotion()) {
      settle();
      return;
    }
    if (!warp.current && warpRef.current) warp.current = createWarp(warpRef.current);
    const { tl, at } = camera(
      from.theme,
      to.theme,
      oldEl,
      newEl,
      scopeRef.current,
      look.current.atmosphere ? atmoRef.current : null,
      look.current.showWarp ? warp.current : null,
      follow.current,
      stageRef.current!,
      look.current.eyepiece,
    );
    tl.speed = look.current.speed;
    tl.call(land, at);
    tl.then(settle);
    moving.current = tl;
    return () => {
      cancelled = true;
    };
  }, [layers]);

  useEffect(
    () => () => {
      moving.current?.revert();
      document.documentElement.classList.remove("sky-shifting");
      for (const el of (follow.current ? document.querySelectorAll<HTMLElement>(follow.current) : [])) {
        for (const v of FOLLOW_VARS) el.style.removeProperty(v);
      }
    },
    [],
  );

  return (
    <div ref={stageRef} className={`backdrop-stage${contained ? " is-contained" : ""}`} aria-hidden="true">
      {layers.map((layer) => (
        <div
          key={layer.key}
          className="backdrop-layer"
          data-sky={layer.theme}
          ref={(node) => {
            if (node) refs.current.set(layer.key, node);
            else refs.current.delete(layer.key);
          }}
        >
          {SKIES[layer.theme]()}
        </div>
      ))}
      {/* Atmospheric altitude layers (Troposphere -> Stratosphere -> Mesosphere -> Exosphere) during sky moves. */}
      <div ref={atmoRef} className="backdrop-atmo">
        {/* Low cloud decks, met first on the way up and last on the way down. */}
        <i className="atmo-cloud" style={{ top: "70%", left: "6%", width: "46%" }} />
        <i className="atmo-cloud" style={{ top: "74%", left: "48%", width: "52%" }} />
        <i className="atmo-cloud is-thin" style={{ top: "66%", left: "28%", width: "38%" }} />
        <i className="atmo-cloud is-thin" style={{ top: "79%", left: "-4%", width: "40%" }} />
        {/* High, thin noctilucent wisps at the edge of space. */}
        <i className="atmo-wisp" style={{ top: "33%", left: "10%", width: "50%" }} />
        <i className="atmo-wisp" style={{ top: "36%", left: "46%", width: "44%" }} />
        {/* The airglow: a faint green line where the atmosphere ends. */}
        <i className="atmo-airglow" />
      </div>
      {/* The warp field: stars streaking past during the jump between the atmosphere and deep space. */}
      <canvas ref={warpRef} className="backdrop-warp" />
      {/* The telescope's eyepiece: dark all round a soft-edged circle of sky, seen only during a change. */}
      <div ref={scopeRef} className="backdrop-scope" />
    </div>
  );
}

/**
 * The camera move from one sky to another, and the moment (`at`, ms) the new sky has taken over, when the
 * page's colours should change: while the eyepiece is closest in. The skies cross-fade additively
 * (plus-lighter) so the change never dips through grey, and the magnification runs on a log scale, the
 * way a telescope's zoom looks.
 */
/* The eyepiece's clear radius: open past the screen's corners (130cqmax), and closed in round the middle (28cqmax). */

type ColorStop = {
  t: number;
  bg: [number, number, number, number];
  border: [number, number, number, number];
  ink: [number, number, number];
};

function lerpTuple(a: number[], b: number[], u: number): number[] {
  return a.map((v, i) => v + (b[i] - v) * u);
}

function sampleStops(stops: ColorStop[], t: number) {
  let i = 0;
  while (i < stops.length - 2 && t > stops[i + 1].t) i++;
  const a = stops[i];
  const b = stops[i + 1];
  const span = b.t - a.t || 1;
  const u = Math.max(0, Math.min(1, (t - a.t) / span));
  const bg = lerpTuple(a.bg, b.bg, u);
  const border = lerpTuple(a.border, b.border, u);
  const ink = lerpTuple(a.ink, b.ink, u);
  return {
    bg: `rgba(${Math.round(bg[0])}, ${Math.round(bg[1])}, ${Math.round(bg[2])}, ${bg[3].toFixed(3)})`,
    border: `rgba(${Math.round(border[0])}, ${Math.round(border[1])}, ${Math.round(border[2])}, ${border[3].toFixed(3)})`,
    ink: `rgb(${Math.round(ink[0])}, ${Math.round(ink[1])}, ${Math.round(ink[2])})`,
  };
}

const DAWN_TO_DARK_STOPS: ColorStop[] = [
  { t: 0, bg: [245, 240, 250, 0.78], border: [31, 42, 92, 0.16], ink: [31, 42, 92] },
  { t: 0.18, bg: [2, 3, 10, 0.92], border: [255, 255, 255, 0.1], ink: [235, 242, 252] },
  { t: 0.78, bg: [2, 3, 10, 0.92], border: [255, 255, 255, 0.1], ink: [235, 242, 252] },
  { t: 1, bg: [30, 33, 36, 0.96], border: [255, 255, 255, 0.12], ink: [238, 242, 248] },
];

const DARK_TO_DAWN_STOPS: ColorStop[] = [
  { t: 0, bg: [30, 33, 36, 0.9], border: [255, 255, 255, 0.12], ink: [238, 242, 248] },
  { t: 0.18, bg: [2, 3, 10, 0.92], border: [255, 255, 255, 0.1], ink: [235, 242, 252] },
  { t: 0.72, bg: [2, 3, 10, 0.92], border: [255, 255, 255, 0.1], ink: [235, 242, 252] },
  { t: 1, bg: [245, 240, 250, 0.88], border: [31, 42, 92, 0.16], ink: [31, 42, 92] },
];

function camera(
  from: SkyName,
  to: SkyName,
  oldEl: HTMLElement,
  newEl: HTMLElement,
  scope: HTMLElement | null,
  atmo: HTMLElement | null,
  warp: Warp | null,
  followers: string,
  stage: HTMLElement,
  closed: number,
): { tl: Timeline; at: number } {
  // Container units in px, so every move fits the stage, full-screen or boxed.
  const vh = (n: number) => `${((stage.clientHeight * n) / 100).toFixed(1)}px`;
  const vmax = (n: number) => `${((Math.max(stage.clientWidth, stage.clientHeight) * n) / 100).toFixed(1)}px`;
  const OPEN = vmax(130);
  const CLOSED = vmax(closed);
  const tl = createTimeline({ defaults: { ease: "inOutSine" } });
  utils.set(newEl, { opacity: 0, mixBlendMode: "plus-lighter" });
  // Anything else on the page can follow the move: the camera says where it is heading (0 = top of the screen,
  // 1 = horizon) as a "jb:sky-move" event on window.
  const announce = (heading: number) =>
    window.dispatchEvent(new CustomEvent("jb:sky-move", { detail: { from, to, heading } }));

  // Floating containers track the atmospheric backdrop colour curve before settling on the final theme surface.
  const followSkyColours = (stops: ColorStop[], duration: number) => {
    // Set only on the containers that use them, so a colour step restyles a few boxes, not the whole page.
    const root = document.documentElement;
    const boxes = followers ? Array.from(document.querySelectorAll<HTMLElement>(followers)) : [];
    let last = "";
    const apply = (t: number) => {
      const c = sampleStops(stops, t);
      const key = c.bg + c.border + c.ink;
      if (key === last) return;
      last = key;
      for (const el of boxes) {
        el.style.setProperty("--sky-follow-bg", c.bg);
        el.style.setProperty("--sky-follow-border", c.border);
        el.style.setProperty("--sky-follow-ink", c.ink);
      }
    };
    if (!boxes.length) return;
    apply(0);
    root.classList.add("sky-shifting");
    const p = { v: 0 };
    tl.add(
      p,
      {
        v: 1,
        duration,
        ease: "linear",
        onUpdate: () => apply(p.v),
      },
      0,
    );
  };

  // Magnification as a log, so equal steps of time are equal factors of zoom.
  const zoomInto = (el: HTMLElement, zFrom: number, zTo: number, duration: number, at: number, ease = "inOutSine") => {
    const z = { v: Math.log(zFrom) };
    tl.add(
      z,
      {
        v: Math.log(zTo),
        duration,
        ease,
        onUpdate: () => {
          el.style.scale = Math.exp(z.v).toFixed(4);
        },
      },
      at,
    );
  };

  // The jump: the warp field speeds up to a peak and slows again; its streaks stretch with the speed.
  // `heading` is where the jump is going, as a fraction of the screen's height: up into the sky or down to Earth.
  const runWarp = (at: number, duration: number, heading: number) => {
    if (!warp) return;
    const clock = { t: 0 };
    let last = 0;
    tl.call(() => {
      warp.start(0.5, heading);
      last = Date.now();
    }, at).add(
      clock,
      {
        t: [0, 1],
        duration,
        ease: "linear",
        onUpdate: () => {
          const now = Date.now();
          const dt = (now - last) / 1000;
          last = now;
          const t = clock.t;
          // Speed builds slowly, peaks just past the middle, and drops away; the glow fades in and out round it.
          const speed = Math.sin(Math.PI * Math.min(1, t ** 0.85)) ** 1.6;
          const glow = Math.min(1, t / 0.2, (1 - t) / 0.3);
          warp.frame(speed, Math.max(0, glow), dt);
        },
        onComplete: () => warp.stop(),
      },
      at,
    );
  };

  // The eyepiece: a full-screen soft vignette whose clear radius (--scope) closes in, holds, then opens.
  // Only its gradient is redrawn, so nothing huge has to be rasterised mid-move.
  const eyepiece = (closeAt: number, openAt: number) => {
    if (!scope) return;
    utils.set(scope, { opacity: 0, "--scope": OPEN });
    tl.add(scope, { opacity: [0, 1], duration: 380, ease: "outCubic" }, closeAt)
      .add(scope, { "--scope": [OPEN, CLOSED], duration: 650, ease: "inOutCubic" }, closeAt)
      .add(scope, { "--scope": [CLOSED, OPEN], duration: 700, ease: "inOutCubic" }, openAt)
      .add(scope, { opacity: [1, 0], duration: 380, ease: "inCubic" }, openAt + 270);
  };

  // While the Dawn sky slides, its top edge is feathered (--fade) so it never shows as a line.
  const feather = (el: HTMLElement) => {
    el.style.setProperty("--fade", "0px");
    el.style.setProperty("mask-image", "linear-gradient(to bottom, transparent 0, #000 var(--fade))");
    tl.then(() => {
      el.style.removeProperty("mask-image");
      el.style.removeProperty("--fade");
    });
  };

  const swapSkies = (at: number, duration: number) => {
    tl.add(oldEl, { opacity: [1, 0], duration, ease: "inOutSine" }, at)
      .add(newEl, { opacity: [0, 1], duration, ease: "inOutSine" }, at)
      .call(() => newEl.style.removeProperty("mix-blend-mode"), at + duration + 10);
  };

  if (from === "dawn" && to === "dark") {
    followSkyColours(DAWN_TO_DARK_STOPS, 2450);
    announce(0.06);
    // 1. Dawn -> Telescope mode in Dawn
    eyepiece(0, 2050);
    // 1b. The telescope magnifies the dawn sky as the eyepiece closes...
    zoomInto(oldEl, 1, 1.28, 600, 0, "inOutSine");
    // 2. ...then zooms out again (never below the screen, so no edge can show).
    zoomInto(oldEl, 1.28, 1, 650, 600, "inOutSine");
    // 3. Pan up through the atmospheric layers (Troposphere -> Stratosphere -> Mesosphere -> Exosphere)
    feather(oldEl);
    tl.add(oldEl, { translateY: ["0px", vh(44)], "--fade": ["0px", vh(55)], duration: 950, ease: "inOutCubic" }, 750);
    if (atmo) {
      utils.set(atmo, { opacity: 0, translateY: vh(-115) });
      tl.add(atmo, { translateY: [vh(-115), vh(15)], duration: 1200, ease: "inOutCubic" }, 650)
        .add(atmo, { opacity: [0, 0.9], duration: 420, ease: "outSine" }, 650)
        .add(atmo, { opacity: [0.9, 0], duration: 520, ease: "inSine" }, 1320);
    }
    // 4. Jump into space at hyperspeed: the warp field streaks past while the sky gives way to the stars.
    swapSkies(1250, 650);
    // Space never shrinks below the screen (its layer is drawn 1.9x the screen), so no edge can show.
    newEl.style.scale = "0.54";
    zoomInto(newEl, 0.54, 1, 1400, 1100, "inOutSine");
    // The telescope is looking up, so the jump heads up: the stars pour down out of a point near the top.
    runWarp(950, 1500, 0.06);

    return { tl, at: 1650 };
  }

  // Dark -> Dawn:
  followSkyColours(DARK_TO_DAWN_STOPS, 2150);
  announce(0.94);
  // 1. Background -> Telescope view
  eyepiece(0, 1650);
  // 2. Jump back toward Earth at hyperspeed: the warp field streaks past as the magnification pulls back.
  zoomInto(oldEl, 1, 0.55, 1350, 180, "inOutSine");
  // Heading back down to Earth: the stars rise out of a point on the horizon.
  runWarp(120, 1300, 0.94);
  // 3. Descend through Exosphere -> Mesosphere -> Stratosphere -> Troposphere into Dawn
  if (atmo) {
    utils.set(atmo, { opacity: 0, translateY: vh(15) });
    tl.add(atmo, { translateY: [vh(15), vh(-115)], duration: 1180, ease: "inOutCubic" }, 450)
      .add(atmo, { opacity: [0, 0.88], duration: 380, ease: "outSine" }, 450)
      .add(atmo, { opacity: [0.88, 0], duration: 500, ease: "inSine" }, 1120);
  }
  swapSkies(620, 680);
  feather(newEl);
  newEl.style.scale = "1.38";
  utils.set(newEl, { translateY: vh(36) });
  zoomInto(newEl, 1.38, 1, 1250, 580, "outCubic");
  tl.add(newEl, { translateY: [vh(36), "0px"], "--fade": [vh(55), "0px"], duration: 1200, ease: "outCubic" }, 580);

  return { tl, at: 1250 };
}

/** Fade the page's own colours to the new theme instead of snapping. */
export function fadeThemeColours() {
  const root = document.documentElement;
  root.classList.add("theme-shifting");
  window.setTimeout(() => root.classList.remove("theme-shifting"), 750);
}
