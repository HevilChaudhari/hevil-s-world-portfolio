/**
 * Camera zoom policy (pure, no Phaser). The canvas is the size of the browser
 * viewport and the Phaser camera does all the scaling, so these levels decide
 * how much of the village is visible. Settled zooms are whole numbers, which
 * keeps every pixel-art texel the same size on screen.
 */

/** Sky (world px) we accept above the village when a screen is taller than the world. */
const SKY_HEADROOM = 40;
/** Never zoom out so far that more than this much empty sky shows. */
const MAX_SKY_HEADROOM = 200;
/** Narrow (portrait) screens still see at least this many world px across. */
const MIN_VISIBLE_WIDTH = 180;
/** How many whole steps the visitor can zoom in past the gameplay zoom. */
const ZOOM_IN_STEPS = 3;

export interface ZoomLevels {
  /** Default gameplay zoom (whole number). */
  gameplay: number;
  /** Close-up zoom used by the opening circle (whole number). */
  intro: number;
  /** Mouse-wheel / pinch limits (whole numbers). */
  min: number;
  max: number;
}

export function computeZoomLevels(viewWidth: number, viewHeight: number, worldHeight: number): ZoomLevels {
  const w = Math.max(1, viewWidth);
  const h = Math.max(1, viewHeight);
  // Smallest zoom that shows the village without much empty sky...
  const byHeight = Math.ceil(h / (worldHeight + SKY_HEADROOM));
  // ...but on narrow screens keep enough of the village visible side to side.
  const byWidth = Math.floor(w / MIN_VISIBLE_WIDTH);
  const gameplay = Math.max(1, Math.min(byHeight, byWidth));
  const floor = Math.max(1, Math.ceil(h / (worldHeight + MAX_SKY_HEADROOM)));
  const min = Math.min(gameplay, Math.max(floor, gameplay - 1));
  return {
    gameplay,
    intro: Math.max(gameplay + 1, Math.round(gameplay * 1.75)),
    min,
    max: gameplay + ZOOM_IN_STEPS,
  };
}

/**
 * Top edge (world y, <= 0) of the camera bounds: when the screen shows more
 * world height than the village has at the minimum zoom, the extra is sky
 * above the village, never empty space below the ground.
 */
export function cameraBoundsTop(viewHeight: number, minZoom: number, worldHeight: number): number {
  return Math.min(0, worldHeight - Math.ceil(viewHeight / minZoom));
}

/** Next whole zoom level one wheel/pinch step in `direction` (+1 in, -1 out), clamped. */
export function stepZoom(current: number, direction: 1 | -1, levels: Pick<ZoomLevels, 'min' | 'max'>): number {
  const base = direction > 0 ? Math.floor(current + 1e-6) : Math.ceil(current - 1e-6);
  return Math.min(levels.max, Math.max(levels.min, base + direction));
}

/** Clamps and rounds a free (pinch) zoom to the nearest allowed whole level. */
export function snapZoom(zoom: number, levels: Pick<ZoomLevels, 'min' | 'max'>): number {
  return Math.min(levels.max, Math.max(levels.min, Math.round(zoom)));
}

/**
 * Camera scrollX that keeps world point `anchorWorldX` under screen x `anchorScreenX`
 * at `zoom` (Phaser cameras zoom about their centre: worldView.x = scrollX + w/2 - w/(2*zoom)).
 */
export function scrollForAnchor(anchorWorldX: number, anchorScreenX: number, zoom: number, viewSize: number): number {
  return anchorWorldX - anchorScreenX / zoom - viewSize / 2 + viewSize / (2 * zoom);
}

/** Canvas resolution divisor: very large viewports render at half resolution. */
export function computeRenderScale(cssWidth: number, cssHeight: number): number {
  return cssWidth * cssHeight > 3_700_000 ? 2 : 1;
}

export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeInQuad = (t: number) => t * t;
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
