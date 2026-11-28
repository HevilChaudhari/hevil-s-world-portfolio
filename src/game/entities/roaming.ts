import type { WalkGrid } from '../maps/topdown/walkGrid';
import type { Seat, SeatRegistry } from '../world/benchSeats';
import type { Point, Rng } from './ambientMotion';

/**
 * Where a roaming villager goes next (pure, tested in roaming.test.ts):
 * sometimes a free bench seat, often a place of interest, otherwise any
 * walkable spot within their roaming range.
 */
export type Destination = { kind: 'seat'; seat: Seat } | { kind: 'spot'; point: Point };

/** All walkable lattice points of a walk grid (precompute once; used for random spots). */
export function freePoints(grid: WalkGrid): Point[] {
  const points: Point[] = [];
  for (let r = 0; r < grid.rows; r++) for (let c = 0; c < grid.cols; c++) if (grid.free[r * grid.cols + c]) points.push({ x: c * grid.step + grid.step / 2, y: r * grid.step + grid.step / 2 });
  return points;
}

export interface RoamOptions {
  home: Point;
  roam: number;
  sitChance: number;
  /** Chance of a place of interest instead of a random spot. */
  poiChance?: number;
  pois: readonly Point[];
  freeSpots: readonly Point[];
  seats: SeatRegistry | null;
}

const within = (p: Point, home: Point, roam: number) => Math.hypot(p.x - home.x, p.y - home.y) <= roam;

export function chooseDestination(rng: Rng, o: RoamOptions): Destination | null {
  if (o.seats && rng() < o.sitChance) {
    const candidates = o.seats.free().filter((s) => within(s.front, o.home, o.roam));
    if (candidates.length) return { kind: 'seat', seat: candidates[Math.floor(rng() * candidates.length)] };
  }
  if (rng() < (o.poiChance ?? 0.45)) {
    const pois = o.pois.filter((p) => within(p, o.home, o.roam));
    if (pois.length) return { kind: 'spot', point: pois[Math.floor(rng() * pois.length)] };
  }
  for (let tries = 0; tries < 40 && o.freeSpots.length; tries++) {
    const p = o.freeSpots[Math.floor(rng() * o.freeSpots.length)];
    if (within(p, o.home, o.roam)) return { kind: 'spot', point: p };
  }
  return within(o.home, o.home, o.roam) ? { kind: 'spot', point: o.home } : null;
}
