import { describe, expect, it } from 'vitest';
import { edgePoint } from './edgePoint';

describe('edgePoint', () => {
  it('is null for targets on screen', () => {
    expect(edgePoint(800, 600, 400, 300, 10)).toBeNull();
    expect(edgePoint(800, 600, 0, 600, 10)).toBeNull();
  });

  it('sits on the inset edge in the direction of the target', () => {
    expect(edgePoint(800, 600, 2000, 300, 10)).toEqual({ x: 790, y: 300, angle: 0 });
    const up = edgePoint(800, 600, 400, -500, 10)!;
    expect(up.x).toBeCloseTo(400);
    expect(up.y).toBeCloseTo(10);
    const corner = edgePoint(800, 600, -400, -300, 10)!;
    expect(corner.x).toBeGreaterThanOrEqual(10);
    expect(corner.y).toBeGreaterThanOrEqual(10);
    expect(Math.min(corner.x, corner.y)).toBeCloseTo(10);
  });
});
