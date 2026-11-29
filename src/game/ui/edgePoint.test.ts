import { describe, expect, it } from 'vitest';
import { edgePoint, spreadColumns, type EdgeBox } from './edgePoint';

describe('edgePoint', () => {
  it('is null for targets on screen', () => {
    expect(edgePoint(800, 600, 400, 300, 10)).toBeNull();
    expect(edgePoint(800, 600, 0, 600, 10)).toBeNull();
  });

  it('sits on the inset edge in the direction of the target', () => {
    expect(edgePoint(800, 600, 2000, 300, 10)).toEqual({ x: 790, y: 300, angle: 0 });
    const up = edgePoint(800, 600, 400, -500, 10)!;
    expect(up.x).toBeCloseTo(400);
    expect(up.y).toBeCloseTo(10);
    const corner = edgePoint(800, 600, -400, -300, 10)!;
    expect(corner.x).toBeGreaterThanOrEqual(10);
    expect(corner.y).toBeGreaterThanOrEqual(10);
    expect(Math.min(corner.x, corner.y)).toBeCloseTo(10);
  });
});

describe('spreadColumns', () => {
  const apply = (boxes: EdgeBox[], minY: number, maxY: number) => {
    const offsets = spreadColumns(boxes, minY, maxY);
    return boxes.map((b, i) => ({ ...b, y: b.y + offsets[i] }));
  };
  const overlap = (a: EdgeBox, b: EdgeBox) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  it('separates a column of badges and keeps them inside the free area', () => {
    // Six badges wanting nearly the same spot on the right edge of a tall phone screen.
    const boxes = [300, 320, 330, 600, 610, 900].map((y) => ({ x: 450, y, w: 80, h: 90 }));
    const placed = apply(boxes, 40, 1100);
    for (let i = 0; i < placed.length; i++) {
      expect(placed[i].y).toBeGreaterThanOrEqual(40);
      expect(placed[i].y + placed[i].h).toBeLessThanOrEqual(1100);
      for (let j = i + 1; j < placed.length; j++) expect(overlap(placed[i], placed[j])).toBe(false);
    }
  });

  it('keeps the order of the badges and leaves separate columns alone', () => {
    const boxes = [
      { x: 0, y: 100, w: 80, h: 90 },
      { x: 0, y: 120, w: 80, h: 90 },
      { x: 300, y: 110, w: 80, h: 90 },
    ];
    const placed = apply(boxes, 0, 1000);
    expect(placed[0].y).toBeLessThan(placed[1].y);
    expect(placed[2].y).toBe(110);
  });

  it('pushes a column that runs past the bottom back up', () => {
    const placed = apply([{ x: 0, y: 950, w: 10, h: 40 }, { x: 0, y: 960, w: 10, h: 40 }], 0, 1000);
    expect(placed[1].y + 40).toBeLessThanOrEqual(1000);
    expect(overlap(placed[0], placed[1])).toBe(false);
  });
});
