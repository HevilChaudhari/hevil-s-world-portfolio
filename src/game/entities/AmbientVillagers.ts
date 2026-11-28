import Phaser from 'phaser';
import type { BuildingId } from '@/data/buildings';
import type { NpcId } from '@/data/npcs';
import { TEXTURE_KEYS, type TextureKey } from '../config/assetKeys';
import { DEPTH } from '../config/constants';
import { AMBIENT_TUNING, VILLAGER_FEET_ROW, VILLAGER_FRAME } from '../config/villagerConfig';
import { FISHING_ROD_ANCHOR, FISHING_ROD_FRAME, FISHING_ROD_FRAMES } from '../assets/placeholders/fishingRod';
import { AMBIENT_FISHERS, AMBIENT_PLAY_GROUPS, AMBIENT_ROAMERS, POINTS_OF_INTEREST, RIVER_FALL_SPOTS, type AmbientFisher, type AmbientPlayGroup, type AmbientRoamer } from '../world/ambientVillagers';
import type { Seat, SeatRegistry } from '../world/benchSeats';
import { NPC_CHATTER, locationHints, nearestBuilding, proximity } from '../world/idleChatter';
import { findPath, nearestFree, type WalkGrid } from '../maps/topdown/walkGrid';
import { TagGame, isInFront, stepTowards, weightedPick, type Point, type Rng } from './ambientMotion';
import { playEffect } from './effects';
import { BananaPeels } from './BananaPeels';
import { BANANA_FRAMES } from '../assets/placeholders/villageFx';
import { facingTowards, type Facing } from './facing';
import { NameTag, SpeechBubble } from './NameTag';
import type { Npc } from './Npc';
import { chooseDestination, freePoints } from './roaming';
import { registerVillagerAnimations, villagerAnim, villagerSitAnim } from './villagerAnimations';

/** Long frames (tab in the background) would teleport villagers; cap the step. */
const MAX_STEP_MS = 100;

/** Idle visits: tuning in ms / px. */
export const VISIT_TUNING = {
  /** The player must stand still (and not be at a door, sign or villager) this long. */
  idleBeforeVisitMs: 9000,
  /** Time between two visits. */
  cooldownMs: 22000,
  /** How long the visitor talks. */
  chatMs: 4500,
  /** Roamers further than this (walking distance) don't come; kids stay closer to their garden. */
  maxWalkPx: 700,
  maxKidWalkPx: 320,
  /** Villagers who stay put (anglers, named and seated villagers) call out within this distance. */
  callOutPx: 170,
  /** Chance that a line points out the building the player is standing next to. */
  locationHintChance: 0.4,
  /** Visitors walk a little faster than their stroll. */
  speedFactor: 1.5,
  /** The visit is called off when the player wanders this far from where they stood. */
  giveUpPx: 48,
} as const;

/** Roaming: how long villagers linger at a spot or sit on a bench (ms, random in range). */
export const ROAM_TUNING = { lingerMs: [1500, 6000], sitMs: [8000, 22000], lookAroundMs: [1200, 3000] } as const;

/** Mayank's antics: chances per new destination, and the ball prank timer (ms). */
/** Golu's snacks: time between bananas (ms), bite timing, and where the peel lands (px from him). */
/** Where Golu holds the banana, from his feet (px): beside his chin. */
const BANANA_HAND = { x: 7, y: -15 } as const;
export const BANANA_TUNING = { snackEveryMs: [14000, 26000], biteMs: 650, throwMs: 520, throwPx: [16, 34] } as const;

export const MAYANK_TUNING = { tripChance: 0.3, riverChance: 0.2, prankEveryMs: [40000, 75000], prankHoldMs: 3800 } as const;

/** Height of the head top above the feet (px), where name tags sit. */
const HEAD_HEIGHT = { adult: 34, kid: 26 } as const;

const between = (rng: Rng, [min, max]: readonly [number, number]) => min + rng() * (max - min);

