import type Phaser from 'phaser';
import { DEPTH } from '../config/constants';

/** Plays a one-shot effect sheet (3 frames, e.g. dust or splash) at (x, y) bottom-centre, then removes it. */
export function playEffect(scene: Phaser.Scene, texture: string, x: number, y: number, frameRate = 8): void {
  const key = `${texture}-once`;
  if (!scene.anims.exists(key)) scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(texture, { start: 0, end: 2 }), frameRate, repeat: 0 });
  const fx = scene.add.sprite(x, y, texture, 0).setOrigin(0.5, 1).setDepth(DEPTH.world + y + 1);
  fx.play(key);
  fx.once('animationcomplete', () => fx.destroy());
}
