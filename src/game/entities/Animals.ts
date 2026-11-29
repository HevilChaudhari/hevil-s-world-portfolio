import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../config/assetKeys';
import { DEPTH } from '../config/constants';
import { animalFrame, type AnimalKind } from '../assets/placeholders/animals';
import { findPath, isFree, nearestFree, type WalkGrid } from '../maps/topdown/walkGrid';
import { AMBIENT_ANIMALS, VILLAGE_DOG } from '../world/ambientVillagers';
import { stepTowards, type Point, type Rect, type Rng } from './ambientMotion';
import { freePoints } from './roaming';
import { NameTag } from './NameTag';
import type { DayPhase } from '../world/timeOfDay';

/**
 * Animals by time of day: chickens, ducks and sheep settle down to sleep at
 * night (a little Z floats up now and then) and rest longer in the evening;
 * cats are night creatures and carry on; Biscuit trots home at night and
 * curls up until morning.
 */
export const ANIMAL_NIGHT = { sleepers: ['chicken', 'duck', 'sheep'] as readonly AnimalKind[], eveningRestFactor: 1.8, zEveryMs: 5000 } as const;

/** A small "Z" drifting up from a sleeping animal (above the lighting, so it shows at night). */
function puffZ(scene: Phaser.Scene, x: number, y: number): void {
  const z = scene.add.image(Math.round(x), Math.round(y), TEXTURE_KEYS.fxSleep).setDepth(DEPTH.lighting + 3);
  scene.tweens.add({ targets: z, y: y - 10, x: x + 3, alpha: 0, duration: 1800, onComplete: () => z.destroy() });
}

/** Speeds (px/s) and rests (ms) per animal. */
export const ANIMAL_TUNING = {
  chicken: { speed: 20, restMs: [800, 3500], hop: 40 },
  duck: { speed: 9, restMs: [1500, 5000], hop: 50 },
  sheep: { speed: 8, restMs: [3000, 9000], hop: 36 },
  cat: { speed: 18, restMs: [6000, 16000], hop: 30 },
  dog: { speed: 46, restMs: [2000, 6000], hop: 0 },
} as const satisfies Record<AnimalKind, { speed: number; restMs: readonly [number, number]; hop: number }>;

/** The dog: tags along when the player walks by (chance per check), for this long. */
export const DOG_TUNING = { followChance: 0.5, followMs: [10000, 18000], noticePx: 140, keepPx: 22, repathMs: 500, cooldownMs: 15000 } as const;

const TEXTURES: Record<AnimalKind, string> = {
  chicken: TEXTURE_KEYS.animalChicken,
  duck: TEXTURE_KEYS.animalDuck,
  dog: TEXTURE_KEYS.animalDog,
  cat: TEXTURE_KEYS.animalCat,
  sheep: TEXTURE_KEYS.animalSheep,
};

const between = (rng: Rng, [min, max]: readonly [number, number]) => min + rng() * (max - min);

function walkAnim(scene: Phaser.Scene, kind: AnimalKind): string {
  const key = `${TEXTURES[kind]}-walk`;
  if (!scene.anims.exists(key)) scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(TEXTURES[kind], { frames: [0, 1] }), frameRate: kind === 'duck' ? 2 : kind === 'dog' ? 9 : 6, repeat: -1 });
  return key;
}

/** A small animal wandering inside its area: short trips, then a rest with a typical pose. */
class Animal extends Phaser.GameObjects.Sprite {
  private target: Point | null = null;
  private restMs: number;
  private sleeping = false;
  private restFactor = 1;

  constructor(
    scene: Phaser.Scene,
    readonly kind: AnimalKind,
    private readonly area: Rect,
    private readonly rng: Rng,
    private readonly canStand: (p: Point) => boolean,
  ) {
    super(scene, area.x + rng() * area.w, area.y + rng() * area.h, TEXTURES[kind], 0);
    // Start somewhere it can actually be (a duck fully in the water), not just anywhere in the area.
    for (let tries = 0; tries < 40 && !canStand(this); tries++) this.setPosition(area.x + rng() * area.w, area.y + rng() * area.h);
    scene.add.existing(this);
    this.setOrigin(0.5, 1).setFlipX(rng() < 0.5);
    this.restMs = rng() * 3000;
    this.rest();
  }

