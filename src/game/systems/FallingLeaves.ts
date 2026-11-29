import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../config/assetKeys';
import { DEPTH } from '../config/constants';
import { LEAF_POSES } from '../assets/placeholders/villageFx';

/** Falling-leaf tuning: speeds in px/s, times in ms, density in leaves per 10 000 px² of view. */
export const LEAF_TUNING = {
  density: 1.4,
  min: 5,
  max: 36,
  fallSpeed: [9, 17],
  swayPx: [5, 13],
  swayHz: [0.25, 0.6],
  /** Steady breeze to the right. */
  windPx: 5,
  tumbleMs: [140, 260],
  restMs: [2500, 6500],
  fadeMs: 1200,
  /** At most one new leaf this often, so they arrive gradually. */
  spawnEveryMs: 350,
} as const;

const COLOURS = 3;
const rand = ([min, max]: readonly [number, number]) => min + Math.random() * (max - min);

interface Leaf {
  sprite: Phaser.GameObjects.Image;
  x0: number;
  landY: number;
  speed: number;
  sway: number;
  hz: number;
  t: number;
  colour: number;
  pose: number;
  poseMs: number;
  state: 'falling' | 'resting' | 'fading';
  restMs: number;
}

/**
 * Leaves drifting down from the sky over the visible part of the village:
 * they sway and tumble on the way (above roofs and trees), settle on the
 * ground for a few seconds, then fade. Leaves are recycled; nothing is
 * created per frame. Hidden under reduced motion.
 */
export class FallingLeaves {
  private readonly leaves: Leaf[] = [];
  private spawnMs = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  update(deltaMs: number, camera: Phaser.Cameras.Scene2D.Camera, enabled: boolean): void {
    const view = camera.worldView;
    if (!enabled) {
      for (const leaf of this.leaves) leaf.sprite.setVisible(false);
      return;
    }
    const wanted = Phaser.Math.Clamp(Math.round(((view.width * view.height) / 10000) * LEAF_TUNING.density), LEAF_TUNING.min, LEAF_TUNING.max);
    const active = this.leaves.filter((l) => l.sprite.visible).length;
    this.spawnMs -= deltaMs;
    if (active < wanted && this.spawnMs <= 0) {
      this.spawnMs = LEAF_TUNING.spawnEveryMs;
      this.spawn(view);
    }
    const dt = deltaMs / 1000;
    for (const leaf of this.leaves) {
      if (!leaf.sprite.visible) continue;
      leaf.t += dt;
      if (leaf.state === 'falling') {
        const y = leaf.sprite.y + leaf.speed * dt;
        const x = leaf.x0 + Math.sin(leaf.t * leaf.hz * Math.PI * 2) * leaf.sway + LEAF_TUNING.windPx * leaf.t;
        leaf.sprite.setPosition(x, y);
        leaf.poseMs -= deltaMs;
        if (leaf.poseMs <= 0) {
          leaf.poseMs = rand(LEAF_TUNING.tumbleMs);
          leaf.pose = (leaf.pose + 1) % LEAF_POSES;
          leaf.sprite.setFrame(leaf.colour * LEAF_POSES + leaf.pose);
        }
        if (y >= leaf.landY) {
          // Settle flat on the ground, under everyone's feet.
          leaf.state = 'resting';
          leaf.restMs = rand(LEAF_TUNING.restMs);
          leaf.sprite.setFrame(leaf.colour * LEAF_POSES + (Math.random() < 0.5 ? 0 : 2)).setDepth(DEPTH.obstacles + 0.5);
        }
      } else if (leaf.state === 'resting') {
        leaf.restMs -= deltaMs;
        if (leaf.restMs <= 0) leaf.state = 'fading';
      } else {
        leaf.sprite.setAlpha(leaf.sprite.alpha - deltaMs / LEAF_TUNING.fadeMs);
        if (leaf.sprite.alpha <= 0) leaf.sprite.setVisible(false);
      }
      // Drifted out of view (the camera moved on): recycle.
      if (!Phaser.Geom.Rectangle.Overlaps(view, leaf.sprite.getBounds()) && leaf.sprite.y > view.y) leaf.sprite.setVisible(false);
    }
  }

  private spawn(view: Phaser.Geom.Rectangle): void {
    let leaf = this.leaves.find((l) => !l.sprite.visible);
    if (!leaf) {
      const sprite = this.scene.add.image(0, 0, TEXTURE_KEYS.fxLeaf, 0);
      leaf = { sprite, x0: 0, landY: 0, speed: 0, sway: 0, hz: 0, t: 0, colour: 0, pose: 0, poseMs: 0, state: 'falling', restMs: 0 };
      this.leaves.push(leaf);
    }
    leaf.colour = Math.floor(Math.random() * COLOURS);
    leaf.pose = Math.floor(Math.random() * LEAF_POSES);
    leaf.x0 = view.x - 20 + Math.random() * (view.width + 20);
    leaf.landY = view.y + view.height * (0.15 + Math.random() * 0.85);
    leaf.speed = rand(LEAF_TUNING.fallSpeed);
    leaf.sway = rand(LEAF_TUNING.swayPx);
    leaf.hz = rand(LEAF_TUNING.swayHz);
    leaf.t = Math.random() * 2;
    leaf.poseMs = rand(LEAF_TUNING.tumbleMs);
    leaf.state = 'falling';
    leaf.sprite
      .setPosition(leaf.x0, view.y - 8)
      .setFrame(leaf.colour * LEAF_POSES + leaf.pose)
      .setAlpha(1)
      .setVisible(true)
      // Falling: in the air, above roofs and tree tops.
      // Above the world, under the time-of-day tint (leaves darken at night too).
      .setDepth(DEPTH.lighting - 10);
  }
}
