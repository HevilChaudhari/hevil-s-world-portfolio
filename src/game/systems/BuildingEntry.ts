import type Phaser from 'phaser';
import { DEPTH } from '../config/constants';
import type { Player } from '../entities/Player';
import { facingTowards } from '../entities/facing';

/** Doors are painted standing on a step this many px tall at the bottom of the building sprite. */
const DOOR_STEP = 2;

/** Walk speed (px/s) to the door, and the timings of the door / step-in (ms). */
export const ENTRY_TUNING = { walkSpeed: 70, doorOpenMs: 180, stepInPx: 7, stepInMs: 450, afterMs: 120 } as const;

/**
 * Building entry cutscene: the player walks to the door, the door swings open
 * (a dark doorway appears), the player steps in and fades out, then `done`
 * runs (the scene opens the building's page). Physics is off meanwhile, so
 * nothing can push the player around; the page navigation tears the scene down.
 */
export function playBuildingEntry(
  scene: Phaser.Scene,
  player: Player,
  door: { x: number; y: number; width: number; height: number },
  done: () => void,
  onStepIn?: () => void,
): () => void {
  player.freeze();
  // The village stays alive while a page is open: returning removes the open doorway.
  let doorway: Phaser.GameObjects.Rectangle | null = null;
  const front = { x: door.x, y: door.y + 3 };
  const dist = Math.hypot(front.x - player.x, front.y - player.feetY);
  const toFront = scene.tweens.add({
    targets: player,
    x: front.x,
    y: player.y + (front.y - player.feetY),
    duration: Math.max(120, (dist / ENTRY_TUNING.walkSpeed) * 1000),
    onStart: () => {
      if (dist > 1) player.playWalk(facingTowards(player.x, player.feetY, front.x, front.y), ENTRY_TUNING.walkSpeed);
    },
  });
  toFront.on('complete', () => {
    player.playIdle('up');
    // The door swings open: a dark doorway over the painted door.
    doorway = scene.add
      .rectangle(door.x, door.y - DOOR_STEP, door.width, door.height, 0x1f1620)
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.world + door.y + 0.2)
      .setAlpha(0);
    scene.tweens.add({
      targets: doorway,
      alpha: 1,
      duration: ENTRY_TUNING.doorOpenMs,
      onComplete: () => {
        // Step in: up into the doorway, fading out.
        onStepIn?.();
        player.setDepth(DEPTH.world + door.y + 0.3);
        player.playWalk('up', (ENTRY_TUNING.stepInPx / ENTRY_TUNING.stepInMs) * 1000);
        scene.tweens.add({
          targets: player,
          y: player.y - ENTRY_TUNING.stepInPx,
          alpha: 0,
          duration: ENTRY_TUNING.stepInMs,
          onComplete: () => scene.time.delayedCall(ENTRY_TUNING.afterMs, done),
        });
      },
    });
  });
  return () => {
    toFront.stop();
    if (doorway) scene.tweens.killTweensOf(doorway);
    doorway?.destroy();
    doorway = null;
  };
}

/** Timings of the walk-out cutscene (ms). */
export const EXIT_TUNING = { holdMs: 150, walkSpeed: 40, doorCloseMs: 200 } as const;

/**
 * Building exit cutscene, the entry played backwards: the door stands open (a
 * dark doorway), the player steps out of it facing down and fades in, walks to
 * `to` (the spot in front of the door), and the door closes. Physics is off
 * meanwhile; `done` runs once the player is standing at `to` and can move.
 */
export function playBuildingExit(scene: Phaser.Scene, player: Player, door: { x: number; y: number; width: number; height: number }, to: { x: number; y: number }, done: () => void): void {
  player.freeze();
  const doorway = scene.add
    .rectangle(door.x, door.y - DOOR_STEP, door.width, door.height, 0x1f1620)
    .setOrigin(0.5, 1)
    .setDepth(DEPTH.world + door.y + 0.2);
  // Start just inside the doorway, invisible, drawn above the dark doorway.
  const startFeetY = door.y - 4;
  player.setPosition(door.x, player.y + (startFeetY - player.feetY));
  player.setAlpha(0).setDepth(DEPTH.world + door.y + 0.3);
  player.playIdle('down');

  scene.time.delayedCall(EXIT_TUNING.holdMs, () => {
    const dy = to.y - player.feetY;
    const duration = (Math.hypot(to.x - player.x, dy) / EXIT_TUNING.walkSpeed) * 1000;
    player.playWalk('down', EXIT_TUNING.walkSpeed);
    scene.tweens.add({ targets: player, alpha: 1, duration: duration * 0.5 });
    scene.tweens.add({
      targets: player,
      x: to.x,
      y: player.y + dy,
      duration,
      onUpdate: () => {
        // Once the feet are past the door line, sort with the world again (in front of the building).
        if (player.feetY > door.y) player.setDepth(DEPTH.world + player.feetY);
      },
      onComplete: () => {
        player.playIdle('down');
        player.unfreeze(to.x, to.y);
        scene.tweens.add({
          targets: doorway,
          alpha: 0,
          duration: EXIT_TUNING.doorCloseMs,
          onComplete: () => doorway.destroy(),
        });
        done();
      },
    });
  });
}
