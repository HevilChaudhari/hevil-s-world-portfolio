import { isFree, type WalkGrid } from '../maps/topdown/walkGrid';

/**
 * Pure helpers for the "Show the way" trail and the door glow (tested in
 * wayfinding.test.ts). The scene side is systems/Wayfinder.ts and systems/DoorGlow.ts.
 */
export interface Point {
  x: number;
  y: number;
}

export const WAYFINDING = {
  /** Px between two trail dots. */
  dotSpacing: 12,
  /** No dots this close to the player (px), so the trail starts in front of them. */
  skipStart: 14,
  /** At most this many dots (a trail across the whole village is ~120). */
  maxDots: 160,
  /** The trail is recomputed this often (ms) while the player moves. */
  replanMs: 300,
  /** Recompute only once the player moved this far (px) since the last plan. */
  replanPx: 6,
  /** Closer than this (px) to the spot in front of the door: arrived. */
  arriveRadius: 22,
  /** Door glow: full at this distance from the door (px), gone at `glowFar`. */
  glowNear: 28,
  glowFar: 96,
  /** React shows "You're at ..." this long after arriving (ms); off-screen badges keep clear of it meanwhile. */
  arrivedNoticeMs: 5000,
  /** Extra room (CSS px) the off-screen badges leave at the top while the "Heading to" chip is shown. */
  chipInset: 48,
} as const;

/** True when a feet box fits all along the straight line a-b (sampled every 4 px). */
export function lineIsFree(g: WalkGrid, a: Point, b: Point): boolean {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (!isFree(g, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })) return false;
  }
  return true;
}

/** String-pulls an A* lattice path: drops corners that a straight walkable line can skip (no staircase). */
export function smoothPath(g: WalkGrid, path: readonly Point[]): Point[] {
  if (path.length <= 2) return [...path];
  const out: Point[] = [path[0]];
  let from = 0;
  while (from < path.length - 1) {
    let to = path.length - 1;
    while (to > from + 1 && !lineIsFree(g, path[from], path[to])) to--;
    out.push(path[to]);
    from = to;
  }
  return out;
}

export function pathLength(path: readonly Point[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) total += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
  return total;
}

/** Evenly spaced points along a polyline: every `spacing` px, starting `skipStart` px in, at most `max`. */
export function trailPoints(path: readonly Point[], spacing: number = WAYFINDING.dotSpacing, skipStart: number = WAYFINDING.skipStart, max: number = WAYFINDING.maxDots): Point[] {
  const out: Point[] = [];
  let next = skipStart;
  let walked = 0;
  for (let i = 1; i < path.length && out.length < max; i++) {
    const a = path[i - 1];
    const b = path[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    while (next <= walked + len && out.length < max) {
      const t = len === 0 ? 0 : (next - walked) / len;
      out.push({ x: Math.round(a.x + (b.x - a.x) * t), y: Math.round(a.y + (b.y - a.y) * t) });
      next += spacing;
    }
    walked += len;
  }
  return out;
}

/** 0..1: how strongly a door glows for a player `distance` px away (full when close, none when far). */
export function doorGlowLevel(distance: number, near: number = WAYFINDING.glowNear, far: number = WAYFINDING.glowFar): number {
  if (distance <= near) return 1;
  if (distance >= far) return 0;
  return 1 - (distance - near) / (far - near);
}
