import { px, type Painter } from './types';

/**
 * Wayfinding art (generated, not replaceable placeholders): the "!" over the
 * villagers who give directions, the dotted trail to a chosen building, the
 * arrow over its door and the warm glow on doors the player walks up to.
 */
const GOLD = 0xffd86b;
const GOLD_DARK = 0xd9a536;
const INK = 0x2b1d24;
const CREAM = 0xfff4c8;
const WHITE = 0xffffff;

/** Draws `fill` cells in `color` with a 1 px INK outline around them. */
function outlined(g: Parameters<Painter>[0], cells: ReadonlySet<string>, width: number, height: number, color: (x: number, y: number) => number): void {
  const has = (x: number, y: number) => cells.has(`${x},${y}`);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (has(x, y)) px(g, color(x, y), x, y);
      else if (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1)) px(g, INK, x, y);
    }
  }
}

/** Gold speech balloon with a "!" (9x12). Anchor bottom-centre (tip of the tail). */
export function guideMarkPainter(): Painter {
  return (g) => {
    const cells = new Set<string>();
    for (let y = 1; y <= 8; y++) for (let x = 1; x <= 7; x++) if (!((x === 1 || x === 7) && (y === 1 || y === 8))) cells.add(`${x},${y}`);
    cells.add('4,9');
    cells.add('4,10');
    outlined(g, cells, 9, 12, (x, y) => (y >= 7 || x === 7 ? GOLD_DARK : GOLD));
    // The "!".
    px(g, INK, 4, 2, 1, 4);
    px(g, INK, 4, 7);
    return { width: 9, height: 12 };
  };
}

/** One dot of the trail (5x5): a cream stone with a dark rim. Anchor centre. */
export function trailDotPainter(): Painter {
  return (g) => {
    px(g, INK, 1, 0, 3, 5);
    px(g, INK, 0, 1, 5, 3);
    px(g, CREAM, 1, 1, 3, 3);
    px(g, WHITE, 1, 1);
    return { width: 5, height: 5 };
  };
}

/** Gold arrow pointing down at a door (9x9). Anchor bottom-centre (the tip). */
export function guideArrowPainter(): Painter {
  return (g) => {
    const cells = new Set<string>();
    for (let y = 1; y <= 3; y++) for (let x = 3; x <= 5; x++) cells.add(`${x},${y}`);
    for (const [y, x0, x1] of [
      [4, 1, 7],
      [5, 2, 6],
      [6, 3, 5],
      [7, 4, 4],
    ]) {
      for (let x = x0; x <= x1; x++) cells.add(`${x},${y}`);
    }
    outlined(g, cells, 9, 9, (x) => (x >= 5 ? GOLD_DARK : GOLD));
    return { width: 9, height: 9 };
  };
}

/** Warm light spilling from a doorway (stepped, for ADD blending): `w` x `h` door. Anchor bottom-centre. */
export function doorGlowPainter(w: number, h: number): Painter {
  return (g) => {
    const width = w + 6;
    const height = h + 3;
    const steps = [0.3, 0.45, 0.65];
    steps.forEach((alpha, i) => {
      g.fillStyle(0xffc766, alpha);
      g.fillRect(i, i, width - 2 * i, height - i);
    });
    return { width, height };
  };
}
