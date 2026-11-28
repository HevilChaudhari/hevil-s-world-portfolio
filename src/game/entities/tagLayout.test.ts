import { describe, expect, it } from 'vitest';
import { stackTags } from './tagLayout';

const overlaps = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

describe('stackTags', () => {
  it('leaves separate tags alone', () => {
    expect(
      stackTags([
        { x: 0, y: 0, w: 20, h: 8 },
        { x: 40, y: 0, w: 20, h: 8 },
      ]),
    ).toEqual([0, 0]);
  });

  it('lifts the tag of the character further back above the one in front', () => {
    const boxes = [
      { x: 0, y: 100, w: 30, h: 8 }, // in front (larger y)
      { x: 10, y: 96, w: 30, h: 8 }, // behind
    ];
    const lift = stackTags(boxes);
    expect(lift[0]).toBe(0);
    expect(lift[1]).toBeGreaterThan(0);
    const moved = boxes.map((b, i) => ({ ...b, y: b.y - lift[i] }));
    expect(overlaps(moved[0], moved[1])).toBe(false);
  });

  it('untangles a crowd', () => {
    const boxes = Array.from({ length: 5 }, (_, i) => ({ x: i * 3, y: 200 - i, w: 30, h: 8 }));
    const lift = stackTags(boxes);
    const moved = boxes.map((b, i) => ({ ...b, y: b.y - lift[i] }));
    for (let i = 0; i < moved.length; i++) for (let j = i + 1; j < moved.length; j++) expect(overlaps(moved[i], moved[j])).toBe(false);
  });
});
