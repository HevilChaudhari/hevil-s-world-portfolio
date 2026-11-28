import { describe, expect, it } from 'vitest';
import { facingForInput, facingTowards } from './facing';
import { axis, stepVelocity } from './movement';

const T = { walkSpeed: 80, acceleration: 800, deceleration: 1600 };

describe('stepVelocity', () => {
  it('accelerates toward walking speed and then holds it', () => {
    let v = { x: 0, y: 0 };
    v = stepVelocity(v, { x: 1, y: 0 }, 0.05, T);
    expect(v.x).toBeCloseTo(40);
    for (let i = 0; i < 10; i++) v = stepVelocity(v, { x: 1, y: 0 }, 0.05, T);
    expect(v).toEqual({ x: 80, y: 0 });
  });

  it('never moves faster diagonally than straight', () => {
    let v = { x: 0, y: 0 };
    for (let i = 0; i < 20; i++) v = stepVelocity(v, { x: 1, y: -1 }, 0.05, T);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(80);
    expect(v.x).toBeCloseTo(-v.y);
  });

  it('decelerates to a stop when no key is held', () => {
    let v = { x: 80, y: 0 };
    v = stepVelocity(v, { x: 0, y: 0 }, 0.025, T);
    expect(v.x).toBeCloseTo(40);
    v = stepVelocity(v, { x: 0, y: 0 }, 0.05, T);
    expect(v).toEqual({ x: 0, y: 0 });
  });

  it('combines opposing keys into an axis', () => {
    expect(axis(true, false)).toBe(-1);
    expect(axis(true, true)).toBe(0);
    expect(axis(false, true)).toBe(1);
  });
});

describe('facing', () => {
  it('maps input to one of eight facings and keeps it when idle', () => {
    expect(facingForInput('down', 1, -1)).toBe('up-right');
    expect(facingForInput('down', -1, 1)).toBe('down-left');
    expect(facingForInput('down', -1, -1)).toBe('up-left');
    expect(facingForInput('up', 1, 1)).toBe('down-right');
    expect(facingForInput('left', 0, 1)).toBe('down');
    expect(facingForInput('up-left', 0, 0)).toBe('up-left');
  });

  it('faces toward a point in 45 degree sectors', () => {
    expect(facingTowards(0, 0, 10, 2)).toBe('right');
    expect(facingTowards(0, 0, -2, -10)).toBe('up');
    expect(facingTowards(0, 0, 1, 9)).toBe('down');
    expect(facingTowards(0, 0, 8, 7)).toBe('down-right');
    expect(facingTowards(0, 0, -8, -9)).toBe('up-left');
    expect(facingTowards(0, 0, -10, 0.5)).toBe('left');
    expect(facingTowards(0, 0, -10, -0.5)).toBe('left');
  });
});
