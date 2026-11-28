/** Pure top-down movement maths (no Phaser), unit-tested. */
export interface Vec {
  x: number;
  y: number;
}

export interface MovementTuning {
  walkSpeed: number;
  acceleration: number;
  deceleration: number;
}

/** -1, 0 or 1 from two opposing keys. */
export const axis = (negative: boolean, positive: boolean): number => Number(positive) - Number(negative);

/**
 * Moves velocity `v` toward the walking velocity for `input` (each axis -1..1)
 * by at most acceleration * dt (deceleration when no key is held). Diagonals are
 * normalised, so they are never faster than walking straight.
 */
export function stepVelocity(v: Vec, input: Vec, dtSeconds: number, t: MovementTuning): Vec {
  const length = Math.hypot(input.x, input.y);
  const target = length > 0 ? { x: (input.x / length) * t.walkSpeed, y: (input.y / length) * t.walkSpeed } : { x: 0, y: 0 };
  const dx = target.x - v.x;
  const dy = target.y - v.y;
  const distance = Math.hypot(dx, dy);
  const maxStep = (length > 0 ? t.acceleration : t.deceleration) * dtSeconds;
  if (distance <= maxStep) return target;
  return { x: v.x + (dx / distance) * maxStep, y: v.y + (dy / distance) * maxStep };
}