/** A villager sprite standing on its feet, y-sorted, with idle/walk animations, a name tag and a speech bubble. */
class AmbientSprite extends Phaser.GameObjects.Sprite {
  facing: Facing = 'down';
  readonly tag: NameTag;
  private readonly bubble: SpeechBubble;
  private talkingMs = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, texture: TextureKey, name: string, readonly headHeight: number = HEAD_HEIGHT.adult) {
    super(scene, x, y, texture, 0);
    scene.add.existing(this);
    this.setOrigin(0.5, VILLAGER_FEET_ROW / VILLAGER_FRAME.height);
    registerVillagerAnimations(scene.anims, texture);
    this.tag = new NameTag(scene, name);
    this.bubble = new SpeechBubble(scene);
    this.syncDepth();
  }

  show(kind: 'idle' | 'walk', facing: Facing, frameRate?: number): void {
    const key = villagerAnim(this.texture.key, kind, facing);
    this.facing = facing;
    if (this.anims.currentAnim?.key === key && (frameRate === undefined || this.anims.frameRate === frameRate)) return;
    // Keep the stride when only the direction changes.
    const startFrame = kind === 'walk' && this.anims.currentAnim?.key.includes('-walk-') ? (this.anims.currentFrame?.index ?? 1) - 1 : 0;
    this.play({ key, startFrame, ...(frameRate !== undefined ? { frameRate } : {}) });
  }

  say(text: string, ms: number): void {
    this.bubble.say(text);
    this.talkingMs = ms;
  }

  get talking(): boolean {
    return this.talkingMs > 0;
  }

  /** Call once per frame: bubble timer and positions of tag and bubble. */
  tick(dtMs: number): void {
    if (this.talkingMs > 0) {
      this.talkingMs -= dtMs;
      if (this.talkingMs <= 0) this.bubble.hide();
    }
    this.bubble.place(this.x, this.y - this.headHeight - 10);
  }

  /** Depth from the feet; the name tag follows the head. */
  syncDepth(): void {
    this.setDepth(DEPTH.world + this.y);
    this.tag.place(this.x, this.y - this.headHeight);
  }
}

interface ErrandPlan {
  /** Waypoints to the destination (from findPath). */
  path: Point[];
  speed: number;
  /** Who to face and talk to on arrival. */
  face: () => Point;
  line: string;
  chatMs: number;
  /** Where to walk back to afterwards (none: the errand ends after the chat). */
  home?: () => Point;
  onArrive?: () => void;
  onChatEnd?: () => void;
  /** Checked while walking there and while chatting: true calls the errand off. */
  giveUp?: () => boolean;
}

/** Moves s along path (consuming reached points) by `budget` px; true once the path is used up. */
function followPath(s: AmbientSprite, path: Point[], budget: number, speed: number): boolean {
  while (path.length && budget > 0) {
    const goal = path[0];
    const before = Math.hypot(goal.x - s.x, goal.y - s.y);
    if (before > 0.01) s.show('walk', facingTowards(s.x, s.y, goal.x, goal.y), speed > 45 ? AMBIENT_TUNING.runFrameRate : AMBIENT_TUNING.walkFrameRate + 1);
    const step = stepTowards(s, goal, budget);
    s.setPosition(step.x, step.y);
    budget -= Math.min(before, budget);
    if (step.arrived) path.shift();
    else break;
  }
  s.syncDepth();
  if (!path.length) {
    s.show('idle', s.facing);
    return true;
  }
  return false;
}

/** Walk somewhere (around obstacles), say something, maybe walk back. Shared by roamers, kids and Mayank's prank. */
class Errand {
  private phase: 'go' | 'chat' | 'back' = 'go';
  private path: Point[];
  private chatLeft = 0;

  constructor(
    private readonly s: AmbientSprite,
    private readonly grid: WalkGrid,
    private readonly plan: ErrandPlan,
  ) {
    this.path = [...plan.path];
  }

  /** True once the errand is over. */
  update(dtMs: number): boolean {
    if (this.phase === 'go') {
      if (this.plan.giveUp?.()) return this.goBack();
      if (this.follow(dtMs)) {
        this.phase = 'chat';
        this.chatLeft = this.plan.chatMs;
        this.plan.onArrive?.();
        this.s.say(this.plan.line, this.plan.chatMs);
      }
    } else if (this.phase === 'chat') {
      const f = this.plan.face();
      this.s.show('idle', facingTowards(this.s.x, this.s.y, f.x, f.y));
      this.chatLeft -= dtMs;
      if (this.chatLeft <= 0 || this.plan.giveUp?.()) {
        this.plan.onChatEnd?.();
        return this.goBack();
      }
    } else if (this.follow(dtMs)) {
      return true;
    }
    return false;
  }

  /** Starts walking back; true when there is nowhere to go back to (done). */
  private goBack(): boolean {
    if (!this.plan.home) return true;
    this.phase = 'back';
    const home = this.plan.home();
    this.path = findPath(this.grid, this.s, home) ?? [];
    this.path.push(home);
    return false;
  }

  private follow(dtMs: number): boolean {
    return followPath(this.s, this.path, (this.plan.speed * dtMs) / 1000, this.plan.speed);
  }
}

interface RoamWorld {
  grid: WalkGrid;
  seats: SeatRegistry;
  pois: readonly Point[];
  freeSpots: readonly Point[];
  rng: Rng;
}

