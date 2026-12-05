import { geoArea, geoOrthographic, geoPath } from "d3-geo";
import { ISLANDS, type LonLat } from "./philippines";

export type { LonLat };

/* ------------------------------------------------------------------ */
/* The Dawn globe: the real Earth under the dawn sky. The continents  */
/* come from Natural Earth (world-atlas, public domain); the          */
/* Philippines use hand-drawn outlines (philippines.ts). Drawn on a   */
/* canvas with an orthographic projection: at rest the eye looks      */
/* across the top of the planet with a chosen place on the curve.     */
/* ------------------------------------------------------------------ */

/** Where the globe is looked at: the point under the middle of the view, its radius in px and its centre on screen. */
export type View = { lon: number; lat: number; scale: number; x: number; y: number };

/** How the globe is drawn: each value an opacity from 0 to 1. */
export type Look = {
  /** The ocean disc (only when the globe is drawn on its own, during a zoom). */
  sea: number;
  /** Every land except the Philippines. */
  world: number;
  /** The Philippines' land colour. */
  islands: number;
  /** The Philippines' coastline as a drawn line. */
  coast: number;
  /** Fade the land into the haze along the horizon (at rest). */
  haze: boolean;
  /** 0: the planet's own colours, seen from orbit. 1: pale pastels, for a close-up behind text. */
  tone: number;
};

/** The GeoJSON shapes used here (d3-geo draws them). */
type Ring = [number, number][];
type MultiPolygon = { type: "MultiPolygon"; coordinates: Ring[][] };
type Polygon = { type: "Polygon"; coordinates: Ring[] };
type Feature<G> = { type: "Feature"; properties: Record<string, never>; geometry: G };

/** The middle of the Philippines. */
export const PH_CENTRE: LonLat = [121.5, 12.5];

type Land = { world: Feature<MultiPolygon>; islands: Feature<MultiPolygon> };
let land: Promise<Land> | null = null;

/** The coastlines, loaded once and only when Dawn is shown. */
export function loadLand(): Promise<Land> {
  land ??= Promise.all([import("world-atlas/countries-110m.json"), import("topojson-client")]).then(([atlas, topo]) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = (atlas as any).default ?? atlas;
    const all = data.objects.countries;
    // Natural Earth's Philippines (ISO 608) is replaced by the hand-drawn outlines.
    const others = { ...all, geometries: all.geometries.filter((g: { id?: string }) => g.id !== "608") };
    const world = {
      type: "Feature",
      properties: {},
      geometry: topo.merge(data, others.geometries),
    } as Feature<MultiPolygon>;
    const rings = ISLANDS.map((ring): Ring[] => {
      const closed: Ring = [...ring, ring[0]];
      // d3-geo wants each outer ring clockwise; the other way round it would cover the rest of the globe.
      const poly: Polygon = { type: "Polygon", coordinates: [closed] };
      return geoArea(poly) > 2 * Math.PI ? [closed.slice().reverse()] : [closed];
    });
    const islands = {
      type: "Feature",
      properties: {},
      geometry: { type: "MultiPolygon", coordinates: rings },
    } as Feature<MultiPolygon>;
    return { world, islands };
  });
  return land;
}

/** London (UK): a place in the West, so a turn from the Philippines is a real trip round the planet. */
export const WEST_CENTRE: LonLat = [-0.13, 51.5];

/**
 * The view at rest: looking across the top of the planet, `place` (the Philippines by default) a little left of
 * centre on the curve.
 */
