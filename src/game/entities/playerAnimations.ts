import type Phaser from 'phaser';
import { TEXTURE_KEYS } from '../config/assetKeys';
import { PLAYER_FRAME, PLAYER_WALK_FPS } from '../config/playerConfig';
import { FACINGS, type Facing } from './facing';

export { PLAYER_FRAME };

/**
 * The player sheet has a block per facing in FACINGS order (down, left, right,
 * up, down-left, down-right, up-left, up-right), each with
 * PLAYER_FRAMES_PER_FACING frames: idle, idle breathing, walk 1-4.
 */
export const PLAYER_FRAMES_PER_FACING = 6;

export const playerAnim = (kind: 'idle' | 'walk', facing: Facing) => `player-${kind}-${facing}`;

/** Frame indices (into the sheet) for one facing's idle and walk animations. */
export function playerAnimFrames(facing: Facing): { idle: number[]; walk: number[] } {
  const s = FACINGS.indexOf(facing) * PLAYER_FRAMES_PER_FACING;
  return { idle: [s, s + 1], walk: [s + 2, s + 3, s + 4, s + 5] };
}

/** Registers player animations once per game (animations are global in Phaser). */
export function registerPlayerAnimations(anims: Phaser.Animations.AnimationManager): void {
  const key = TEXTURE_KEYS.player;
  for (const facing of FACINGS) {
    const { idle, walk } = playerAnimFrames(facing);
    const defs: Phaser.Types.Animations.Animation[] = [
      { key: playerAnim('idle', facing), frames: anims.generateFrameNumbers(key, { frames: idle }), frameRate: 1.5, repeat: -1 },
      { key: playerAnim('walk', facing), frames: anims.generateFrameNumbers(key, { frames: walk }), frameRate: PLAYER_WALK_FPS, repeat: -1 },
    ];
    for (const def of defs) if (def.key && !anims.exists(def.key)) anims.create(def);
  }
}