/**
 * A villager who roams freely: picks a destination (a bench, a place of
 * interest or any walkable spot within range), walks there by pathfinding,
 * lingers or sits, then picks the next one. Waits when the player stands in
 * the way. Errands (visits, pranks) interrupt the roaming.
 */
class Roamer extends AmbientSprite {
  errand: Errand | null = null;
  protected mode: 'idle' | 'walk' | 'sit' = 'idle';
  protected path: Point[] = [];
  protected waitMs: number;
  /** Scripted moments (Mayank's antics) pause the roaming logic. */
  protected scripted = false;
  private seat: Seat | null = null;
  private seatTarget: Seat | null = null;
  private lookMs = 0;

  constructor(
    scene: Phaser.Scene,
    readonly def: AmbientRoamer,
    protected readonly world: RoamWorld,
  ) {
    super(scene, def.home.x, def.home.y, def.texture, def.name, def.kid ? HEAD_HEIGHT.kid : HEAD_HEIGHT.adult);
    this.waitMs = world.rng() * 3000;
    this.show('idle', 'down');
  }

  get seated(): boolean {
    return this.mode === 'sit';
  }

  /** Free to walk over to the player. */
  get available(): boolean {
    return !this.errand && !this.scripted && !this.seated;
  }

  startErrand(errand: Errand): void {
    this.path = [];
    this.releaseSeatTarget();
    this.mode = 'idle';
    this.errand = errand;
  }

  update(dtMs: number, player: Point): void {
    if (this.errand) {
      if (this.errand.update(dtMs)) {
        this.errand = null;
        this.waitMs = 800;
      }
    } else if (!this.scripted) {
      if (this.mode === 'sit') this.updateSitting(dtMs);
      else if (this.mode === 'walk') this.updateWalking(dtMs, player);
      else this.updateIdle(dtMs);
    }
    this.tick(dtMs);
  }

  /** Called when a walk ends (not at a seat). Subclasses can start antics here. */
  protected arrived(): void {
    this.mode = 'idle';
    this.waitMs = between(this.world.rng, ROAM_TUNING.lingerMs);
  }

  /** Picks the next destination and a path to it. */
  protected pickNext(): void {
    const d = chooseDestination(this.world.rng, { home: this.def.home, roam: this.def.roam, sitChance: this.def.sitChance, pois: this.world.pois, freeSpots: this.world.freeSpots, seats: this.world.seats });
    if (!d) {
      this.waitMs = 2000;
      return;
    }
    let target: Point;
    if (d.kind === 'seat') {
      if (!this.world.seats.take(d.seat.id, this.def.id)) {
        this.waitMs = 500;
        return;
      }
      this.seatTarget = d.seat;
      target = d.seat.front;
    } else target = d.point;
    this.walkTo(target);
  }

  protected walkTo(target: Point): boolean {
    const path = findPath(this.world.grid, this, target);
    if (!path) {
      this.releaseSeatTarget();
      this.waitMs = 1500;
      return false;
    }
    this.path = path;
    this.mode = 'walk';
    return true;
  }

  private releaseSeatTarget(): void {
    if (this.seatTarget && !this.seat) this.world.seats.release(this.def.id);
    this.seatTarget = null;
  }

  private updateIdle(dtMs: number): void {
    this.waitMs -= dtMs;
    this.lookMs -= dtMs;
    if (this.lookMs <= 0) {
      // Look around while lingering.
      const looks: Facing[] = ['down', 'down-left', 'down-right', 'left', 'right'];
      this.show('idle', looks[Math.floor(this.world.rng() * looks.length)]);
      this.lookMs = between(this.world.rng, ROAM_TUNING.lookAroundMs);
    }
    if (this.waitMs <= 0) this.pickNext();
  }

  private updateWalking(dtMs: number, player: Point): void {
    const next = this.path[0];
    if (next) {
      const len = Math.hypot(next.x - this.x, next.y - this.y) || 1;
      if (isInFront(this, (next.x - this.x) / len, (next.y - this.y) / len, player, AMBIENT_TUNING.yieldDistance)) {
        this.show('idle', facingTowards(this.x, this.y, next.x, next.y));
        return;
      }
    }
    if (!followPath(this, this.path, (this.def.speed * dtMs) / 1000, this.def.speed)) return;
    if (this.seatTarget) this.sitDown(this.seatTarget);
    else this.arrived();
  }

  private sitDown(seat: Seat): void {
    this.seat = seat;
    this.seatTarget = null;
    this.mode = 'sit';
    this.facing = 'down';
    this.setPosition(seat.x, seat.feetY);
    this.syncDepth();
    this.play(villagerSitAnim(this.texture.key), true);
    this.waitMs = between(this.world.rng, ROAM_TUNING.sitMs);
  }

