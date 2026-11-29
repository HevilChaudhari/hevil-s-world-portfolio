import type Phaser from 'phaser';

/** Badge diameter (screen px) and the size of one "pixel" of its ring. */
export const BADGE_PX = 72;
const BLOCK = 2;

const COLORS = { face: '#fffaf0', faceShade: '#f1e3c2', grass: '#7cc35f', gold: '#ffd86b', edge: '#2b1d24' } as const;

/**
 * A round badge showing a small copy of a building (its real texture, scaled
 * down with nearest-neighbour sampling) on a patch of grass, inside a chunky
 * pixel ring. Drawn at screen resolution; display it at scale 1 / camera zoom.
 * Created once per game under `key`.
 */
export function ensureBuildingBadge(scene: Phaser.Scene, key: string, buildingTexture: string): void {
  if (scene.textures.exists(key)) return;
  const canvas = scene.textures.createCanvas(key, BADGE_PX, BADGE_PX);
  if (!canvas) return;
  const ctx = canvas.getContext();
  ctx.imageSmoothingEnabled = false;
  const n = BADGE_PX / BLOCK;
  const c = (n - 1) / 2;
  const cells = (test: (d: number, x: number, y: number) => boolean, color: string) => {
    ctx.fillStyle = color;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (test(Math.hypot(x - c, y - c), x, y)) ctx.fillRect(x * BLOCK, y * BLOCK, BLOCK, BLOCK);
  };
  // Face: light, a little shaded towards the bottom right.
  cells((d) => d <= c - 1.5, COLORS.faceShade);
  cells((d, x, y) => d <= c - 2.5 && x + y < n - 4, COLORS.face);

  // The building standing on grass, clipped to the face.
  // Read through the base frame: the texture may already live in the shared atlas (textureAtlas.ts).
  const art = scene.textures.getFrame(buildingTexture);
  const source = { image: art.source.image as CanvasImageSource, x: art.cutX, y: art.cutY, width: art.cutWidth, height: art.cutHeight };
  const inner = (c - 2.5) * BLOCK;
  const box = BADGE_PX - 6 * BLOCK;
  const scale = Math.min(box / source.width, (box * 0.8) / source.height);
  const w = Math.round(source.width * scale);
  const h = Math.round(source.height * scale);
  const left = Math.round((BADGE_PX - w) / 2);
  const bottom = Math.round(BADGE_PX / 2 + h / 2 + 2);
  ctx.save();
  ctx.beginPath();
  ctx.arc(BADGE_PX / 2, BADGE_PX / 2, inner + 1, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(0, bottom - 3, BADGE_PX, BADGE_PX);
  ctx.drawImage(source.image, source.x, source.y, source.width, source.height, left, bottom - h, w, h);
  ctx.restore();

  // Ring: gold inside a dark outline, in chunky pixels so it reads as pixel art.
  cells((d) => d > c - 2.5 && d <= c - 1.5, COLORS.gold);
  cells((d) => d > c - 1.5 && d <= c + 0.4, COLORS.edge);
  canvas.refresh();
}
