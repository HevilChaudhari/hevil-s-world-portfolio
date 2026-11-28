import type Phaser from 'phaser';
import { TEXTURE_KEYS } from '../config/assetKeys';
import { DEPTH } from '../config/constants';
import type { Point } from './ambientMotion';

/** Peels on the ground: how many at most, how long they last (ms), and how close (px) the feet must come to slip. */
export const PEEL_TUNING = { max: 4, lifeMs: 120000, slipDx: 6, slipDy: 4 } as const;

export interface Peel {
  sprite: Phaser.GameObjects.Sprite;
  x: number;
  y: number;
  ageMs: number;
}

/** Banana peels lying around the village (Golu drops them; the player can slip on them). */
export class BananaPeels {
  private readonly peels: Peel[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  /** A peel lying at (x, y) (its bottom-centre); the oldest one goes when there are too many. */
  drop(x: number, y: number): void {
    if (this.peels.length >= PEEL_TUNING.max) this.fadeOut(this.peels[0]);
    const sprite = this.scene.add.sprite(x, y, TEXTURE_KEYS.bananaPeel, 0).setOrigin(0.5, 1).setDepth(DEPTH.obstacles + 0.6);
    this.peels.push({ sprite, x, y, ageMs: 0 });
  }

  /** The peel under feet at p, if any. */
  at(p: Point): Peel | null {
    return this.peels.find((peel) => Math.abs(peel.x - p.x) <= PEEL_TUNING.slipDx && Math.abs(peel.y - p.y) <= PEEL_TUNING.slipDy) ?? null;
  }

  /** Kicks a peel away in direction (dx, dy) (unit vector): it skids off and disappears. */
  kick(peel: Peel, dx: number, dy: number): void {
    this.forget(peel);
    peel.sprite.setFrame(1).setDepth(DEPTH.world + peel.y + 1);
    this.scene.tweens.add({
      targets: peel.sprite,
      x: peel.x + dx * 26,
      y: peel.y + dy * 26 - 6,
      angle: dx >= 0 ? 360 : -360,
      alpha: 0,
      duration: 600,
      ease: 'Quad.easeOut',
      onComplete: () => peel.sprite.destroy(),
    });
  }

  update(deltaMs: number): void {
    for (const peel of [...this.peels]) {
      peel.ageMs += deltaMs;
      if (peel.ageMs > PEEL_TUNING.lifeMs) this.fadeOut(peel);
    }
  }

  private fadeOut(peel: Peel): void {
    this.forget(peel);
    this.scene.tweens.add({ targets: peel.sprite, alpha: 0, duration: 800, onComplete: () => peel.sprite.destroy() });
  }

  private forget(peel: Peel): void {
    const i = this.peels.indexOf(peel);
    if (i >= 0) this.peels.splice(i, 1);
  }
}
