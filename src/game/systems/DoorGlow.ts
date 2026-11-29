import Phaser from 'phaser';
import type { BuildingId } from '@/data/buildings';
import { DEPTH } from '../config/constants';
import { paintTexture } from '../assets/placeholders';
import { doorGlowPainter } from '../assets/placeholders/wayfinding';
import { doorGlowLevel, type Point } from '../world/wayfinding';

export interface GlowDoor {
  building: BuildingId;
  /** Door bottom-centre and painted size. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Strength of the glow on the building the player is being guided to, wherever they are. */
const TARGET_LEVEL = 0.55;

/**
 * Warm light in the doorway of a building the player walks up to (and on the
 * building they are being guided to), so it reads as "you can go in here".
 * Y-sorted with the building (just above it), so the player and villagers
 * standing in front of the door always draw over the glow, never behind it.
 */
export class DoorGlow {
  private readonly glows: { door: GlowDoor; image: Phaser.GameObjects.Image }[];
  private clock = 0;

  constructor(scene: Phaser.Scene, doors: readonly GlowDoor[]) {
    this.glows = doors.map((door) => {
      const key = `fx-door-glow-${door.width}x${door.height}`;
      paintTexture(scene, key, doorGlowPainter(door.width, door.height));
      const image = scene.add
        .image(door.x, door.y, key)
        .setOrigin(0.5, 1)
        // Building = world + y, its lit window glass + 0.1: the glow sits on the door, under anyone in front.
        .setDepth(DEPTH.world + door.y + 0.2)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false);
      return { door, image };
    });
  }

  update(delta: number, player: Point, target: BuildingId | null, show: boolean, animate: boolean): void {
    this.clock += delta;
    const pulse = animate ? 0.8 + 0.2 * Math.sin(this.clock * 0.004) : 1;
    for (const { door, image } of this.glows) {
      const near = doorGlowLevel(Math.hypot(player.x - door.x, player.y - door.y));
      const level = Math.max(near, door.building === target ? TARGET_LEVEL : 0) * pulse;
      image.setVisible(show && level > 0.02).setAlpha(level);
    }
  }
}
