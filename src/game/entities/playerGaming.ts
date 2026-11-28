import type Phaser from 'phaser';
import { TEXTURE_KEYS } from '../config/assetKeys';
import { PLAYER_FRAME } from '../config/playerConfig';

/** Idle pastime: after standing still this long, the player takes out a handheld console and plays. */
export const PLAYER_GAMING = { texture: 'chr-player-gaming', anim: 'player-gaming', idleMs: 5000, frameRate: 4 } as const;

const INK = '#241719';
const CASE = '#cfc8b8';
const CASE_LIGHT = '#ebe5d6';
const SKIN = '#f7bf94';
const SKIN_SHADE = '#e1a374';
const SCREEN = '#9be07a';
const SCREEN_DARK = '#2f6b45';
const BUTTON = '#ffd86b';

/** Rows of the facing-down idle frames where the hands hang beside the body (they are hidden). */
const HANDS = { top: 22, bottom: 26, outer: 4 } as const;
/** Console box in the frame (x, y of the top-left corner, size). */
const CONSOLE = { x: 4, y: 21, w: 12, h: 5 } as const;

/**
 * Builds the gaming pose from the player sheet's two facing-down idle frames
 * (it is a real image, like the sitting pose): the hands hanging at the sides
 * are cleared and a small console is drawn in front of the belly, held in both
 * hands. Four frames: the little game on the screen moves and the thumbs press
 * buttons; frames 3-4 use the breathing frame. Built once per game.
 */
export function ensurePlayerGamingTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(PLAYER_GAMING.texture)) return;
  const { width: fw, height: fh } = PLAYER_FRAME;
  const src = scene.textures.get(TEXTURE_KEYS.player);
  const frames = 4;
  const canvas = scene.textures.createCanvas(PLAYER_GAMING.texture, fw * frames, fh);
  if (!canvas) return;
  const ctx = canvas.getContext();
  ctx.imageSmoothingEnabled = false;
  for (let f = 0; f < frames; f++) {
    const base = src.get(f < 2 ? 0 : 1);
    const ox = f * fw;
    ctx.drawImage(base.source.image as CanvasImageSource, base.cutX, base.cutY, fw, fh, ox, 0, fw, fh);
    // The arms now reach forward: clear the hands hanging at the sides.
    ctx.clearRect(ox, HANDS.top, HANDS.outer, HANDS.bottom - HANDS.top);
    ctx.clearRect(ox + fw - HANDS.outer, HANDS.top, HANDS.outer, HANDS.bottom - HANDS.top);
    const dot = (color: string, x: number, y: number, w = 1, h = 1) => {
      ctx.fillStyle = color;
      ctx.fillRect(ox + x, y, w, h);
    };
    const { x, y, w, h } = CONSOLE;
    dot(INK, x, y, w, h);
    dot(CASE, x + 1, y + 1, w - 2, h - 2);
    dot(CASE_LIGHT, x + 1, y + 1, w - 2, 1);
    // Screen with a tiny game: a dark blip hopping across.
    dot(SCREEN, x + 3, y + 1, w - 6, h - 3);
    dot(SCREEN_DARK, x + 3 + [0, 2, 4, 2][f], y + 1 + (f % 2), 2, 1);
    // D-pad and button, then the hands gripping the ends (thumbs press on alternate frames).
    dot(INK, x + 1, y + 2);
    dot(BUTTON, x + w - 2, y + 2);
    dot(SKIN, x - 1, y + 1, 2, 3);
    dot(SKIN, x + w - 1, y + 1, 2, 3);
    dot(SKIN_SHADE, x - 1, y + 3, 2, 1);
    dot(SKIN_SHADE, x + w - 1, y + 3, 2, 1);
    if (f % 2 === 0) dot(SKIN, x + 1, y + 1);
    else dot(SKIN, x + w - 2, y + 1);
  }
  canvas.refresh();
  for (let f = 0; f < frames; f++) canvas.add(f, 0, f * fw, 0, fw, fh);
  if (!scene.anims.exists(PLAYER_GAMING.anim)) {
    scene.anims.create({ key: PLAYER_GAMING.anim, frames: scene.anims.generateFrameNumbers(PLAYER_GAMING.texture, { frames: [0, 1, 2, 3] }), frameRate: PLAYER_GAMING.frameRate, repeat: -1 });
  }
}
