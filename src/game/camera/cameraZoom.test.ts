import { describe, expect, it } from 'vitest';
import { TOUCH_MIN_VISIBLE_WIDTH, computeRenderResolution, computeRenderScale, computeZoomLevels, scrollForAnchor, snapZoom, stepZoom } from './cameraZoom';

const WORLD = { width: 1152, height: 928 };

describe('computeZoomLevels', () => {
  it('picks whole zooms that show about 480x300 of the village', () => {
    expect(computeZoomLevels(1920, 1000, WORLD.width, WORLD.height).gameplay).toBe(4);
    expect(computeZoomLevels(1584, 805, WORLD.width, WORLD.height).gameplay).toBe(3);
    for (const [w, h] of [
      [1920, 1000],
      [1366, 650],
      [1280, 720],
      [2560, 1300],
      [844, 390],
    ]) {
      const levels = computeZoomLevels(w, h, WORLD.width, WORLD.height);
      expect(Number.isInteger(levels.gameplay)).toBe(true);
      expect(levels.intro).toBeGreaterThan(levels.gameplay);
      expect(levels.min).toBeLessThanOrEqual(levels.gameplay);
      expect(levels.max).toBeGreaterThan(levels.gameplay);
    }
  });

  it('never zooms out far enough to show past the map edges', () => {
    for (const [w, h] of [
      [1920, 1000],
      [2560, 1440],
      [390, 844],
    ]) {
      const { min } = computeZoomLevels(w, h, WORLD.width, WORLD.height);
      expect(w / min).toBeLessThanOrEqual(WORLD.width);
      expect(h / min).toBeLessThanOrEqual(WORLD.height);
    }
  });

  it('keeps enough of the village visible across on portrait phones', () => {
    const levels = computeZoomLevels(390, 730, WORLD.width, WORLD.height);
    expect(390 / levels.gameplay).toBeGreaterThanOrEqual(180);
  });

  it('never returns a zoom below 1, even for an unmeasured canvas', () => {
    const levels = computeZoomLevels(0, 0, WORLD.width, WORLD.height);
    expect(levels.min).toBeGreaterThanOrEqual(1);
    expect(levels.gameplay).toBeGreaterThanOrEqual(1);
  });
});

describe('stepZoom / snapZoom', () => {
  const levels = { min: 3, max: 7 };
  it('steps one whole level and clamps', () => {
    expect(stepZoom(4, 1, levels)).toBe(5);
    expect(stepZoom(4, -1, levels)).toBe(3);
    expect(stepZoom(3, -1, levels)).toBe(3);
    expect(stepZoom(7, 1, levels)).toBe(7);
    expect(stepZoom(4.4, 1, levels)).toBe(5);
    expect(stepZoom(4.4, -1, levels)).toBe(4);
  });
  it('snaps a pinch to the nearest allowed level', () => {
    expect(snapZoom(4.6, levels)).toBe(5);
    expect(snapZoom(1.2, levels)).toBe(3);
  });
});

describe('scrollForAnchor', () => {
  it('keeps the anchored world point under the same screen point', () => {
    const width = 1000;
    for (const zoom of [2, 3.5, 6]) {
      const scroll = scrollForAnchor(500, 250, zoom, width);
      const worldViewX = scroll + width / 2 - width / (2 * zoom);
      expect(worldViewX + 250 / zoom).toBeCloseTo(500);
    }
  });
});

describe('computeRenderScale', () => {
  it('halves the canvas resolution only on very large viewports', () => {
    expect(computeRenderScale(1920, 1080)).toBe(1);
    expect(computeRenderScale(3840, 2160)).toBe(2);
  });
});

describe('computeRenderResolution', () => {
  it('keeps one canvas px per CSS px on desktop (half on huge viewports)', () => {
    expect(computeRenderResolution(1920, 1000, 1, false)).toEqual({ width: 1920, height: 1000, pxPerCss: 1 });
    expect(computeRenderResolution(1440, 900, 2, false).pxPerCss).toBe(1);
    expect(computeRenderResolution(3000, 1600, 1, false)).toEqual({ width: 1500, height: 800, pxPerCss: 0.5 });
  });

  it('renders touch screens at a whole fraction of the device pixels', () => {
    for (const [w, h, dpr] of [
      [390, 844, 2.75],
      [412, 915, 2.625],
      [390, 844, 3],
      [360, 800, 2],
      [375, 667, 2],
      [844, 390, 2.75],
      [820, 1180, 2],
    ]) {
      const r = computeRenderResolution(w, h, dpr, true);
      const step = dpr / r.pxPerCss;
      expect(Number.isInteger(Math.round(step * 1e6) / 1e6)).toBe(true);
      // The canvas covers the host (within a device pixel of rounding).
      expect(Math.abs(r.width / r.pxPerCss - w)).toBeLessThan(1);
      expect(r.width * r.height).toBeLessThanOrEqual(3_700_000);
    }
  });

  it('ignores a reported device size that does not match the DPR', () => {
    expect(computeRenderResolution(390, 844, 2.75, true, { width: 390, height: 844 }).width).toBe(537);
    expect(computeRenderResolution(390, 844, 2.75, true, { width: 1072, height: 2321 }).width).toBe(536);
  });

  it('gives portrait phones a balanced gameplay view (~240-330 world px across)', () => {
    for (const [w, h, dpr] of [
      [390, 844, 2.75],
      [412, 915, 2.625],
      [390, 844, 3],
      [360, 800, 2],
      [375, 667, 2],
      [430, 932, 3],
    ]) {
      const r = computeRenderResolution(w, h, dpr, true);
      const { gameplay } = computeZoomLevels(r.width, r.height, WORLD.width, WORLD.height, TOUCH_MIN_VISIBLE_WIDTH);
      const across = r.width / gameplay;
      expect(across).toBeGreaterThanOrEqual(TOUCH_MIN_VISIBLE_WIDTH);
      expect(across).toBeLessThanOrEqual(330);
    }
  });
});
