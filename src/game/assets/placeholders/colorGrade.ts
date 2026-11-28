import type Phaser from 'phaser';

/**
 * Colour grading for every painted texture (tiles, buildings, props,
 * villagers): richer saturation and more contrast, so the village reads
 * crisper. Applied once when a texture is generated, so it costs nothing per
 * frame. Real image files (the player sheet) are not graded.
 * Tune here: 1 = unchanged.
 */
export const GRADE = { saturation: 1.22, contrast: 1.14 } as const;

const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

/** Graded version of a 0xRRGGBB colour. */
export function gradeColor(color: number, grade: { saturation: number; contrast: number } = GRADE): number {
  const r = (color >> 16) & 255;
  const g = (color >> 8) & 255;
  const b = color & 255;
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  const out = [r, g, b].map((c) => {
    const saturated = luma + (c - luma) * grade.saturation;
    return clamp((saturated - 128) * grade.contrast + 128);
  });
  return (out[0] << 16) | (out[1] << 8) | out[2];
}

/** A Graphics stand-in that grades every fill colour before drawing. */
export function gradedGraphics(g: Phaser.GameObjects.Graphics): Phaser.GameObjects.Graphics {
  const proxy = {
    fillStyle(color: number, alpha?: number) {
      g.fillStyle(gradeColor(color), alpha);
      return proxy;
    },
    fillRect(x: number, y: number, w: number, h: number) {
      g.fillRect(x, y, w, h);
      return proxy;
    },
  };
  return proxy as unknown as Phaser.GameObjects.Graphics;
}