  private updateSitting(dtMs: number): void {
    this.waitMs -= dtMs;
    if (this.waitMs > 0 || !this.seat) return;
    // Stand up in front of the bench and move on.
    this.setPosition(this.seat.front.x, this.seat.front.y);
    this.world.seats.release(this.def.id);
    this.seat = null;
    this.mode = 'idle';
    this.waitMs = 300;
    this.syncDepth();
  }
}

/**
 * Mayank: roams like everyone else, but now and then trips over nothing or
 * attempts a backflip into the river. Also borrows the garden kids' ball.
 */
class Mayank extends Roamer {
  private tripInMs = -1;
  private riverSpot: { bank: Point; water: Point } | null = null;

  protected override pickNext(): void {
    const rng = this.world.rng;
    if (rng() < MAYANK_TUNING.riverChance) {
      const spot = RIVER_FALL_SPOTS[Math.floor(rng() * RIVER_FALL_SPOTS.length)];
      if (this.walkTo(spot.bank)) {
        this.riverSpot = spot;
        return;
      }
    }
    super.pickNext();
    if (this.mode === 'walk' && rng() < MAYANK_TUNING.tripChance) this.tripInMs = 1500 + rng() * 2500;
  }

  override update(dtMs: number, player: Point): void {
    if (this.mode === 'walk' && !this.errand && !this.scripted && this.tripInMs > 0) {
      this.tripInMs -= dtMs;
      if (this.tripInMs <= 0) this.trip();
    }
    super.update(dtMs, player);
  }

  protected override arrived(): void {
    super.arrived();
    if (this.riverSpot) {
      const spot = this.riverSpot;
      this.riverSpot = null;
      this.riverFall(spot);
    }
  }

  /** Face-plant: lies flat for a moment, dust puff, excuse, back up. */
  private trip(): void {
    const scene = this.scene;
    const lines = ['I meant to do that!', 'Ow! My gains!', 'The floor attacked me!', 'Who put that there?!'];
    this.scripted = true;
    this.stop();
    this.setAngle(this.facing.includes('left') ? -90 : 90);
    playEffect(scene, TEXTURE_KEYS.fxDust, this.x, this.y + 1);
    this.say(lines[Math.floor(this.world.rng() * lines.length)], 2000);
    scene.time.delayedCall(1500, () => {
      this.setAngle(0);
      this.show('idle', this.facing);
      scene.time.delayedCall(400, () => (this.scripted = false));
    });
  }

  /** "Watch this backflip!" ... splash ... "HELP!" ... "oh, it's shallow" ... climbs out dripping. */
  private riverFall(spot: { bank: Point; water: Point }): void {
    const scene = this.scene;
    this.scripted = true;
    this.show('idle', 'down');
    this.say('Watch this backflip!', 1400);
    scene.time.delayedCall(1300, () => {
      const from = { x: this.x, y: this.y };
      scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 520,
        onUpdate: (tw) => {
          const t = tw.getValue() ?? 1;
          this.setPosition(from.x + (spot.water.x - from.x) * t, from.y + (spot.water.y - from.y) * t - Math.sin(t * Math.PI) * 16);
          this.setAngle(t * 360);
          this.syncDepth();
        },
        onComplete: () => this.splashDown(spot),
      });
    });
  }

  private splashDown(spot: { bank: Point; water: Point }): void {
    const scene = this.scene;
    this.setAngle(0);
    this.setPosition(spot.water.x, spot.water.y + 6);
    // Only the head and shoulders above the water.
    this.setCrop(0, 0, VILLAGER_FRAME.width, VILLAGER_FEET_ROW - 14);
    this.syncDepth();
    playEffect(scene, TEXTURE_KEYS.fxSplash, spot.water.x, spot.water.y + 3);
    this.say("HELP! I can't swim!", 1800);
    let flails = 0;
    const flail = scene.time.addEvent({
      delay: 220,
      repeat: 9,
      callback: () => this.show('idle', ++flails % 2 ? 'down-left' : 'down-right'),
    });
    scene.time.delayedCall(2300, () => {
      flail.remove();
      this.show('idle', 'down');
      this.say("...oh. It's shallow.", 1700);
    });
    scene.time.delayedCall(4100, () => {
      this.setCrop();
      this.setPosition(spot.water.x, spot.water.y);
      this.setTint(0x9fc4ff); // dripping wet
      this.show('walk', 'up', AMBIENT_TUNING.walkFrameRate);
      scene.tweens.add({
        targets: this,
        x: spot.bank.x,
        y: spot.bank.y,
        duration: 650,
        onUpdate: () => this.syncDepth(),
        onComplete: () => {
          this.show('idle', 'down');
          this.say('Nobody saw that. NOBODY.', 2400);
          scene.time.delayedCall(3200, () => this.clearTint());
          scene.time.delayedCall(1200, () => {
            this.scripted = false;
            this.waitMs = 1500;
          });
        },
      });
    });
  }
}

