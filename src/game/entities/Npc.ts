import Phaser from 'phaser';
import type { TextureKey } from '../config/assetKeys';
import { DEPTH } from '../config/constants';
import { VILLAGER_FEET_ROW, VILLAGER_FRAME } from '../config/villagerConfig';
import { facingTowards, type Facing } from './facing';
import { SpeechBubble } from './NameTag';
import type { RoleProp } from '../assets/placeholders/villageFx';
import { registerVillagerAnimations, villagerAnim } from './villagerAnimations';

/** Players closer than this (px) make the villager turn to face them. */
const NOTICE_DISTANCE = 44;
/** Speech bubbles sit this far above the feet. */
const BUBBLE_HEIGHT = 44;
/** Role activity: busy for this long, then a short break (ms, random in range). */
const ROLE_TUNING = { busyMs: [3500, 7000], breakMs: [1200, 3000] } as const;
const between = ([min, max]: readonly [number, number]) => min + Math.random() * (max - min);

export interface NpcRole {
  texture: string;
  prop: RoleProp;
}

/**
 * A named villager you can talk to: an idle animation per facing (from the
 * shared villager sheet layout). Turns toward the player when they come close
 * and back to its usual direction afterwards; can call out to the player in a
 * speech bubble. Its small solid box is created by the scene with the other
 * obstacles.
 */
export class Npc extends Phaser.GameObjects.Sprite {
  private facing: Facing;
  private readonly bubble: SpeechBubble;
  private talkingMs = 0;
  /** The role prop (map, hammer and bench, clipboard...) and its busy/break timer. */
  private readonly roleProp: Phaser.GameObjects.Sprite | null = null;
  private roleMs = 0;
  private busy = false;

  constructor(
    scene: Phaser.Scene,
    x: number,
    feetY: number,
    texture: TextureKey,
    private readonly homeFacing: Facing,
    private readonly idleOffset: number,
    private readonly role?: NpcRole,
  ) {
    super(scene, x, feetY, texture, 0);
    scene.add.existing(this);
    // Origin at the feet, so (x, feetY) is where the villager stands.
    this.setOrigin(0.5, VILLAGER_FEET_ROW / VILLAGER_FRAME.height).setDepth(DEPTH.world + feetY);
    registerVillagerAnimations(scene.anims, texture);
    this.bubble = new SpeechBubble(scene);
    this.facing = homeFacing;
    this.face(homeFacing, true);
    if (role) {
      const { prop } = role;
      const key = `${role.texture}-busy`;
      if (!scene.anims.exists(key)) scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(role.texture, { frames: [...prop.loop] }), frameRate: prop.rate, repeat: -1 });
      this.roleProp = scene.add
        .sprite(x + prop.dx, feetY + prop.dy, role.texture, 0)
        .setOrigin(0.5, 1)
        // In front of the villager (held props) or where the bench stands.
        .setDepth(DEPTH.world + feetY + Math.max(prop.dy, 0) + 0.5);
      this.roleMs = between(ROLE_TUNING.breakMs) * idleOffset * 0.3;
    }
  }

  /** Busy with the role while nobody is near: loops in bursts with breaks; held props are put away to talk. */
  private updateRole(deltaMs: number, near: boolean): void {
    const sprite = this.roleProp;
    if (!sprite || !this.role) return;
    if (near) {
      if (this.busy) sprite.stop().setFrame(0);
      this.busy = false;
      sprite.setVisible(!this.role.prop.held);
      return;
    }
    sprite.setVisible(true);
    this.roleMs -= deltaMs;
    if (this.roleMs > 0) return;
    this.busy = !this.busy;
    this.roleMs = between(this.busy ? ROLE_TUNING.busyMs : ROLE_TUNING.breakMs);
    if (this.busy) sprite.play(`${this.role.texture}-busy`);
    else sprite.stop().setFrame(0);
  }

  /** Says `text` for `ms`, facing the player meanwhile. */
  callOut(text: string, ms: number): void {
    this.bubble.say(text);
    this.talkingMs = ms;
  }

  /** Call every frame: face the player when nearby (or while talking to them); otherwise the usual direction. */
  watch(playerX: number, playerFeetY: number, deltaMs = 0): void {
    if (this.talkingMs > 0) {
      this.talkingMs -= deltaMs;
      if (this.talkingMs <= 0) this.bubble.hide();
    }
    const near = this.talkingMs > 0 || Math.hypot(playerX - this.x, playerFeetY - this.y) < NOTICE_DISTANCE;
    this.face(near ? facingTowards(this.x, this.y, playerX, playerFeetY) : this.homeFacing);
    this.updateRole(deltaMs, near);
    this.bubble.place(this.x, this.y - BUBBLE_HEIGHT);
  }

  private face(facing: Facing, force = false): void {
    if (facing === this.facing && !force) return;
    this.facing = facing;
    // Offset start frames so villagers don't breathe in perfect sync.
    this.play({ key: villagerAnim(this.texture.key, 'idle', facing), startFrame: this.idleOffset % 2 });
  }
}
