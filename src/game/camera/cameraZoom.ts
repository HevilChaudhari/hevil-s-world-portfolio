/**
 * Camera zoom policy (pure, no Phaser). The canvas is the size of the browser
 * viewport and the Phaser camera does all the scaling, so these levels decide
 * how much of the village is visible. Settled zooms are whole numbers, which
 * keeps every pixel-art texel the same size on screen.
 */

/** Roughly how much of the village (world px) the gameplay zoom aims to show. */
const TARGET_VIEW = { width: 480, height: 300 };
/** Narrow (portrait) screens still see at least this many world px across. */
const MIN_VISIBLE_WIDTH = 180;
/**
 * Touch screens rendered at device resolution (computeRenderResolution) see at
 * least this much: a portrait phone gets ~240-300 world px across instead of
 * the cramped ~195 of a CSS-pixel canvas, characters still clearly readable.
 */
export const TOUCH_MIN_VISIBLE_WIDTH = 240;
/** How many whole steps the visitor can zoom in past the gameplay zoom, and out. */
const ZOOM_IN_STEPS = 3;
const ZOOM_OUT_STEPS = 2;

export interface ZoomLevels {
  /** Default gameplay zoom (whole number). */
  gameplay: number;
  /** Close-up zoom used by the opening circle (whole number). */
  intro: number;
  /** Mouse-wheel / pinch limits (whole numbers). */
  min: number;
  max: number;
}

/**
 * Zoom levels for a canvas of viewWidth x viewHeight over a world of
 * worldWidth x worldHeight. No level ever shows more than the map, so the
 * camera never reveals anything outside the village.
 */
export function computeZoomLevels(viewWidth: number, viewHeight: number, worldWidth: number, worldHeight: number, minVisibleWidth = MIN_VISIBLE_WIDTH): ZoomLevels {
  const w = Math.max(1, viewWidth);
  const h = Math.max(1, viewHeight);
  // Smallest whole zoom at which the view still fits inside the map.
  const fit = Math.max(1, Math.ceil(Math.max(w / worldWidth, h / worldHeight) - 1e-9));
  const byArea = Math.round(Math.max(w / TARGET_VIEW.width, h / TARGET_VIEW.height));
  // On narrow screens keep enough of the village visible side to side.
  const byWidth = Math.max(1, Math.floor(w / minVisibleWidth));
  const gameplay = Math.max(fit, Math.min(byArea, byWidth));
  return {
    gameplay,
    intro: Math.max(gameplay + 1, Math.round(gameplay * 1.75)),
    min: Math.max(fit, gameplay - ZOOM_OUT_STEPS),
    max: gameplay + ZOOM_IN_STEPS,
  };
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

/** Canvas px above which we render at a lower resolution (fill rate). */
const MAX_CANVAS_AREA = 3_700_000;
/** High-density screens: aim for about this many canvas px per CSS px. */
const DENSE_PX_PER_CSS = 1.4;

/** Canvas resolution divisor: very large viewports render at half resolution. */
export function computeRenderScale(cssWidth: number, cssHeight: number): number {
  return cssWidth * cssHeight > MAX_CANVAS_AREA ? 2 : 1;
}

/** How the canvas maps to the page; the React host keeps it in the game registry (REGISTRY_KEYS.display). */
export interface DisplayInfo {
  /** Canvas px per CSS px (RenderResolution.pxPerCss). */
  pxPerCss: number;
  /** The visitor uses touch (on-screen controls, finger drags). */
  touch: boolean;
}

export const DEFAULT_DISPLAY: DisplayInfo = { pxPerCss: 1, touch: false };

/**
 * Multiplier for sizes given in CSS px that the game draws or measures in
 * canvas px (insets that must clear React's bars, drag thresholds). Never
 * below 1, so huge half-resolution desktops keep today's sizes.
 */
export const uiScaleFor = (display: DisplayInfo): number => Math.max(1, display.pxPerCss);

/** World px a gameplay view must show across: wider on high-density touch screens. */
export const minVisibleWidthFor = (display: DisplayInfo): number | undefined => (display.touch && display.pxPerCss > 1 ? TOUCH_MIN_VISIBLE_WIDTH : undefined);

export interface RenderResolution {
  /** Canvas size (canvas px). */
  width: number;
  height: number;
  /** Canvas px per CSS px (the CSS zoom of the canvas is 1 / pxPerCss). */
  pxPerCss: number;
}

/**
 * Canvas size for a host of cssWidth x cssHeight.
 *
 * Default (desktop): one canvas px per CSS px (half on huge viewports).
 *
 * `dense` (touch screens with devicePixelRatio >= 1.5): the canvas is a whole
 * fraction of the real device pixels (1/1, 1/2, 1/3...), chosen so there are
 * about 1.4 canvas px per CSS px. Every canvas px is then an exact block of
 * device pixels and, with whole camera zooms, every texel too: crisp, even
 * pixels instead of a CSS-px canvas stretched by 2.75. It also gives the zoom
 * finer steps, so a portrait phone can show ~270 world px across rather than
 * jumping between ~195 and ~390. `device` is the exact device-pixel size when
 * the browser reports it (ResizeObserver devicePixelContentBoxSize).
 */
export function computeRenderResolution(
  cssWidth: number,
  cssHeight: number,
  dpr: number,
  dense: boolean,
  device?: { width: number; height: number } | null,
): RenderResolution {
  const cssW = Math.max(1, cssWidth);
  const cssH = Math.max(1, cssHeight);
  if (!dense || dpr < 1.5) {
    const scale = computeRenderScale(cssW, cssH);
    return { width: Math.ceil(cssW / scale), height: Math.ceil(cssH / scale), pxPerCss: 1 / scale };
  }
  // Trust the reported device size only when it agrees with CSS size x DPR (emulators report CSS px there).
  const agrees = (reported: number, css: number) => Math.abs(reported - css * dpr) <= Math.max(2, css * dpr * 0.02);
  const exact = device && agrees(device.width, cssW) && agrees(device.height, cssH) ? device : null;
  const deviceW = exact?.width ?? Math.round(cssW * dpr);
  const deviceH = exact?.height ?? Math.round(cssH * dpr);
  let step = Math.max(1, Math.round(dpr / DENSE_PX_PER_CSS));
  while ((deviceW / step) * (deviceH / step) > MAX_CANVAS_AREA) step += 1;
  return { width: Math.max(1, Math.round(deviceW / step)), height: Math.max(1, Math.round(deviceH / step)), pxPerCss: dpr / step };
}

export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeInQuad = (t: number) => t * t;
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
