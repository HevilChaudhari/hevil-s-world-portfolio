/**
 * Eight facing directions. FACINGS is also the order of direction blocks in
 * character spritesheets (the four straight directions first, then diagonals).
 */
export type Facing = 'down' | 'left' | 'right' | 'up' | 'down-left' | 'down-right' | 'up-left' | 'up-right';
export const FACINGS: readonly Facing[] = ['down', 'left', 'right', 'up', 'down-left', 'down-right', 'up-left', 'up-right'];

const D = Math.SQRT1_2;

/** Unit vector for a facing (y grows downwards). */
export const FACING_VECTOR: Record<Facing, { x: number; y: number }> = {
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  'down-left': { x: -D, y: D },
  'down-right': { x: D, y: D },
  'up-left': { x: -D, y: -D },
  'up-right': { x: D, y: -D },
};

export const isDiagonal = (facing: Facing) => facing.includes('-');

/** Facing for a movement input (-1/0/1 per axis); no input keeps the current facing. */
export function facingForInput(current: Facing, x: number, y: number): Facing {
  if (x === 0 && y === 0) return current;
  const vertical = y < 0 ? 'up' : y > 0 ? 'down' : '';
  const horizontal = x < 0 ? 'left' : x > 0 ? 'right' : '';
  return (vertical && horizontal ? `${vertical}-${horizontal}` : vertical || horizontal) as Facing;
}

/** The facing (8-way, 45° sectors) that best points from (fromX, fromY) towards (toX, toY). */
export function facingTowards(fromX: number, fromY: number, toX: number, toY: number): Facing {
  const sector = Math.round(Math.atan2(toY - fromY, toX - fromX) / (Math.PI / 4));
  // atan2 sectors: 0 right, 1 down-right, 2 down, 3 down-left, ±4 left, -3 up-left, -2 up, -1 up-right
  const bySector: Record<number, Facing> = {
    0: 'right',
    1: 'down-right',
    2: 'down',
    3: 'down-left',
    4: 'left',
    [-4]: 'left',
    [-3]: 'up-left',
    [-2]: 'up',
    [-1]: 'up-right',
  };
  return bySector[sector];
}