  /** Night: sleep where they are; evening: longer rests. */
  setPhase(phase: DayPhase): void {
    this.restFactor = phase === 'evening' ? ANIMAL_NIGHT.eveningRestFactor : 1;
    const sleep = phase === 'night' && ANIMAL_NIGHT.sleepers.includes(this.kind);
    if (sleep === this.sleeping) return;
    this.sleeping = sleep;
    if (!sleep) {
      this.restMs = this.rng() * 2000;
      this.rest();
      return;
    }
    this.target = null;
    this.stop();
    const k = this.kind;
    this.setFrame(k === 'chicken' ? animalFrame('chicken', 'idle') : k === 'sheep' ? animalFrame('sheep', 'idle') : 0);
  }

  update(dtMs: number): void {
    if (this.sleeping) {
      if (this.kind !== 'duck' && this.rng() < dtMs / ANIMAL_NIGHT.zEveryMs) puffZ(this.scene, this.x + 4, this.y - this.height);
      this.setDepth(DEPTH.world + this.y);
      return;
    }
    if (this.target) {
      const step = stepTowards(this, this.target, (ANIMAL_TUNING[this.kind].speed * dtMs) / 1000);
      this.setPosition(step.x, step.y);
      if (step.arrived) {
        this.target = null;
        this.restMs = between(this.rng, ANIMAL_TUNING[this.kind].restMs) * this.restFactor;
        this.rest();
      }
    } else {
      this.restMs -= dtMs;
      // Little moments while resting: a duck dips, a chicken pecks again.
      if (this.kind === 'duck' && this.rng() < dtMs / 6000) this.dip();
      if (this.restMs <= 0) this.wander();
    }
    this.setDepth(DEPTH.world + this.y);
  }

  private rest(): void {
    const k = this.kind;
    this.stop();
    if (k === 'chicken') this.setFrame(this.rng() < 0.6 ? animalFrame('chicken', 'peck') : animalFrame('chicken', 'idle'));
    else if (k === 'sheep') this.setFrame(this.rng() < 0.6 ? animalFrame('sheep', 'graze') : animalFrame('sheep', 'idle'));
    else if (k === 'cat') this.setFrame(this.rng() < 0.5 ? animalFrame('cat', 'sleep') : animalFrame('cat', 'sit'));
    else if (k === 'duck') this.play(walkAnim(this.scene, 'duck'));
  }

  private dip(): void {
    this.stop();
    this.setFrame(animalFrame('duck', 'dip'));
    this.scene.time.delayedCall(700, () => {
      if (!this.target && this.active) this.play(walkAnim(this.scene, 'duck'));
    });
  }

  /** The target and every point on the straight way there are fine (a duck never crosses a bank). */
  private canGo(p: Point): boolean {
    const steps = Math.ceil(Math.hypot(p.x - this.x, p.y - this.y) / 4);
    for (let i = 1; i <= steps; i++) {
      if (!this.canStand({ x: this.x + ((p.x - this.x) * i) / steps, y: this.y + ((p.y - this.y) * i) / steps })) return false;
    }
    return true;
  }

  private wander(): void {
    const hop = ANIMAL_TUNING[this.kind].hop;
    for (let tries = 0; tries < 12; tries++) {
      const p = {
        x: Phaser.Math.Clamp(this.x + (this.rng() * 2 - 1) * hop, this.area.x, this.area.x + this.area.w),
        y: Phaser.Math.Clamp(this.y + (this.rng() * 2 - 1) * hop * 0.6, this.area.y, this.area.y + this.area.h),
      };
      if (!this.canGo(p)) continue;
      this.target = p;
      this.setFlipX(p.x < this.x);
      this.play(walkAnim(this.scene, this.kind), true);
      return;
    }
    this.restMs = 1000;
  }
}

/**
 * Biscuit, the village dog: trots between random spots anywhere (pathfinding),
 * sits for a while, and when the player walks past sometimes tags along behind
 * them for a bit.
 */
class Dog extends Phaser.GameObjects.Sprite {
  private path: Point[] = [];
  private restMs = 2000;
  private followMs = 0;
  private repathMs = 0;
  private cooldownMs = 0;
  private readonly spots: Point[];
  private readonly tag: NameTag;
  /** Night: heading home, then asleep there until morning. */
  private sleepy = false;

  constructor(
    scene: Phaser.Scene,
    private readonly grid: WalkGrid,
    private readonly rng: Rng,
  ) {
    super(scene, VILLAGE_DOG.home.x, VILLAGE_DOG.home.y, TEXTURES.dog, animalFrame('dog', 'sit'));
    scene.add.existing(this);
    this.setOrigin(0.5, 1);
    this.spots = freePoints(grid);
    this.tag = new NameTag(scene, VILLAGE_DOG.name);
  }

  /** At night Biscuit trots home and sleeps; in the morning he is off again. */
  setPhase(phase: DayPhase): void {
    const sleepy = phase === 'night';
    if (sleepy === this.sleepy) return;
    this.sleepy = sleepy;
    this.followMs = 0;
    this.path = sleepy ? (findPath(this.grid, this, VILLAGE_DOG.home, 8000) ?? []) : [];
    this.restMs = 1500;
  }

