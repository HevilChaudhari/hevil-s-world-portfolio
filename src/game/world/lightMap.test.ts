import { describe, expect, it } from 'vitest';
import { LIGHT_CELL, WARM_LIGHT, paintLightMap, poolStrength } from './lightMap';

const NIGHT: [number, number, number] = [0.5, 0.6, 0.8];
const at = (out: Uint8ClampedArray, cols: number, worldX: number, worldY: number) => {
  const o = (Math.floor(worldY / LIGHT_CELL) * cols + Math.floor(worldX / LIGHT_CELL)) * 4;
  return [out[o], out[o + 1], out[o + 2], out[o + 3]];
};

describe('poolStrength', () => {
  it('is full inside the light, steps down outwards and ends at the radius', () => {
    expect(poolStrength(0, 20)).toBe(1);
    expect(poolStrength(-3, 20)).toBe(1);
    let previous = 1;
    for (let d = 1; d < 20; d++) {
      const s = poolStrength(d, 20);
      expect(s).toBeLessThanOrEqual(previous);
      expect(s).toBeGreaterThan(0);
      previous = s;
    }
    expect(poolStrength(20, 20)).toBe(0);
    expect(poolStrength(50, 20)).toBe(0);
  });
});

describe('paintLightMap', () => {
  const cols = 40;
  const rows = 30;
  const lamp = { x: 38, y: 28, w: 4, h: 4, radius: 16 };

  it('is the plain tint without glow', () => {
    const out = new Uint8ClampedArray(cols * rows * 4);
    paintLightMap(out, cols, rows, NIGHT, 0, [lamp]);
    expect(at(out, cols, 40, 30)).toEqual([128, 153, 204, 255]);
  });

  it('lights the lamp fully, its pool partly, and leaves far cells at the tint', () => {
    const out = new Uint8ClampedArray(cols * rows * 4);
    paintLightMap(out, cols, rows, NIGHT, 1, [lamp]);
    expect(at(out, cols, 40, 30).slice(0, 3)).toEqual(WARM_LIGHT.map((c) => Math.round(c * 255)));
    const pool = at(out, cols, 40 + 8, 30);
    expect(pool[0]).toBeGreaterThan(128);
    expect(pool[0]).toBeLessThan(255);
    expect(at(out, cols, 2, 2)).toEqual([128, 153, 204, 255]);
  });

  it('never darkens: every cell is at least the tint', () => {
    const out = new Uint8ClampedArray(cols * rows * 4);
    paintLightMap(out, cols, rows, NIGHT, 0.6, [lamp, { x: 0, y: 0, w: 10, h: 9, radius: 10 }]);
    for (let i = 0; i < cols * rows; i++) {
      expect(out[i * 4]).toBeGreaterThanOrEqual(128);
      expect(out[i * 4 + 2]).toBeGreaterThanOrEqual(Math.min(204, Math.round(WARM_LIGHT[2] * 255)));
    }
  });
});
