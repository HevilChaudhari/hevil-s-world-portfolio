import type Phaser from 'phaser';

export interface PainterResult {
  width: number;
  height: number;
  /** When set, the texture is sliced into numbered frames of this size (left to right). */
  frameWidth?: number;
  frameHeight?: number;
}

/** Draws one placeholder texture into a Graphics object at (0, 0). */
export type Painter = (g: Phaser.GameObjects.Graphics) => PainterResult;

/** Fills a single rectangle; shorthand that keeps pixel-art painters compact. */
export function px(g: Phaser.GameObjects.Graphics, color: number, x: number, y: number, w = 1, h = 1): void {
  g.fillStyle(color).fillRect(x, y, w, h);
}

/** Pixel-exact filled ellipse (scanline rectangles, no antialiasing). */
export function ellipse(g: Phaser.GameObjects.Graphics, color: number, cx: number, cy: number, rx: number, ry: number, alpha = 1): void {
  g.fillStyle(color, alpha);
  for (let y = -ry; y < ry; y += 1) {
    const t = (y + 0.5) / ry;
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - t * t)));
    if (half > 0) g.fillRect(cx - half, cy + y, half * 2, 1);
  }
}

/** Cheap deterministic hash in [0, 1) for scattering pixels in painters. */
export function hash(x: number, y: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Wraps a Graphics so px()/ellipse() draw mirrored horizontally inside the
 * frame [ox, ox + width): used to paint left-facing frames from right-facing code.
 */
export function mirrored(g: Phaser.GameObjects.Graphics, ox: number, width: number): Phaser.GameObjects.Graphics {
  const proxy = {
    fillStyle(color: number, alpha?: number) {
      g.fillStyle(color, alpha);
      return proxy;
    },
    fillRect(x: number, y: number, w: number, h: number) {
      g.fillRect(2 * ox + width - x - w, y, w, h);
      return proxy;
    },
  };
  return proxy as unknown as Phaser.GameObjects.Graphics;
}