export function restView(w: number, h: number, place: LonLat = PH_CENTRE): View {
  const scale = Math.max(w, h) * 1.6;
  const x = w / 2;
  const y = h * 0.85 + scale;
  // Put the place far off, just below the horizon in the haze, so the dive to it covers a long way.
  const target = h * 0.85 + h * 0.15 * 0.17;
  const away = (Math.asin(Math.min(1, (y - target) / scale)) * 180) / Math.PI;
  return { lon: place[0] + 5, lat: place[1] - away, scale, x, y };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const rgb = (a: number[], b: number[], t: number) => `rgb(${a.map((v, i) => Math.round(mix(v, b[i], t))).join(", ")})`;

/* From orbit the sea is deep blue and the land sage; close up, behind page text, both are pale so the navy text
   keeps its contrast (about 7:1 on the sea). */
const SEA = { deep: [91, 147, 211], pale: [168, 199, 236] };
const SEA_RIM = { deep: [169, 200, 238], pale: [200, 220, 244] };
const LAND = { deep: [143, 181, 154], pale: [190, 214, 182] };

/** A view part way from one to another: the turn and position eased together, the size growing evenly in log scale. */
export function between(a: View, b: View, t: number): View {
  return {
    lon: mix(a.lon, b.lon, t),
    lat: mix(a.lat, b.lat, t),
    scale: Math.exp(mix(Math.log(a.scale), Math.log(b.scale), t)),
    x: mix(a.x, b.x, t),
    y: mix(a.y, b.y, t),
  };
}

/**
 * Draw the globe for one view; returns where the middle of the Philippines is on screen. Context in CSS pixels.
 * `moving` draws coarser curves, for frames that are gone in a sixtieth of a second.
 */
export function drawGlobe(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  data: Land,
  view: View,
  look: Look,
  moving = false,
): [number, number] {
  ctx.clearRect(0, 0, w, h);
  const projection = geoOrthographic()
    .rotate([-view.lon, -view.lat])
    .scale(view.scale)
    .translate([view.x, view.y])
    .clipAngle(90)
    // Only what is on screen gets drawn.
    .clipExtent([
      [-8, -8],
      [w + 8, h + 8],
    ])
    .precision(moving ? 2.5 : 0.7);
  const path = geoPath(projection, ctx);

  if (look.sea > 0) {
    const sea = ctx.createRadialGradient(view.x, view.y, 0, view.x, view.y, view.scale);
    sea.addColorStop(0, rgb(SEA.deep, SEA.pale, look.tone));
    sea.addColorStop(0.92, rgb(SEA.deep, SEA.pale, look.tone * 0.9));
    sea.addColorStop(1, rgb(SEA_RIM.deep, SEA_RIM.pale, look.tone));
    ctx.globalAlpha = look.sea;
    ctx.fillStyle = sea;
    ctx.beginPath();
    ctx.arc(view.x, view.y, view.scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Land: muted sage, with a thin gold rim where the dawn light catches the coast.
  ctx.lineJoin = "round";
  const landColour = rgb(LAND.deep, LAND.pale, look.tone);
  if (look.world > 0) {
    ctx.globalAlpha = look.world;
    ctx.beginPath();
    path(data.world);
    ctx.fillStyle = landColour;
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 214, 140, 0.75)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (look.islands > 0 || look.coast > 0) {
    ctx.beginPath();
    path(data.islands);
    if (look.islands > 0) {
      ctx.globalAlpha = look.islands;
      ctx.fillStyle = landColour;
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 214, 140, 0.75)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    if (look.coast > 0) {
      // The coast: a fine navy line that thickens as the globe grows.
      ctx.globalAlpha = look.coast;
      ctx.strokeStyle = "rgb(105, 108, 148)";
      ctx.lineWidth = Math.max(1, (view.scale * Math.PI) / 180 / 35);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  if (look.haze) {
    // The air along the horizon: land fades out over the last sliver before the edge of the planet.
    const fade = ctx.createRadialGradient(view.x, view.y, view.scale * 0.989, view.x, view.y, view.scale);
    fade.addColorStop(0, "rgba(0, 0, 0, 0)");
    fade.addColorStop(1, "rgba(0, 0, 0, 0.85)");
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
  }
  return projection(PH_CENTRE) ?? [view.x, view.y];
}

/** Size a canvas at the device's pixel ratio (capped, 2 by default) and return its context in CSS pixels. */
export function fitCanvas(canvas: HTMLCanvasElement, w: number, h: number, maxRatio = 2) {
  const dpr = Math.min(maxRatio, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}
