/**
 * Framework-free movement for ambient villagers (tested in ambientMotion.test.ts).
 * Positions are feet positions in world px; speeds in px/s; times in ms.
 */
export interface Point {
  x: number;
  y: number;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type Rng = () => number;

/** Moves `from` towards `to` by at most `dist` px. */
export function stepTowards(from: Point, to: Point, dist: number): { x: number; y: number; arrived: boolean } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len <= dist || len === 0) return { x: to.x, y: to.y, arrived: true };
  return { x: from.x + (dx / len) * dist, y: from.y + (dy / len) * dist, arrived: false };
}

/** Next waypoint index on a route: around a loop, or back and forth. */
export function nextWaypoint(index: number, length: number, mode: 'loop' | 'pingpong', direction: 1 | -1): { index: number; direction: 1 | -1 } {
  if (mode === 'loop') return { index: (index + 1) % length, direction: 1 };
  let next = index + direction;
  let dir = direction;
  if (next < 0 || next >= length) {
    dir = direction === 1 ? -1 : 1;
    next = index + dir;
  }
  return { index: next, direction: dir };
}

/** Whether `other` stands within `distance` px in front of someone at `self` heading along (dirX, dirY). */
export function isInFront(self: Point, dirX: number, dirY: number, other: Point, distance: number): boolean {
  const dx = other.x - self.x;
  const dy = other.y - self.y;
  const len = Math.hypot(dx, dy);
  if (len > distance || len === 0) return len === 0;
  return (dx * dirX + dy * dirY) / len > 0.5;
}

/** Weighted pick: index chosen with probability weight / sum (null when all weights are 0). */
export function weightedPick(weights: readonly number[], rng: Rng): number | null {
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return null;
  let r = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r < 0) return i;
  }
  return weights.length - 1;
}

const clampTo = (area: Rect, p: Point): Point => ({ x: Math.max(area.x, Math.min(area.x + area.w, p.x)), y: Math.max(area.y, Math.min(area.y + area.h, p.y)) });

export interface TagKid {
  x: number;
  y: number;
  /** Movement this step (for facing / animation). */
  dx: number;
  dy: number;
  moving: boolean;
  running: boolean;
}

export const TAG_TUNING = { chaseSpeed: 44, fleeSpeed: 40, wanderSpeed: 22, tagDistance: 7, fleeWithin: 34, catchPauseMs: 900, tagCooldownMs: 1500 } as const;

/**
 * Kids playing tag inside a garden: whoever is "it" chases the nearest kid,
 * the others run away when it comes close and wander otherwise. Touching a kid
 * passes "it" on; both pause briefly (catching breath / counting).
 */
export class TagGame {
  readonly kids: TagKid[];
  it = 0;
  private readonly rest: number[];
  private readonly wanderTarget: (Point | null)[];
  /** Kids who stepped out of the game (e.g. to talk to the player); they don't move or play. */
  private readonly away: boolean[];
  private cooldown = 0;

  constructor(
    readonly area: Rect,
    starts: readonly Point[],
    private readonly rng: Rng = Math.random,
  ) {
    this.kids = starts.map((p) => ({ ...clampTo(area, p), dx: 0, dy: 0, moving: false, running: false }));
    this.rest = starts.map((_, i) => (i === 0 ? 1200 : 0));
    this.wanderTarget = starts.map(() => null);
    this.away = starts.map(() => false);
  }

  isAway(i: number): boolean {
    return this.away[i];
  }

  /** Kid i stops playing; if they were "it", another kid takes over. */
  leave(i: number): void {
    this.away[i] = true;
    if (this.it === i) {
      const next = this.kids.findIndex((_, j) => !this.away[j]);
      if (next >= 0) this.it = next;
    }
  }

  /** Kid i comes back into the game at p (clamped into the area). */
  rejoin(i: number, p: Point): void {
    const q = clampTo(this.area, p);
    Object.assign(this.kids[i], { x: q.x, y: q.y, dx: 0, dy: 0, moving: false, running: false });
    this.away[i] = false;
    this.rest[i] = 400;
    this.wanderTarget[i] = null;
  }

  private randomPoint(): Point {
    return { x: this.area.x + this.rng() * this.area.w, y: this.area.y + this.rng() * this.area.h };
  }

  step(dtMs: number): void {
    const dt = dtMs / 1000;
    this.cooldown = Math.max(0, this.cooldown - dtMs);
    const it = this.kids[this.it];
    this.kids.forEach((kid, i) => {
      kid.dx = 0;
      kid.dy = 0;
      kid.moving = false;
      kid.running = false;
      if (this.away[i]) return;
      if (this.rest[i] > 0) {
        this.rest[i] -= dtMs;
        return;
      }
      let target: Point;
      let speed: number;
      if (i === this.it) {
        const prey = this.nearestTo(i);
        target = prey ?? this.randomPoint();
        speed = TAG_TUNING.chaseSpeed;
        kid.running = true;
      } else if (!this.away[this.it] && Math.hypot(it.x - kid.x, it.y - kid.y) < TAG_TUNING.fleeWithin) {
        const away = { x: kid.x + (kid.x - it.x), y: kid.y + (kid.y - it.y) };
        target = clampTo(this.area, away);
        // Cornered: slip sideways along the fence instead of freezing.
        if (Math.hypot(target.x - kid.x, target.y - kid.y) < 2) target = this.randomPoint();
        speed = TAG_TUNING.fleeSpeed;
        kid.running = true;
        this.wanderTarget[i] = null;
      } else {
        target = this.wanderTarget[i] ?? (this.wanderTarget[i] = this.randomPoint());
        speed = TAG_TUNING.wanderSpeed;
      }
      const next = clampTo(this.area, stepTowards(kid, target, speed * dt));
      kid.dx = next.x - kid.x;
      kid.dy = next.y - kid.y;
      kid.moving = Math.hypot(kid.dx, kid.dy) > 0.01;
      kid.x = next.x;
      kid.y = next.y;
      if (i !== this.it && this.wanderTarget[i] && Math.hypot(target.x - kid.x, target.y - kid.y) < 1) {
        this.wanderTarget[i] = null;
        this.rest[i] = 300 + this.rng() * 1200;
      }
    });
    // Tag!
    if (this.cooldown === 0) {
      const caught = this.kids.findIndex((k, i) => i !== this.it && !this.away[i] && !this.away[this.it] && Math.hypot(k.x - this.kids[this.it].x, k.y - this.kids[this.it].y) <= TAG_TUNING.tagDistance);
      if (caught >= 0) {
        this.rest[this.it] = TAG_TUNING.catchPauseMs / 2;
        this.rest[caught] = TAG_TUNING.catchPauseMs;
        this.it = caught;
        this.cooldown = TAG_TUNING.tagCooldownMs;
      }
    }
  }

  private nearestTo(i: number): Point | null {
    let best: Point | null = null;
    let bestD = Infinity;
    this.kids.forEach((k, j) => {
      if (j === i || this.away[j]) return;
      const d = Math.hypot(k.x - this.kids[i].x, k.y - this.kids[i].y);
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    });
    return best;
  }
}
