import Phaser from 'phaser';
import { DEPTH } from '../config/constants';
import { TEXTURE_KEYS } from '../config/assetKeys';
import { PLAYER_BODY, PLAYER_FEET_ROW, PLAYER_FRAME, PLAYER_MOVEMENT } from '../config/playerConfig';
import type { MovementIntent } from '../systems/KeyboardInput';
import { facingForInput, isDiagonal, type Facing } from './facing';
import { axis, stepVelocity } from './movement';
import { playerAnim, registerPlayerAnimations } from './playerAnimations';
import { PLAYER_GAMING, ensurePlayerGamingTexture } from './playerGaming';

/** Sprite centre y (origin 0.5) for feet standing at feetY. */
const centreYForFeet = (feetY: number) => feetY - PLAYER_FEET_ROW + PLAYER_FRAME.height / 2;

/** Below this speed (px/s) the idle animation plays. */
const WALK_ANIM_THRESHOLD = 10;
/**
 * Two keys are rarely released on the same frame. For this long after walking
 * diagonally, dropping to one of its two directions keeps the diagonal facing,
 * so stopping from a diagonal walk doesn't snap to a straight pose.
 */
const DIAGONAL_GRACE_MS = 120;

/**
 * The player: a top-down arcade-physics sprite that walks in eight directions
 * (with an animation for each), with smooth acceleration and a feet-only
 * collision box. Depth follows the feet, so it sorts with buildings and trees.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  facing: Facing;
  private diagonalAt = -Infinity;
  /** How long the player has stood still with nothing to do (ms); see PLAYER_GAMING. */
  private idleMs = 0;

  /** (x, feetY): horizontal centre and the y of the feet. */
  constructor(scene: Phaser.Scene, x: number, feetY: number, facing: Facing = 'down') {
    super(scene, x, centreYForFeet(feetY), TEXTURE_KEYS.player, 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    registerPlayerAnimations(scene.anims);
    ensurePlayerGamingTexture(scene);

    this.facing = facing;
    this.body
      .setSize(PLAYER_BODY.width, PLAYER_BODY.height)
      .setOffset(PLAYER_BODY.offsetX, PLAYER_BODY.offsetY)
      .setCollideWorldBounds(true);
    this.play(playerAnim('idle', facing));
    this.setDepth(DEPTH.world + feetY);
  }

  /** True during cutscenes (entering a building, sitting): physics is off and the scene moves the sprite. */
  frozen = false;

  get feetY(): number {
    return this.frozen ? this.y - PLAYER_FRAME.height / 2 + PLAYER_FEET_ROW : this.body.bottom;
  }

  /** Stops physics so a cutscene can move the sprite freely. */
  freeze(): void {
    this.anims.timeScale = 1;
    this.idleMs = 0;
    this.body.setVelocity(0, 0);
    this.body.enable = false;
    this.frozen = true;
  }

  /** Back to normal play, standing at (x, feetY). */
  unfreeze(x: number, feetY: number): void {
    this.body.enable = true;
    this.frozen = false;
    this.setAlpha(1);
    this.placeAt(x, feetY);
  }

  /** Instantly moves the player so its feet stand at (x, feetY), at rest. */
  placeAt(x: number, feetY: number): void {
    this.body.reset(x, centreYForFeet(feetY));
    this.setDepth(DEPTH.world + feetY);
  }

  /**
   * Call once per frame from the scene. `canIdle` = nothing else is going on (no
   * panel or dialogue open), so a long idle may turn into playing the handheld.
   */
  move(intent: MovementIntent, deltaMs: number, canIdle = true): void {
    const input = { x: axis(intent.left, intent.right), y: axis(intent.up, intent.down) };
    const v = stepVelocity(this.body.velocity, input, deltaMs / 1000, PLAYER_MOVEMENT);
    this.body.setVelocity(v.x, v.y);

    this.facing = this.nextFacing(input.x, input.y);
    // Animate from the speed the player really moves at: an axis pushing into a wall/tree/building
    // doesn't count (velocity keeps pressing into the obstacle so the contact flags stay set), and
    // the stride slows down while accelerating, so the feet never slide over the ground.
    const vx = this.canMove(v.x, 'left', 'right') ? v.x : 0;
    const vy = this.canMove(v.y, 'up', 'down') ? v.y : 0;
    const speed = Math.hypot(vx, vy);
    const walking = speed > WALK_ANIM_THRESHOLD;
    // Standing still for a while: take out the handheld (any key puts it away again).
    this.idleMs = walking || input.x !== 0 || input.y !== 0 || !canIdle ? 0 : this.idleMs + deltaMs;
    const gaming = this.idleMs >= PLAYER_GAMING.idleMs;
    if (gaming) this.facing = 'down';
    const key = gaming ? PLAYER_GAMING.anim : playerAnim(walking ? 'walk' : 'idle', this.facing);
    const current = this.anims.currentAnim;
    if (current?.key !== key) {
      // Turning while walking keeps the stride: continue at the same step of the new direction's cycle.
      const turning = walking && current?.key.startsWith('player-walk');
      this.play({ key, startFrame: turning ? (this.anims.currentFrame?.index ?? 1) - 1 : 0 });
    }
    this.anims.timeScale = walking ? Math.min(1, speed / PLAYER_MOVEMENT.walkSpeed) : 1;
    this.setDepth(DEPTH.world + this.body.bottom);
  }

  /** False when moving with velocity `v` on this axis is stopped by a collision this physics step. */
  private canMove(v: number, negative: 'left' | 'up', positive: 'right' | 'down'): boolean {
    if (v === 0) return false;
    const side = v < 0 ? negative : positive;
    return !this.body.blocked[side] && !this.body.touching[side];
  }

  /** Cutscenes: walk towards `facing` at `speed` px/s with the stride matched to that speed. */
  playWalk(facing: Facing, speed: number): void {
    this.facing = facing;
    this.play(playerAnim('walk', facing), true);
    this.anims.timeScale = speed / PLAYER_MOVEMENT.walkSpeed;
  }

  /** Cutscenes: stand still facing `facing`. */
  playIdle(facing: Facing): void {
    this.facing = facing;
    this.play(playerAnim('idle', facing), true);
    this.anims.timeScale = 1;
  }

  private nextFacing(x: number, y: number): Facing {
    const now = this.scene.time.now;
    const next = facingForInput(this.facing, x, y);
    if (isDiagonal(next)) {
      // Only while a diagonal is actually held: standing still facing diagonally must not
      // delay the turn when the player then starts walking straight.
      if (x !== 0 && y !== 0) this.diagonalAt = now;
      return next;
    }
    // Still holding one half of the diagonal just walked: keep facing diagonally for a moment.
    const keepDiagonal = isDiagonal(this.facing) && now - this.diagonalAt < DIAGONAL_GRACE_MS && this.facing.split('-').includes(next);
    return keepDiagonal ? this.facing : next;
  }
}
