import type Phaser from 'phaser';
import { VILLAGER_FRAMES_PER_FACING, VILLAGER_SIT_FRAMES } from '../config/villagerConfig';
import { FACINGS, type Facing } from './facing';

export const villagerAnim = (texture: string, kind: 'idle' | 'walk', facing: Facing) => `${texture}-${kind}-${facing}`;
export const villagerSitAnim = (texture: string) => `${texture}-sit`;

/** Frame indices of one facing's idle and walk animations in a villager sheet. */
export function villagerAnimFrames(facing: Facing): { idle: number[]; walk: number[] } {
  const s = FACINGS.indexOf(facing) * VILLAGER_FRAMES_PER_FACING;
  return { idle: [s, s + 1], walk: [s + 2, s + 3, s + 4, s + 5] };
}

/** Registers a villager texture's idle and walk animations once per game. */
export function registerVillagerAnimations(anims: Phaser.Animations.AnimationManager, texture: string): void {
  for (const facing of FACINGS) {
    const { idle, walk } = villagerAnimFrames(facing);
    const defs: Phaser.Types.Animations.Animation[] = [
      { key: villagerAnim(texture, 'idle', facing), frames: anims.generateFrameNumbers(texture, { frames: idle }), frameRate: 1.5, repeat: -1 },
      { key: villagerAnim(texture, 'walk', facing), frames: anims.generateFrameNumbers(texture, { frames: walk }), frameRate: 7, repeat: -1 },
    ];
    for (const def of defs) if (def.key && !anims.exists(def.key)) anims.create(def);
  }
  const sit = villagerSitAnim(texture);
  if (!anims.exists(sit)) anims.create({ key: sit, frames: anims.generateFrameNumbers(texture, { frames: [...VILLAGER_SIT_FRAMES] }), frameRate: 1.5, repeat: -1 });
}
