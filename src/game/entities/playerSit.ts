import type Phaser from 'phaser';
import { TEXTURE_KEYS } from '../config/assetKeys';
import { PLAYER_FRAME } from '../config/playerConfig';

/** Sitting texture/animation for the player, built from the standing frames at runtime. */
export const PLAYER_SIT = { texture: 'chr-player-sit', anim: 'player-sit', foldFromRow: 27, fold: 3 } as const;

/**
 * The player sheet is a real image, so the sitting pose is made from its two
 * facing-down idle frames: the thighs (rows foldFromRow .. +fold) are folded
 * away and everything above drops by `fold` px while the feet stay put, the
 * same trick the villager painter uses. Built once per game.
 */
export function ensurePlayerSitTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(PLAYER_SIT.texture)) return;
  const { width: fw, height: fh } = PLAYER_FRAME;
  const { foldFromRow: cut, fold } = PLAYER_SIT;
  const src = scene.textures.get(TEXTURE_KEYS.player);
  const canvas = scene.textures.createCanvas(PLAYER_SIT.texture, fw * 2, fh);
  if (!canvas) return;
  const ctx = canvas.getContext();
  ctx.imageSmoothingEnabled = false;
  [0, 1].forEach((f) => {
    const frame = src.get(f);
    const image = frame.source.image as CanvasImageSource;
    // Head and body, lowered by `fold`.
    ctx.drawImage(image, frame.cutX, frame.cutY, fw, cut, f * fw, fold, fw, cut);
    // Shins and feet, where they were.
    ctx.drawImage(image, frame.cutX, frame.cutY + cut + fold, fw, fh - cut - fold, f * fw, cut + fold, fw, fh - cut - fold);
  });
  canvas.refresh();
  canvas.add(0, 0, 0, 0, fw, fh);
  canvas.add(1, 0, fw, 0, fw, fh);
  if (!scene.anims.exists(PLAYER_SIT.anim)) scene.anims.create({ key: PLAYER_SIT.anim, frames: scene.anims.generateFrameNumbers(PLAYER_SIT.texture, { frames: [0, 1] }), frameRate: 1.5, repeat: -1 });
}
