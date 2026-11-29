import { describe, expect, it } from 'vitest';
import { packShelves, type PackItem } from './atlasPacking';

const overlaps = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function check(items: PackItem[], pageSize: number, padding: number) {
  const result = packShelves(items, pageSize, padding);
  const rects = items
    .filter((i) => result.placements.has(i.key))
    .map((i) => {
      const p = result.placements.get(i.key)!;
      // Include the padding: padded boxes must not overlap either.
      return { page: p.page, x: p.x, y: p.y, w: i.width + padding, h: i.height + padding, item: i };
    });
  for (const r of rects) {
    expect(r.x + r.item.width).toBeLessThanOrEqual(pageSize);
    expect(r.y + r.item.height).toBeLessThanOrEqual(pageSize);
    expect(r.x + r.item.width).toBeLessThanOrEqual(result.pages[r.page].width);
    expect(r.y + r.item.height).toBeLessThanOrEqual(result.pages[r.page].height);
  }
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      if (rects[i].page === rects[j].page) expect(overlaps(rects[i], rects[j])).toBe(false);
    }
  }
  return result;
}

describe('packShelves', () => {
  it('places every item without overlaps (padding included)', () => {
    const items: PackItem[] = [];
    for (let i = 0; i < 22; i++) items.push({ key: `sheet-${i}`, width: 1100, height: 36 });
    items.push({ key: 'player', width: 960, height: 36 }, { key: 'castle', width: 176, height: 128 });
    for (let i = 0; i < 60; i++) items.push({ key: `small-${i}`, width: 8 + ((i * 7) % 70), height: 6 + ((i * 5) % 40) });
    const result = check(items, 2048, 2);
    expect(result.skipped).toEqual([]);
    expect(result.pages).toHaveLength(1);
  });

  it('opens a new page when one is full and skips items larger than a page', () => {
    const items = Array.from({ length: 10 }, (_, i) => ({ key: `k${i}`, width: 60, height: 60 }));
    items.push({ key: 'huge', width: 200, height: 10 });
    const result = check(items, 128, 2);
    expect(result.skipped).toEqual(['huge']);
    expect(result.pages.length).toBeGreaterThan(1);
    expect(result.placements.size).toBe(10);
  });
});