/**
 * Golu: roams like everyone else, and every so often stops for a banana. He
 * eats it in a few bites (the banana in his hand shrinks), then tosses the
 * peel over his shoulder; it lands on a free spot nearby and stays there.
 */
class BananaEater extends Roamer {
  private snackMs: number;
  private banana: Phaser.GameObjects.Sprite | null = null;

  constructor(
    scene: Phaser.Scene,
    def: AmbientRoamer,
    world: RoamWorld,
    private readonly peels: BananaPeels,
  ) {
    super(scene, def, world);
    this.snackMs = between(world.rng, BANANA_TUNING.snackEveryMs) * 0.5;
  }

  override update(dtMs: number, player: Point): void {
    if (this.mode === 'idle' && !this.errand && !this.scripted) {
      this.snackMs -= dtMs;
      if (this.snackMs <= 0) this.eat();
    }
    super.update(dtMs, player);
    // The banana stays in his hand, up by his mouth.
    this.banana?.setPosition(this.x + BANANA_HAND.x, this.y + BANANA_HAND.y).setDepth(DEPTH.world + this.y + 0.5);
  }

  /** "Got me after a slip": owns up to it. */
  apologise(): void {
    if (!this.scripted) this.say(['Oops! My bad!', 'Sorry! That was mine.', 'Ha! I mean... sorry!'][Math.floor(this.world.rng() * 3)], 2200);
  }

  private eat(): void {
    const scene = this.scene;
    const { biteMs } = BANANA_TUNING;
    this.scripted = true;
    this.snackMs = between(this.world.rng, BANANA_TUNING.snackEveryMs);
    this.show('idle', 'down');
    this.banana = scene.add.sprite(this.x + BANANA_HAND.x, this.y + BANANA_HAND.y, TEXTURE_KEYS.banana, BANANA_FRAMES.whole).setOrigin(0.5, 1);
    this.say(['Snack time!', 'Banana o clock!', 'Mmm, banana!'][Math.floor(this.world.rng() * 3)], biteMs * 2);
    const bites = [BANANA_FRAMES.bitten, BANANA_FRAMES.nearlyGone, BANANA_FRAMES.peel];
    bites.forEach((frame, i) => scene.time.delayedCall(biteMs * (i + 1), () => this.banana?.setFrame(frame)));
    scene.time.delayedCall(biteMs * 4, () => this.throwPeel());
  }

  private throwPeel(): void {
    const scene = this.scene;
    this.banana?.destroy();
    this.banana = null;
    const rng = this.world.rng;
    const angle = rng() * Math.PI * 2;
    const distance = between(rng, BANANA_TUNING.throwPx);
    const spot = nearestFree(this.world.grid, { x: this.x + Math.cos(angle) * distance, y: this.y + Math.sin(angle) * distance * 0.6 }, 16);
    this.show('idle', spot ? facingTowards(this.x, this.y, spot.x, spot.y) : 'down');
    if (!spot) {
      this.scripted = false;
      return;
    }
    // The peel spins through the air in an arc and lands on the ground.
    const from = { x: this.x + BANANA_HAND.x, y: this.y + BANANA_HAND.y };
    const flying = scene.add.sprite(from.x, from.y, TEXTURE_KEYS.bananaPeel, 1).setOrigin(0.5, 1).setDepth(DEPTH.world + this.y + 1);
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: BANANA_TUNING.throwMs,
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 1;
        flying.setPosition(from.x + (spot.x - from.x) * t, from.y + (spot.y - from.y) * t - Math.sin(t * Math.PI) * 14);
        flying.setAngle(t * 540);
      },
      onComplete: () => {
        flying.destroy();
        this.peels.drop(spot.x, spot.y);
        this.say(['Whoops.', 'Bin? What bin?', 'Someone will clean that up.'][Math.floor(rng() * 3)], 1800);
        scene.time.delayedCall(900, () => (this.scripted = false));
      },
    });
  }
}

/** Stands at the water's edge with a rod; the float bobs and now and then a fish bites. Calls out instead of walking over. */
class Fisher extends AmbientSprite {
  private readonly rod: Phaser.GameObjects.Sprite;
  private untilBite: number;
  private biteLeft = 0;

