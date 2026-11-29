/**
 * Shelf packing for the runtime texture atlas (pure, no Phaser; tested in
 * atlasPacking.test.ts). Rectangles are sorted tallest first and laid out left
 * to right in rows ("shelves"); a rectangle that doesn't fit opens a new shelf,
 * and a shelf that doesn't fit opens a new page. Every rectangle keeps `padding`
 * transparent pixels to its right and below, so sampling never bleeds into a
 * neighbour.
 */

export interface PackItem {
  key: string;
  width: number;
  height: number;
}

export interface PackPlacement {
  page: number;
  x: number;
  y: number;
}

export interface PackResult {
  placements: Map<string, PackPlacement>;
  /** Used size of each page (trimmed to its contents). */
  pages: { width: number; height: number }[];
  /** Items larger than a page: not packed. */
  skipped: string[];
}

export function packShelves(items: readonly PackItem[], pageSize: number, padding = 2): PackResult {
  const placements = new Map<string, PackPlacement>();
  const pages: { width: number; height: number }[] = [];
  const skipped: string[] = [];
  const sorted = [...items].sort((a, b) => b.height - a.height || b.width - a.width || (a.key < b.key ? -1 : 1));

  let page = -1;
  let x = 0;
  let shelfY = 0;
  let shelfHeight = 0;
  const newPage = () => {
    page += 1;
    pages.push({ width: 0, height: 0 });
    x = 0;
    shelfY = 0;
    shelfHeight = 0;
  };

  for (const item of sorted) {
    const w = item.width + padding;
    const h = item.height + padding;
    if (item.width <= 0 || item.height <= 0 || item.width > pageSize || item.height > pageSize) {
      skipped.push(item.key);
      continue;
    }
    if (page < 0) newPage();
    if (x + item.width > pageSize) {
      // Next shelf.
      shelfY += shelfHeight;
      x = 0;
      shelfHeight = 0;
    }
    if (shelfY + item.height > pageSize) newPage();
    placements.set(item.key, { page, x, y: shelfY });
    const used = pages[page];
    used.width = Math.max(used.width, x + item.width);
    used.height = Math.max(used.height, shelfY + item.height);
    x += w;
    shelfHeight = Math.max(shelfHeight, h);
  }
  return { placements, pages, skipped };
}
