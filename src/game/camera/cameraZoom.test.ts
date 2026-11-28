import { describe, expect, it } from 'vitest';
import { cameraBoundsTop, computeRenderScale, computeZoomLevels, scrollForAnchor, snapZoom, stepZoom } from './cameraZoom';

const WORLD_HEIGHT = 272;

describe('computeZoomLevels', () => {
  it('picks whole zooms that show the village without much empty sky', () => {
    for (const [w, h] of [
      [1920, 1000],
      [1366, 650],
      [1280, 720],
      [2560, 1300],
      [844, 390],
    ]) {
      const levels = computeZoomLevels(w, h, WORLD_HEIGHT);
      expect(Number.isInteger(levels.gameplay)).toBe(true);
      expect(h / levels.gameplay).toBeLessThanOrEqual(WORLD_HEIGHT + 40);
      expect(levels.intro).toBeGreaterThan(levels.gameplay);
      expect(levels.min).toBeLessThanOrEqual(levels.gameplay);
      expect(levels.max).toBeGreaterThan(levels.gameplay);
    }
    expect(computeZoomLevels(1920, 1000, WORLD_HEIGHT).gameplay).toBe(4);
  });

  it('keeps enough of the village visible across on portrait phones', () => {
    const levels = computeZoomLevels(390, 730, WORLD_HEIGHT);
    expect(390 / levels.gameplay).toBeGreaterThanOrEqual(180);
    expect(levels.gameplay).toBeGreaterThanOrEqual(1);
  });

  it('never returns a zoom below 1, even for an unmeasured canvas', () => {
    const levels = computeZoomLevels(0, 0, WORLD_HEIGHT);
    expect(levels.min).toBeGreaterThanOrEqual(1);
    expect(levels.gameplay).toBeGreaterThanOrEqual(1);
  });
});

describe('cameraBoundsTop', () => {
  it('adds sky above the village only when the view is taller than the world', () => {
    expect(cameraBoundsTop(250, 1, WORLD_HEIGHT)).toBe(0);
    expect(cameraBoundsTop(1000, 3, WORLD_HEIGHT)).toBe(WORLD_HEIGHT - 334);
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