  constructor(
    scene: Phaser.Scene,
    readonly def: AmbientFisher,
    private readonly rng: Rng,
  ) {
    super(scene, def.x, def.y, def.texture, def.name, def.kid ? HEAD_HEIGHT.kid : HEAD_HEIGHT.adult);
    this.show('idle', def.facing);
    // Kids hold the rod a little lower.
    this.rod = scene.add.sprite(def.x, def.y + (def.kid ? 2 : 0), TEXTURE_KEYS.fishingRod, 0);
    this.rod.setOrigin(FISHING_ROD_ANCHOR.x / FISHING_ROD_FRAME.width, FISHING_ROD_ANCHOR.y / FISHING_ROD_FRAME.height);
    // Facing up, the rod rises behind the angler; facing down it is held in front.
    this.rod.setDepth(DEPTH.world + def.y + (def.facing === 'up' ? -0.5 : 0.5));
    const key = `${TEXTURE_KEYS.fishingRod}-float-${def.facing}`;
    if (!scene.anims.exists(key)) {
      scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(TEXTURE_KEYS.fishingRod, { frames: [...FISHING_ROD_FRAMES[def.facing]] }), frameRate: 1.6, repeat: -1 });
    }
    this.rod.play(key);
    this.untilBite = this.nextBiteIn();
  }

  private nextBiteIn(): number {
    return between(this.rng, AMBIENT_TUNING.biteEveryMs);
  }

  update(dtMs: number): void {
    this.tick(dtMs);
    if (this.biteLeft > 0) {
      this.biteLeft -= dtMs;
      if (this.biteLeft <= 0) this.rod.play(`${TEXTURE_KEYS.fishingRod}-float-${this.def.facing}`);
      return;
    }
    this.untilBite -= dtMs;
    if (this.untilBite <= 0) {
      this.rod.stop();
      this.rod.setFrame(this.def.facing === 'down' ? FISHING_ROD_FRAMES.downBite : FISHING_ROD_FRAMES.upBite);
      this.biteLeft = AMBIENT_TUNING.biteMs;
      this.untilBite = this.nextBiteIn();
    }
  }
}

/** Kids playing tag in a garden (logic in TagGame), with their ball. A kid can leave the game on an errand. */
class PlayGroup {
  readonly game: TagGame;
  readonly kids: AmbientSprite[];
  readonly errands: (Errand | null)[];
  readonly ball: Phaser.GameObjects.Image;
  /** Who holds the ball (Mayank, during his prank), or null when it lies in the garden. */
  ballHolder: AmbientSprite | null = null;

  constructor(
    scene: Phaser.Scene,
    readonly def: AmbientPlayGroup,
    rng: Rng,
  ) {
    this.game = new TagGame(
      def.area,
      def.kids.map((k) => k.start),
      rng,
    );
    this.kids = def.kids.map((k, i) => {
      const s = new AmbientSprite(scene, this.game.kids[i].x, this.game.kids[i].y, k.texture, k.name, HEAD_HEIGHT.kid);
      s.show('idle', i % 2 === 0 ? 'down-right' : 'down-left');
      return s;
    });
    this.errands = def.kids.map(() => null);
    this.ball = scene.add.image(def.ball.x, def.ball.y, TEXTURE_KEYS.ball).setOrigin(0.5, 1).setDepth(DEPTH.world + def.ball.y);
  }

  update(dtMs: number): void {
    this.game.step(dtMs);
    this.kids.forEach((sprite, i) => {
      const errand = this.errands[i];
      if (errand) {
        if (errand.update(dtMs)) {
          this.errands[i] = null;
          this.game.rejoin(i, sprite);
        }
      } else {
        const k = this.game.kids[i];
        sprite.setPosition(k.x, k.y);
        sprite.syncDepth();
        if (k.moving) sprite.show('walk', facingTowards(0, 0, k.dx, k.dy), k.running ? AMBIENT_TUNING.runFrameRate : AMBIENT_TUNING.walkFrameRate);
        else sprite.show('idle', sprite.facing);
      }
      sprite.tick(dtMs);
    });
    // Held up beside the head (clear of the name tag), drawn over the tags.
    if (this.ballHolder) this.ball.setPosition(this.ballHolder.x + 9, this.ballHolder.y - this.ballHolder.headHeight + 9).setDepth(DEPTH.prompt - 15);
  }

  startErrand(i: number, errand: Errand): void {
    this.game.leave(i);
    this.errands[i] = errand;
  }

  /** The ball flies back to its spot in a little arc. */
  throwBallHome(scene: Phaser.Scene): void {
    this.ballHolder = null;
    const { x, y } = this.def.ball;
    const from = { x: this.ball.x, y: this.ball.y };
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 900,
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 1;
        this.ball.setPosition(from.x + (x - from.x) * t, from.y + (y - from.y) * t - Math.sin(t * Math.PI) * 30);
      },
      onComplete: () => this.ball.setPosition(x, y).setDepth(DEPTH.world + y),
    });
    this.ball.setDepth(DEPTH.world + 2000);
  }
}

