import type Phaser from 'phaser';

/** Space added around each tile by extrudeTileset: Tiled-style margin and spacing for addTilesetImage. */
export const EXTRUDE = { margin: 1, spacing: 2 } as const;

/**
 * Copies a tileset texture with every tile's edge pixels repeated 1 px outward.
 * At sub-pixel camera positions the GPU can sample just past a tile's edge; in
 * the packed tileset that is the neighbouring tile (a 1 px line of water or sky
 * across the grass). With the extruded copy it samples the same colour again.
 * Returns the new texture key (created once per game).
 */
export function extrudeTileset(scene: Phaser.Scene, sourceKey: string, tileSize: number): string {
  const key = `${sourceKey}-extruded`;
  if (scene.textures.exists(key)) return key;
  const source = scene.textures.get(sourceKey).getSourceImage() as CanvasImageSource & { width: number; height: number };
  const columns = Math.floor(source.width / tileSize);
  const rows = Math.floor(source.height / tileSize);
  const cell = tileSize + EXTRUDE.spacing;
  const canvas = scene.textures.createCanvas(key, columns * cell, rows * cell);
  if (!canvas) throw new Error(`extrudeTileset: could not create ${key}`);
  const ctx = canvas.getContext();
  ctx.imageSmoothingEnabled = false;
  const t = tileSize;
  const last = t - 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const sx = c * t;
      const sy = r * t;
      const dx = c * cell + EXTRUDE.margin;
      const dy = r * cell + EXTRUDE.margin;
      const copy = (x: number, y: number, w: number, h: number, tx: number, ty: number) => ctx.drawImage(source, sx + x, sy + y, w, h, dx + tx, dy + ty, w, h);
      copy(0, 0, t, t, 0, 0);
      copy(0, 0, t, 1, 0, -1); // top edge
      copy(0, last, t, 1, 0, t); // bottom edge
      copy(0, 0, 1, t, -1, 0); // left edge
      copy(last, 0, 1, t, t, 0); // right edge
      copy(0, 0, 1, 1, -1, -1); // corners
      copy(last, 0, 1, 1, t, -1);
      copy(0, last, 1, 1, -1, t);
      copy(last, last, 1, 1, t, t);
    }
  }
  canvas.refresh();
  return key;
}
