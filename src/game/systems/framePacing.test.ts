import { describe, expect, it } from 'vitest';
import { FRAME_PACING, FramePacer } from './framePacing';

const run = (pacer: FramePacer, deltaMs: number, totalMs: number) => {
  let capped = 0;
  for (let t = 0; t < totalMs; t += deltaMs) if (pacer.feed(deltaMs)) capped++;
  return capped;
};
const total = FRAME_PACING.warmupMs + FRAME_PACING.windowMs + 1000;

describe('FramePacer', () => {
  it('never caps a device that holds 60 fps', () => {
    expect(run(new FramePacer(), 16.7, total * 3)).toBe(0);
  });

  it('caps a device stuck around 40 fps, exactly once', () => {
    expect(run(new FramePacer(), 25, total * 3)).toBe(1);
  });

  it('ignores a slow start and long pauses', () => {
    const pacer = new FramePacer();
    // Slow warm-up only, then fast.
    for (let t = 0; t < FRAME_PACING.warmupMs; t += 40) pacer.feed(40);
    pacer.feed(5000);
    expect(run(pacer, 16.7, total)).toBe(0);
  });
});
