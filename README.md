# O7-Animations

Reusable animations and visuals built on [anime.js](https://animejs.com), with a showcase site to try each one.
Each piece plays in its own box, with live settings and copyable code, so it can be dropped into other projects.

## Pages

| Page | What's on it |
|---|---|
| **01 · Space** | Deep Space and Dawn Orbit skies, the telescope jump between them, the Earth turn, the warp field, the event horizon, a starry sky and morphing stars. Each plays in its own box, with sliders for its settings and copy-ready code that follows them. |

More pages (interface, text, data) will follow.

## Run the showcase

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check, then build to dist/
```

The live showcase is hosted on Vercel: import the repo there and it is detected as a Vite project (build `npm run build`, output `dist`).

## Use the animations

The library lives in [`src/lib`](src/lib). It is React + TypeScript, and needs `animejs`, plus `d3-geo`, `topojson-client` and `world-atlas` for the Dawn Orbit globe. The easiest way to get code for one effect is the showcase: set its sliders, then copy the code under them.

Install from git (your bundler must compile TypeScript, as Vite does), then import the styles once:

```bash
npm install github:IO7477/O7-Animations
```

```tsx
import "o7-animations/space.css";
import { SkyStage, HorizonBox, StarrySky } from "o7-animations";
```

Or copy `src/lib` into your project and import from there.

### Space

| Export | What it does |
|---|---|
| `<SpaceBackdrop farDuration nearDuration twinkle starColor haze drift />` | Deep space: two depths of drifting stars over a faint haze. Pauses off screen. |
| `<DawnOrbitBackdrop place cloudPeriod sunPulse twinkle sun clouds stars />` | Orbit at sunrise over the real Earth. Plays a sunrise on mount; the paces change live. |
| `turnEarth(to, { dir, duration, within, ease, streaks })` | Spins the Dawn Orbit planet to another place, with the sky smearing into streaks. `within` limits it to the planets inside one element. |
| `<SkyStage theme followers onArrive contained speed eyepiece atmosphere warp />` | Sky (full-screen, or inside a box with `contained`) that switches between `"dark"` and `"dawn"` with the telescope jump: eyepiece, atmosphere layers and a hyperspeed warp. `onArrive` fires when the page's colours should change. |
| `fadeThemeColours()` | Adds `html.theme-shifting` for 750 ms so your CSS can fade colours instead of snapping. |
| `playWarp(canvas, { duration, heading, stars, topSpeed, colors, shutter })` / `createWarp(canvas, { stars, topSpeed, colors, shutter })` | The hyperspeed warp field on any canvas; it sizes itself to the canvas's box. |
| `<HorizonBox view dir speed hot cool streaks sky disc>` | A black hole inside a box: when `view` changes, the box's content falls in as one piece and the new content spins out. |
| `<EventHorizonOverlay />` + `runEventHorizon(update, dir)` | The same crossing for the whole page, using View Transitions. Returns `false` when unsupported so you can fall back. |
| `<StarrySky pole seed speed meteors color trails density variant />` | A living night sky for any positioned box. `variant` picks the bigger stars' shape: `"mixed"` (original), `"sparkle"`, `"burst"`, `"cross"`, `"classic"`, `"named"` (the Morphing star outlines) or `"dots"`. Add `className="is-dawn"` for a light background. |
| `<MorphingStar name size color breath ease orbit halo />` | A hand-drawn star that breathes between two outlines and springs a turn on hover. Nine variants: `POLARIS`, `SOL`, `AERIS`, `AQUARIUS`, `ANTARES`, `VEGA`, `SIRIUS`, `NOVA`, `RIGEL` (`STAR_NAMES`). |

Every sky fills its positioned parent, so each one works full-screen or inside a card. In the showcase, each card's **Settings and code** panel has sliders, dropdowns, colour pickers and switches; the code below them always matches the current settings.

All of them check `prefers-reduced-motion` and stay still when it is on.

## Credits

- [anime.js](https://github.com/juliangarnier/anime) by Julian Garnier, MIT License. Every animation here runs on it.
- [d3-geo](https://github.com/d3/d3-geo), [topojson-client](https://github.com/topojson/topojson-client) and [world-atlas](https://github.com/topojson/world-atlas) by Mike Bostock, ISC License.
- Coastlines from [Natural Earth](https://www.naturalearthdata.com/) (public domain).

Full license texts are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