export interface AmbientFrame {
  /** Player feet. */
  player: Point;
  /** The player stands still (or sits) and isn't using a door, sign, villager or a panel. */
  idle: boolean;
}

export interface AmbientContext {
  /** Named villagers (they call out from where they stand). */
  npcs: readonly { id: NpcId; npc: Npc }[];
  /** Building doors, for location hints and as places to walk to. */
  doors: readonly (Point & { building: BuildingId })[];
  /** Bench seats, shared with the player. */
  seats: SeatRegistry;
}

const pathLength = (points: readonly Point[], from: Point) =>
  points.reduce((sum, p, i) => sum + Math.hypot(p.x - (i ? points[i - 1].x : from.x), p.y - (i ? points[i - 1].y : from.y)), 0);

/**
 * Creates every ambient villager from world/ambientVillagers.ts; call update()
 * once per frame.
 *
 * Idle visits: when the player stands still for a while, someone reacts, and
 * location decides who: everyone near enough is a candidate, weighted by their
 * chattiness and (strongly) by how close they are. Roamers and kids walk over,
 * anglers and named or seated villagers call out from where they are, and lines
 * may point out the building the player is standing next to.
 */
export interface AmbientVillagers {
  update(dtMs: number, frame: AmbientFrame): void;
  /** Banana peels on the ground (the scene checks the player's feet against them). */
  readonly peels: BananaPeels;
  /** The player just slipped at `at`: Golu apologises and Mayank laughs, if they are near. */
  reactToSlip(at: Point): void;
}

