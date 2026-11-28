import type Phaser from 'phaser';
import { FACINGS } from '../../entities/facing';
import { PLAYER_FEET_ROW, PLAYER_FRAME } from '../../config/playerConfig';
import { PLAYER_FRAMES_PER_FACING } from '../../entities/playerAnimations';
import { CHARACTER_FRAME, FRONT_IDLE, FRONT_WALK, IDLE_POSES, drawCharacter, drawCharacterBack, drawCharacterFront, drawFootShadow, type CharacterLook, type FacingPose, type Pose } from './character';
import { mirrored, type Painter } from './types';

/**
 * FALLBACK PLAYER SPRITESHEET, only painted if public/assets/characters/player.png
 * fails to load. Same layout as the real sheet (see PLAYER_FRAME): 8 facings in
 * FACINGS order x 6 frames (idle, idle breathing, walk 1-4), using the 16x24
 * villager painter placed with its feet on PLAYER_FEET_ROW.
 */
const PLAYER_LOOK: CharacterLook = {
  hair: 0x4a2f1b,
  skin: 0xf1c27d,
  skinShade: 0xd9a066,
  shirt: 0x4f7cac,
  shirtDark: 0x3b5f86,
  pants: 0x5c4033,
  pantsDark: 0x45301f,
  boots: 0x2e1d12,
  eye: 0x1f2a24,
  scarf: 0xe76f51,
};

const SIDE_WALK: readonly Pose[] = [
  { bob: 0, backLegX: 5, frontLegX: 9, backLegLen: 4, frontLegLen: 4, armDX: -1 },
  { bob: 1, backLegX: 6, frontLegX: 8, backLegLen: 4, frontLegLen: 4, armDX: 0 },
  { bob: 0, backLegX: 9, frontLegX: 5, backLegLen: 4, frontLegLen: 4, armDX: 1 },
  { bob: 1, backLegX: 8, frontLegX: 6, backLegLen: 4, frontLegLen: 4, armDX: 0 },
];

/** Paints `look` for every 8-way facing in 16x24 frames (used by the villagers). */
export function characterSheet(look: CharacterLook, front: readonly FacingPose[], side: readonly Pose[]): Painter {
  return (g) => {
    const w = CHARACTER_FRAME.width;
    FACINGS.forEach((facing, f) => {
      for (let i = 0; i < front.length; i++) {
        const ox = (f * front.length + i) * w;
        // Left-facing frames are the right-facing ones mirrored.
        const left = facing === 'left' || facing.endsWith('-left');
        const target = left ? mirrored(g, ox, w) : g;
        drawFootShadow(g, ox);
        if (facing === 'down') drawCharacterFront(g, ox, look, front[i]);
        else if (facing === 'up') drawCharacterBack(g, ox, look, front[i]);
        else if (facing === 'left' || facing === 'right') drawCharacter(target, ox, look, side[i]);
        else if (facing.startsWith('down')) drawCharacterFront(target, ox, look, front[i], true);
        else drawCharacterBack(target, ox, look, front[i], true);
      }
    });
    const frames = FACINGS.length * front.length;
    return { width: frames * w, height: CHARACTER_FRAME.height, frameWidth: w, frameHeight: CHARACTER_FRAME.height };
  };
}

/** Shifts everything drawn through it by (dx, dy). */
function offset(g: Phaser.GameObjects.Graphics, dx: number, dy: number): Phaser.GameObjects.Graphics {
  const proxy = {
    fillStyle(color: number, alpha?: number) {
      g.fillStyle(color, alpha);
      return proxy;
    },
    fillRect(x: number, y: number, w: number, h: number) {
      g.fillRect(x + dx, y + dy, w, h);
      return proxy;
    },
  };
  return proxy as unknown as Phaser.GameObjects.Graphics;
}

const FRONT: readonly FacingPose[] = [...FRONT_IDLE, ...FRONT_WALK];
const SIDE: readonly Pose[] = [...IDLE_POSES, ...SIDE_WALK];
if (FRONT.length !== PLAYER_FRAMES_PER_FACING || SIDE.length !== PLAYER_FRAMES_PER_FACING) throw new Error('Player sheet layout mismatch');

export const paintPlayer: Painter = (g) => {
  const { width: fw, height: fh } = PLAYER_FRAME;
  const dx = (fw - CHARACTER_FRAME.width) / 2;
  const at = offset(g, dx, PLAYER_FEET_ROW - CHARACTER_FRAME.height);
  FACINGS.forEach((facing, f) => {
    for (let i = 0; i < PLAYER_FRAMES_PER_FACING; i++) {
      // x origin inside the shifted Graphics, so the 16px character is centred in the frame.
      const ox = (f * PLAYER_FRAMES_PER_FACING + i) * fw;
      const left = facing === 'left' || facing.endsWith('-left');
      const target = left ? mirrored(at, ox, CHARACTER_FRAME.width) : at;
      drawFootShadow(at, ox);
      if (facing === 'down') drawCharacterFront(at, ox, PLAYER_LOOK, FRONT[i]);
      else if (facing === 'up') drawCharacterBack(at, ox, PLAYER_LOOK, FRONT[i]);
      else if (facing === 'left' || facing === 'right') drawCharacter(target, ox, PLAYER_LOOK, SIDE[i]);
      else if (facing.startsWith('down')) drawCharacterFront(target, ox, PLAYER_LOOK, FRONT[i], true);
      else drawCharacterBack(target, ox, PLAYER_LOOK, FRONT[i], true);
    }
  });
  const frames = FACINGS.length * PLAYER_FRAMES_PER_FACING;
  return { width: frames * fw, height: fh, frameWidth: fw, frameHeight: fh };
};
