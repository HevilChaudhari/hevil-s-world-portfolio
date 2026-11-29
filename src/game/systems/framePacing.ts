import type Phaser from 'phaser';

/**
 * Adaptive 30 fps cap for weak devices. A phone that can't hold 60 fps shows an
 * uneven 35-50 fps (frames of 16 and 33 ms mixed), which looks more like stutter
 * than a steady 30. After the village has run for a while, if the typical frame
 * is still too slow, the game is capped at 30 fps for the rest of the visit.
 * Desktop never caps. The decision is pure (tested in framePacing.test.ts).
 */
export const FRAME_PACING = {
  /** Ignore the first frames (shader warm-up, textures uploading, the reveal). */
  warmupMs: 2500,
  /** Judge over this much gameplay time. */
  windowMs: 4000,
  /** Cap when the median frame takes longer than this (~45 fps). */
  slowFrameMs: 22,
  /** Longer gaps are pauses (tab hidden, debugger), not slowness. */
  ignoreAboveMs: 250,
  capFps: 30,
} as const;

export class FramePacer {
  private elapsed = 0;
  private samples: number[] = [];
  private decided = false;

  /** Feed one frame's delta; returns true once, at the moment the game should be capped. */
  feed(deltaMs: number): boolean {
    if (this.decided || deltaMs <= 0 || deltaMs > FRAME_PACING.ignoreAboveMs) return false;
    this.elapsed += deltaMs;
    if (this.elapsed <= FRAME_PACING.warmupMs) return false;
    this.samples.push(deltaMs);
    if (this.elapsed < FRAME_PACING.warmupMs + FRAME_PACING.windowMs) return false;
    this.decided = true;
    const sorted = this.samples.sort((a, b) => a - b);
    const median = sorted[sorted.length >> 1];
    this.samples = [];
    return median > FRAME_PACING.slowFrameMs;
  }
}

/**
 * Switches a running Phaser 3 game loop to a frame limit. Phaser only reads
 * the limit when its rAF loop starts, so the loop is restarted with the limited
 * step. The rate is a little under 1000/fps so a 60 Hz display reliably runs
 * every second frame instead of sometimes every third.
 */
export function capFrameRate(game: Phaser.Game, fps: number): void {
  const loop = game.loop as Phaser.Core.TimeStep & { _limitRate: number; stepLimitFPS(time: number): void; _target: number };
  loop.fpsLimit = fps;
  loop.hasFpsLimit = true;
  loop._limitRate = 1000 / fps - 2;
  loop.raf.stop();
  loop.raf.start(loop.stepLimitFPS.bind(loop), loop.forceSetTimeOut, loop._target);
}
