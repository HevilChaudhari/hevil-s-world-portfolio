import { describe, expect, it } from 'vitest';
import { TagGame, isInFront, nextWaypoint, stepTowards } from './ambientMotion';

/** Deterministic pseudo-random numbers in [0, 1). */
function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('stepTowards', () => {
  it('moves by the given distance and stops on the target', () => {
    expect(stepTowards({ x: 0, y: 0 }, { x: 10, y: 0 }, 4)).toEqual({ x: 4, y: 0, arrived: false });
    expect(stepTowards({ x: 0, y: 0 }, { x: 3, y: 4 }, 6)).toEqual({ x: 3, y: 4, arrived: true });
  });
});

describe('nextWaypoint', () => {
  it('loops around', () => {
    expect(nextWaypoint(3, 4, 'loop', 1)).toEqual({ index: 0, direction: 1 });
  });
  it('turns back at both ends when ping-ponging', () => {
    expect(nextWaypoint(1, 2, 'pingpong', 1)).toEqual({ index: 0, direction: -1 });
    expect(nextWaypoint(0, 2, 'pingpong', -1)).toEqual({ index: 1, direction: 1 });
    expect(nextWaypoint(1, 3, 'pingpong', 1)).toEqual({ index: 2, direction: 1 });
  });
});

describe('isInFront', () => {
  it('only counts someone close and ahead', () => {
    expect(isInFront({ x: 0, y: 0 }, 1, 0, { x: 10, y: 1 }, 18)).toBe(true);
    expect(isInFront({ x: 0, y: 0 }, 1, 0, { x: -10, y: 0 }, 18)).toBe(false);
    expect(isInFront({ x: 0, y: 0 }, 1, 0, { x: 30, y: 0 }, 18)).toBe(false);
  });
});

describe('TagGame', () => {
  const area = { x: 100, y: 600, w: 60, h: 60 };

  it('keeps every kid inside the garden', () => {
    const game = new TagGame(area, [{ x: 110, y: 610 }, { x: 150, y: 650 }, { x: 0, y: 0 }], seeded(7));
    for (let i = 0; i < 4000; i++) {
      game.step(16);
      for (const k of game.kids) {
        expect(k.x).toBeGreaterThanOrEqual(area.x);
        expect(k.x).toBeLessThanOrEqual(area.x + area.w);
        expect(k.y).toBeGreaterThanOrEqual(area.y);
        expect(k.y).toBeLessThanOrEqual(area.y + area.h);
      }
    }
  });

  it('leaves a kid who stepped out alone, and hands "it" on', () => {
    const game = new TagGame(area, [{ x: 110, y: 610 }, { x: 150, y: 650 }, { x: 120, y: 650 }], seeded(5));
    game.leave(game.it);
    const before = { ...game.kids[0] };
    expect(game.it).not.toBe(0);
    for (let i = 0; i < 500; i++) game.step(16);
    expect(game.kids[0].x).toBe(before.x);
    expect(game.kids[0].y).toBe(before.y);
    game.rejoin(0, { x: 0, y: 0 });
    expect(game.isAway(0)).toBe(false);
    expect(game.kids[0].x).toBe(area.x);
  });

  it('passes "it" on when the chaser catches someone', () => {
    const game = new TagGame(area, [{ x: 110, y: 610 }, { x: 150, y: 650 }, { x: 120, y: 650 }], seeded(3));
    const its = new Set([game.it]);
    for (let i = 0; i < 6000; i++) {
      game.step(16);
      its.add(game.it);
    }
    expect(its.size).toBeGreaterThan(1);
  });
});
