import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../config/assetKeys';
import { DEPTH } from '../config/constants';
import { PLAYER_FEET_ROW, PLAYER_FRAME } from '../config/playerConfig';
import type { Player } from '../entities/Player';
import type { Point } from '../entities/ambientMotion';
import { playEffect } from '../entities/effects';

/** Slip timings (ms) and distances (px). The player has no control from the slip until standing again. */
export const SLIP_TUNING = { slideMs: 230, fallMs: 190, lieMs: 2200, standMs: 380, slidePx: 11, skidPx: 4, hopPx: 4, headPx: 26, stars: 3 } as const;

export interface SlipOptions {
  /** Unit vector of the walk that ended on the peel. */
  dir: Point;
  /** Whether a feet position is free to stand on (the slide stops short of walls). */
  canStand: (p: Point) => boolean;
  reducedMotion: boolean;
  /** Lines and hooks for the scene (speech bubble, name tag, villagers' reactions). */
  onFall?: () => void;
  onLand?: () => void;
  done: () => void;
}

/**
 * Banana-peel slapstick. The feet shoot forward and the player tips over
 * backwards (rotating about the feet), lands flat on their back with a dust
 * puff and a little camera bump, lies there with stars circling the head,
 * then springs back up. Physics is off throughout, so keys do nothing until
 * `done` runs with the player standing again.
 */
export function playSlip(scene: Phaser.Scene, player: Player, options: SlipOptions): void {
  const t = SLIP_TUNING;
  const { dir } = options;
  const start = { x: player.x, y: player.feetY };
  player.freeze();
  player.stop();
  // Rotate about the feet: move the origin there (the position follows so nothing jumps).
  player.setOrigin(0.5, PLAYER_FEET_ROW / PLAYER_FRAME.height).setPosition(start.x, start.y);
  // Fall backwards: away from where the player was heading (sideways when walking straight up/down).
  const side = Math.abs(dir.x) > 0.2 ? -Math.sign(dir.x) : Math.random() < 0.5 ? -1 : 1;

  // Slide forward, but only as far as there is room.
  const reach = (px: number) => {
    for (let d = px; d > 0; d -= 1) if (options.canStand({ x: start.x + dir.x * d, y: start.y + dir.y * d })) return d;
    return 0;
  };
  const slide = reach(t.slidePx);
  const skid = reach(slide + t.skidPx);
  const depth = () => player.setDepth(DEPTH.world + player.y);

  // 1. Whoa! Feet shoot forward, the body tips back, a little hop.
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: t.slideMs,
    ease: 'Quad.easeOut',
    onUpdate: (tw) => {
      const k = tw.getValue() ?? 1;
      player.setPosition(start.x + dir.x * slide * k, start.y + dir.y * slide * k - Math.sin(k * Math.PI) * t.hopPx);
      player.setAngle(side * 28 * k);
      depth();
    },
    onComplete: fall,
  });
  options.onFall?.();

  // 2. Thud: flat on the back (the front-facing frame reads as lying face up).
  function fall(): void {
    player.playIdle('down');
    player.stop();
    const from = { x: player.x, y: player.y };
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: t.fallMs,
      ease: 'Quad.easeIn',
      onUpdate: (tw) => {
        const k = tw.getValue() ?? 1;
        player.setPosition(from.x + dir.x * (skid - slide) * k, from.y + dir.y * (skid - slide) * k);
        player.setAngle(side * (28 + 62 * k));
        depth();
      },
      onComplete: land,
    });
  }

  function land(): void {
    player.setAngle(side * 90);
    const head = { x: player.x + side * t.headPx, y: player.y - 2 };
    playEffect(scene, TEXTURE_KEYS.fxDust, player.x + side * 10, player.y + 2);
    if (!options.reducedMotion) scene.cameras.main.shake(140, 0.004);
    options.onLand?.();
    // 3. Seeing stars: a few stars circling above the head.
    const stars = Array.from({ length: t.stars }, (_, i) =>
      scene.add
        .sprite(head.x, head.y, TEXTURE_KEYS.fxStar, i % 2)
        .setDepth(DEPTH.world + player.y + 2)
        .setData('phase', (i / t.stars) * Math.PI * 2),
    );
    let spin = 0;
    let twinkle = 0;
    const orbit = (_time: number, delta: number) => {
      spin += (delta / 1000) * 4.2;
      twinkle += delta;
      const flip = twinkle > 180;
      if (flip) twinkle = 0;
      for (const s of stars) {
        const a = spin + (s.getData('phase') as number);
        s.setPosition(head.x + Math.cos(a) * 8, head.y - 9 + Math.sin(a) * 3).setDepth(DEPTH.world + player.y + (Math.sin(a) > 0 ? 2 : -1));
        if (flip) s.setFrame(1 - Number(s.frame.name));
      }
    };
    scene.events.on(Phaser.Scenes.Events.UPDATE, orbit);
    scene.time.delayedCall(t.lieMs, () => {
      scene.events.off(Phaser.Scenes.Events.UPDATE, orbit);
      for (const s of stars) s.destroy();
      standUp();
    });
  }

  // 4. Spring back up with a small hop, then hand control back.
  function standUp(): void {
    const ground = { x: player.x, y: player.y };
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: t.standMs,
      ease: 'Back.easeOut',
      onUpdate: (tw) => {
        const k = tw.getValue() ?? 1;
        player.setAngle(side * 90 * (1 - k));
        player.setPosition(ground.x, ground.y - Math.sin(Math.min(k, 1) * Math.PI) * 3);
      },
      onComplete: () => {
        player.setAngle(0).setOrigin(0.5, 0.5);
        player.unfreeze(ground.x, ground.y);
        player.playIdle('down');
        options.done();
      },
    });
  }
}