  update(dtMs: number, player: Point, playerMoving: boolean): void {
    if (this.sleepy) {
      this.move(dtMs, ANIMAL_TUNING.dog.speed, player);
      if (!this.path.length) {
        this.stop();
        this.setFrame(animalFrame('dog', 'sit'));
        if (this.rng() < dtMs / ANIMAL_NIGHT.zEveryMs) puffZ(this.scene, this.x + 6, this.y - 14);
      }
      this.setDepth(DEPTH.world + this.y);
      this.tag.place(this.x, this.y - 16);
      return;
    }
    this.cooldownMs -= dtMs;
    const d = Math.hypot(player.x - this.x, player.y - this.y);
    if (this.followMs <= 0 && this.cooldownMs <= 0 && playerMoving && d < DOG_TUNING.noticePx) {
      this.cooldownMs = 3000;
      if (this.rng() < DOG_TUNING.followChance) this.followMs = between(this.rng, DOG_TUNING.followMs);
    }
    if (this.followMs > 0) {
      this.followMs -= dtMs;
      if (this.followMs <= 0) this.cooldownMs = DOG_TUNING.cooldownMs;
      this.repathMs -= dtMs;
      if (this.repathMs <= 0) {
        this.repathMs = DOG_TUNING.repathMs;
        // Head for a spot a little short of the player, on the dog's side.
        const spot = d > DOG_TUNING.keepPx + 4 ? nearestFree(this.grid, { x: player.x + ((this.x - player.x) / d) * DOG_TUNING.keepPx, y: player.y + ((this.y - player.y) / d) * DOG_TUNING.keepPx }, 16) : null;
        this.path = spot ? (findPath(this.grid, this, spot, 6000) ?? []) : [];
      }
    } else if (!this.path.length) {
      this.restMs -= dtMs;
      if (this.restMs <= 0) {
        const goal = this.spots[Math.floor(this.rng() * this.spots.length)];
        this.path = Math.hypot(goal.x - this.x, goal.y - this.y) < 320 ? (findPath(this.grid, this, goal, 8000) ?? []) : [];
        this.restMs = between(this.rng, ANIMAL_TUNING.dog.restMs);
      }
    }
    this.move(dtMs, this.followMs > 0 ? 70 : ANIMAL_TUNING.dog.speed, player);
    this.setDepth(DEPTH.world + this.y);
    this.tag.place(this.x, this.y - 16);
  }

  private move(dtMs: number, speed: number, player: Point): void {
    let budget = (speed * dtMs) / 1000;
    let moved = false;
    while (this.path.length && budget > 0) {
      const goal = this.path[0];
      const before = Math.hypot(goal.x - this.x, goal.y - this.y);
      const step = stepTowards(this, goal, budget);
      if (Math.abs(step.x - this.x) > 0.01) this.setFlipX(step.x < this.x);
      this.setPosition(step.x, step.y);
      moved = true;
      budget -= Math.min(before, budget);
      if (step.arrived) this.path.shift();
      else break;
    }
    if (moved) this.play(walkAnim(this.scene, 'dog'), true);
    else {
      this.stop();
      // Waiting for the player: sit and look at them; resting alone: sit or stand wagging.
      if (this.followMs > 0) this.setFlipX(player.x < this.x);
      this.setFrame(this.followMs > 0 || this.restMs > 3000 ? animalFrame('dog', 'sit') : animalFrame('dog', 'idle'));
    }
  }
}

/** Creates every animal from world/ambientVillagers.ts; call update() once per frame. */
export function createAnimals(scene: Phaser.Scene, grid: WalkGrid, isWater: (p: Point) => boolean, rng: Rng = Math.random): { update(dtMs: number, player: Point, playerMoving: boolean, phase: DayPhase): void } {
  const animals = AMBIENT_ANIMALS.flatMap((group) =>
    Array.from({ length: group.count }, () => new Animal(scene, group.kind, group.area, rng, group.kind === 'duck' ? isWater : (p) => isFree(grid, p))),
  );
  const dog = new Dog(scene, grid, rng);
  let phase: DayPhase | null = null;
  return {
    update(dtMs, player, playerMoving, now) {
      const dt = Math.min(dtMs, 100);
      if (now !== phase) {
        phase = now;
        for (const a of animals) a.setPhase(now);
        dog.setPhase(now);
      }
      for (const a of animals) a.update(dt);
      dog.update(dt, player, playerMoving);
    },
  };
}
