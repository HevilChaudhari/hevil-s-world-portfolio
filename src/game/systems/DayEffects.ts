import type Phaser from 'phaser';
import { DEPTH } from '../config/constants';
import { TEXTURE_KEYS } from '../config/assetKeys';
import type { Point } from '../maps/topdown/villageMap';
import type { PhaseLevels } from '../world/timeOfDay';

/** Pool sizes (the most on screen at once, at full strength). */
export const DAY_EFFECTS_TUNING = {
  fireflies: 14,
  sparkles: 12,
  mist: 8,
  /** Extra margin (world px) around the camera view where effects may live. */
  margin: 24,
  /** Mist drifts with the breeze (world px / s). */
  mistDrift: 3,
} as const;

interface Particle {
  sprite: Phaser.GameObjects.Image;
  /** Spawn point and age (ms) / lifetime (ms). */
  x0: number;
  y0: number;
  age: number;
  life: number;
  /** Per-particle variety: wander speed and phase. */
  hz: number;
  seed: number;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/**
 * Small living details by time of day, pooled around the camera view like the
 * falling leaves: fireflies over the village and stars twinkling on the water
 * (evening and night, above the lighting so they glow), and slow patches of
 * mist drifting over the water in the morning (under the lighting, so the
 * morning tint colours them). How many show follows DayCycle.levels; under
 * reduced motion they stay still.
 */
export class DayEffects {
  private readonly fireflies: Particle[];
  private readonly sparkles: Particle[];
  private readonly mist: Particle[];

  constructor(
    scene: Phaser.Scene,
    /** Centres of open water tiles (world px), for sparkles and mist. */
    private readonly water: readonly Point[],
  ) {
    const make = (count: number, texture: string, depth: number) =>
      Array.from({ length: count }, () => ({
        sprite: scene.add.image(0, 0, texture, 0).setDepth(depth).setVisible(false),
        x0: 0,
        y0: 0,
        age: 0,
        life: 0,
        hz: 0,
        seed: 0,
      }));
    this.fireflies = make(DAY_EFFECTS_TUNING.fireflies, TEXTURE_KEYS.fxFirefly, DEPTH.lighting + 2);
    this.sparkles = make(DAY_EFFECTS_TUNING.sparkles, TEXTURE_KEYS.fxSparkle, DEPTH.lighting + 1);
    this.mist = make(DAY_EFFECTS_TUNING.mist, TEXTURE_KEYS.fxMist, DEPTH.lighting - 5);
  }

  update(deltaMs: number, camera: Phaser.Cameras.Scene2D.Camera, levels: PhaseLevels, animate: boolean): void {
    const view = camera.worldView;
    const step = animate ? deltaMs : 0;
    this.run(this.fireflies, Math.round(DAY_EFFECTS_TUNING.fireflies * levels.nightLife), step, view, (p) => this.firefly(p), (p) => this.spawnAnywhere(p, view, 4000, 9000));
    this.run(this.sparkles, Math.round(DAY_EFFECTS_TUNING.sparkles * levels.nightLife), step, view, (p) => this.sparkle(p), (p) => this.spawnOnWater(p, view, 1200, 2600));
    this.run(this.mist, Math.round(DAY_EFFECTS_TUNING.mist * levels.mist), step, view, (p) => this.mistPuff(p, levels.mist), (p) => this.spawnOnWater(p, view, 9000, 15000));
  }

  /** Keeps `wanted` particles alive: ages them, retires the extra or expired ones, respawns in view. */
  private run(pool: Particle[], wanted: number, deltaMs: number, view: Phaser.Geom.Rectangle, draw: (p: Particle) => void, spawn: (p: Particle) => boolean): void {
    const m = DAY_EFFECTS_TUNING.margin;
    pool.forEach((p, i) => {
      const s = p.sprite;
      if (i >= wanted) {
        s.setVisible(false);
        p.life = 0;
        return;
      }
      p.age += deltaMs;
      const outOfView = p.x0 < view.x - m * 2 || p.x0 > view.right + m * 2 || p.y0 < view.y - m * 2 || p.y0 > view.bottom + m * 2;
      if (p.life <= 0 || p.age >= p.life || outOfView) {
        if (!spawn(p)) {
          s.setVisible(false);
          p.life = 0;
          return;
        }
      }
      s.setVisible(true);
      draw(p);
    });
  }

  private reset(p: Particle, x: number, y: number, minLife: number, maxLife: number): boolean {
    p.x0 = x;
    p.y0 = y;
    p.life = rand(minLife, maxLife);
    // Start part-way through, so a freshly filled screen doesn't blink in all at once.
    p.age = rand(0, p.life * 0.6);
    p.hz = rand(0.15, 0.4);
    p.seed = rand(0, Math.PI * 2);
    return true;
  }

  private spawnAnywhere(p: Particle, view: Phaser.Geom.Rectangle, minLife: number, maxLife: number): boolean {
    const m = DAY_EFFECTS_TUNING.margin;
    return this.reset(p, rand(view.x - m, view.right + m), rand(view.y - m, view.bottom + m), minLife, maxLife);
  }

  private spawnOnWater(p: Particle, view: Phaser.Geom.Rectangle, minLife: number, maxLife: number): boolean {
    const m = DAY_EFFECTS_TUNING.margin;
    for (let tries = 0; tries < 16 && this.water.length > 0; tries++) {
      const w = this.water[Math.floor(Math.random() * this.water.length)];
      if (w.x >= view.x - m && w.x <= view.right + m && w.y >= view.y - m && w.y <= view.bottom + m) {
        return this.reset(p, w.x + rand(-6, 6), w.y + rand(-6, 6), minLife, maxLife);
      }
    }
    return false;
  }

  /** Rises and falls in its fade-in/out envelope (0..1). */
  private envelope(p: Particle, edge = 0.25): number {
    const t = p.age / p.life;
    return Math.min(1, t / edge, (1 - t) / edge);
  }

  private firefly(p: Particle): void {
    const t = p.age / 1000;
    const x = p.x0 + Math.sin(t * p.hz * Math.PI * 2 + p.seed) * 10;
    const y = p.y0 + Math.cos(t * p.hz * 1.7 * Math.PI * 2 + p.seed) * 6 - t * 1.5;
    // Blink: mostly bright, with slow dim spells.
    const blink = Math.sin(t * 2.4 + p.seed * 3);
    p.sprite
      .setPosition(Math.round(x), Math.round(y))
      .setFrame(blink > -0.2 ? 0 : 1)
      .setAlpha(Math.max(0, this.envelope(p)) * (blink > -0.2 ? 1 : 0.6));
  }

  private sparkle(p: Particle): void {
    const k = Math.max(0, this.envelope(p, 0.5));
    p.sprite
      .setPosition(Math.round(p.x0), Math.round(p.y0))
      .setFrame(k > 0.7 ? 0 : 1)
      .setAlpha(k);
  }

  private mistPuff(p: Particle, strength: number): void {
    const x = p.x0 + (p.age / 1000) * DAY_EFFECTS_TUNING.mistDrift;
    p.sprite
      .setPosition(Math.round(x), Math.round(p.y0))
      .setAlpha(Math.max(0, this.envelope(p, 0.3)) * strength);
  }
}
