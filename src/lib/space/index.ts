/* O7-Animations: space. Remember to import "./space.css" once. */
export { SpaceBackdrop, type SpaceBackdropProps } from "./SpaceBackdrop";
export { DawnOrbitBackdrop, turnEarth, EARTH_TURN_MS, type DawnOrbitBackdropProps } from "./DawnOrbitBackdrop";
export { SkyStage, SKY_FOLLOWERS, fadeThemeColours, type SkyName, type SkyStageProps } from "./SkyStage";
export { createWarp, playWarp, type Warp, type WarpOptions } from "./warpField";
export { createSkyStreaks } from "./skyStreaks";
export { EventHorizonOverlay, runEventHorizon, isCrossing } from "./EventHorizon";
export { HorizonBox, type HorizonBoxProps } from "./HorizonBox";
export { StarrySky, type StarrySkyProps } from "./StarrySky";
export { MorphingStar, STAR_NAMES, type StarName, type MorphingStarProps } from "./MorphingStar";
export { STAR_SHAPES, SKY_VARIANTS, randomSkyShape, skyShape, sparkle } from "./skyShapes";
export type { SkyVariant, StarShape, SkyShape } from "./skyShapes";
export { PH_CENTRE, WEST_CENTRE, loadLand, drawGlobe, restView, between, fitCanvas, type View, type LonLat } from "./globe";