export function createAmbientVillagers(scene: Phaser.Scene, grid: WalkGrid, ctx: AmbientContext, rng: Rng = Math.random): AmbientVillagers {
  const world: RoamWorld = {
    grid,
    seats: ctx.seats,
    // Doors (a step in front) and the hand-picked spots.
    pois: [...ctx.doors.map((d) => nearestFree(grid, { x: d.x, y: d.y + 14 }, 16)).filter((p): p is Point => p !== null), ...POINTS_OF_INTEREST],
    freeSpots: freePoints(grid),
    rng,
  };
  const peels = new BananaPeels(scene);
  const roamers = AMBIENT_ROAMERS.map((def) => (def.id === 'mayank' ? new Mayank(scene, def, world) : def.id === 'banana' ? new BananaEater(scene, def, world, peels) : new Roamer(scene, def, world)));
  const golu = roamers.find((r): r is BananaEater => r instanceof BananaEater) ?? null;
  const fishers = AMBIENT_FISHERS.map((def) => new Fisher(scene, def, rng));
  const groups = AMBIENT_PLAY_GROUPS.map((def) => new PlayGroup(scene, def, rng));
  const mayank = roamers.find((r): r is Mayank => r instanceof Mayank) ?? null;
  let idleMs = 0;
  let cooldownMs = 0;
  let anchor: Point | null = null;
  let player: Point = { x: 0, y: 0 };
  let prankMs: number = MAYANK_TUNING.prankEveryMs[0];

  const pick = <T>(items: readonly T[]): T => items[Math.floor(rng() * items.length)];
  /** A villager's own line, or now and then a hint about the building the player is next to. */
  const lineFor = (own: readonly string[]): string => {
    const building = nearestBuilding(ctx.doors, player);
    return building && rng() < VISIT_TUNING.locationHintChance ? pick(locationHints(building)) : pick(own);
  };
  const playerWalkedOff = () => !anchor || Math.hypot(player.x - anchor.x, player.y - anchor.y) > VISIT_TUNING.giveUpPx;
  const spotBeside = (from: Point): Point | null => {
    const side = from.x < player.x ? -1 : 1;
    return nearestFree(grid, { x: player.x + side * 20, y: player.y + 2 }, 16) ?? nearestFree(grid, { x: player.x, y: player.y + 18 }, 16);
  };
  const visitErrand = (s: AmbientSprite, path: Point[], speed: number, lines: readonly string[], home?: () => Point) =>
    new Errand(s, grid, { path, speed, face: () => player, line: lineFor(lines), chatMs: VISIT_TUNING.chatMs, home, giveUp: playerWalkedOff });

  interface Candidate {
    weight: number;
    act: () => void;
  }

  const callOut = (who: { x: number; y: number }, chattiness: number, act: () => void, list: Candidate[]) => {
    const d = Math.hypot(who.x - player.x, who.y - player.y);
    if (d <= VISIT_TUNING.callOutPx && chattiness > 0) list.push({ weight: chattiness * proximity(d), act });
  };

  const candidates = (): Candidate[] => {
    const list: Candidate[] = [];
    for (const r of roamers) {
      if (r.def.chattiness <= 0) continue;
      if (r.seated) {
        callOut(r, r.def.chattiness, () => r.say(lineFor(r.def.lines), VISIT_TUNING.chatMs), list);
        continue;
      }
      if (!r.available) continue;
      const spot = spotBeside(r);
      const path = spot && findPath(grid, r, spot);
      const len = path ? pathLength(path, r) : Infinity;
      if (!path || len > VISIT_TUNING.maxWalkPx) continue;
      list.push({ weight: r.def.chattiness * proximity(len), act: () => r.startErrand(visitErrand(r, path, r.def.speed * VISIT_TUNING.speedFactor, r.def.lines)) });
    }
    for (const g of groups) {
      g.kids.forEach((kid, i) => {
        const def = g.def.kids[i];
        if (g.errands[i] || g.game.isAway(i) || def.chattiness <= 0) return;
        const spot = spotBeside(kid);
        const path = spot && findPath(grid, kid, spot);
        const len = path ? pathLength(path, kid) : Infinity;
        if (!path || len > VISIT_TUNING.maxKidWalkPx) return;
        const home = { x: kid.x, y: kid.y };
        list.push({ weight: def.chattiness * proximity(len), act: () => g.startErrand(i, visitErrand(kid, path, 60, def.lines, () => home)) });
      });
    }
    for (const f of fishers) callOut(f, f.def.chattiness, () => f.say(lineFor(f.def.lines), VISIT_TUNING.chatMs), list);
    for (const { id, npc } of ctx.npcs) callOut(npc, NPC_CHATTER[id].chattiness, () => npc.callOut(lineFor(NPC_CHATTER[id].lines), VISIT_TUNING.chatMs), list);
    return list;
  };

  const startVisit = (): void => {
    const list = candidates();
    const i = weightedPick(
      list.map((c) => c.weight),
      rng,
    );
    if (i === null) return;
    anchor = { ...player };
    list[i].act();
  };

  /** Mayank grabs the garden kids' ball, holds it up while they protest, then throws it back. */
  const startPrank = (): void => {
    const g = groups[0];
    if (!mayank || !mayank.available || !g || g.ballHolder) return;
    const spot = nearestFree(grid, { x: g.def.ball.x + 14, y: g.def.ball.y }, 16);
    const path = spot && findPath(grid, mayank, spot);
    if (!path) return;
    mayank.startErrand(
      new Errand(mayank, grid, {
        path,
        speed: mayank.def.speed * VISIT_TUNING.speedFactor,
        face: () => g.kids[0],
        line: pick(['Mine now! Ha ha!', 'Nice ball. My ball now!', 'Who wants it? Come get it!']),
        chatMs: MAYANK_TUNING.prankHoldMs,
        onArrive: () => {
          g.ballHolder = mayank;
          g.kids.forEach((kid, i) => kid.say(i === 0 ? 'Hey! Give it back, Mayank!' : i === 1 ? 'Mayank, no fair!' : 'Not again!', MAYANK_TUNING.prankHoldMs));
        },
        onChatEnd: () => {
          g.throwBallHome(scene);
          mayank.say('Kidding, kidding! Catch!', 2200);
        },
      }),
    );
  };

  return {
    peels,
    reactToSlip(at) {
      const near = (s: AmbientSprite | null) => s && Math.hypot(s.x - at.x, s.y - at.y) < 220;
      if (near(golu)) golu?.apologise();
      if (near(mayank) && mayank?.available) mayank.say(pick(['HAHAHA! Bro!', 'Gravity wins again!', 'Did you see that?! Ha!']), 2400);
    },
    update(dtMs, frame) {
      const dt = Math.min(dtMs, MAX_STEP_MS);
      player = frame.player;
      const talking = roamers.some((r) => r.errand) || groups.some((g) => g.errands.some(Boolean)) || fishers.some((f) => f.talking);
      if (!talking) anchor = null;
      cooldownMs = Math.max(0, cooldownMs - dt);
      idleMs = frame.idle && !talking ? idleMs + dt : 0;
      if (idleMs >= VISIT_TUNING.idleBeforeVisitMs && cooldownMs === 0) {
        idleMs = 0;
        cooldownMs = VISIT_TUNING.cooldownMs;
        startVisit();
      }
      prankMs -= dt;
      if (prankMs <= 0) {
        prankMs = between(rng, MAYANK_TUNING.prankEveryMs);
        startPrank();
      }
      for (const r of roamers) r.update(dt, player);
      peels.update(dt);
      for (const f of fishers) f.update(dt);
      for (const g of groups) g.update(dt);
    },
  };
}
