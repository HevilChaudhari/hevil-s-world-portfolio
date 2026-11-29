import mapJson from '../../../public/assets/maps/village.json';
import { describe, expect, it } from 'vitest';
import { NPC_SOLID } from './footprints';
import { collisionGrid, parseVillageMap, solidRects, type TiledMapJson } from '../maps/topdown/villageMap';
import { buildWalkGrid, findPath } from '../maps/topdown/walkGrid';
import { WAYFINDING, doorGlowLevel, lineIsFree, pathLength, smoothPath, trailPoints } from './wayfinding';

const json = mapJson as unknown as TiledMapJson;
const map = parseVillageMap(json);
const grid = buildWalkGrid(map.widthPx, map.heightPx, map.tileSize, collisionGrid(json), solidRects(map), { w: NPC_SOLID.w, h: NPC_SOLID.h });

describe('wayfinding trail', () => {
  it('reaches every building door from the spawn, along walkable straight segments', () => {
    const home = map.buildings.find((b) => b.building === 'my-home')!;
    const start = { x: home.x, y: home.y + 12 };
    for (const door of map.buildings) {
      const raw = findPath(grid, start, { x: door.x, y: door.y + 12 });
      expect(raw, door.building).not.toBeNull();
      const path = smoothPath(grid, raw!);
      for (let i = 1; i < path.length; i++) expect(lineIsFree(grid, path[i - 1], path[i]), `${door.building} leg ${i}`).toBe(true);
      // Smoothing only removes zig-zags: never longer, and no more corners.
      expect(pathLength(path)).toBeLessThanOrEqual(pathLength(raw!) + 0.001);
      expect(path.length).toBeLessThanOrEqual(raw!.length);
    }
  });

  it('spaces dots evenly, starting a little ahead of the player', () => {
    const dots = trailPoints(
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 50 },
      ],
      12,
      14,
    );
    expect(dots[0]).toEqual({ x: 14, y: 0 });
    expect(dots[1]).toEqual({ x: 26, y: 0 });
    // Turns the corner at the right distance (14 + 12 * 8 = 110 px along: 10 px down the second leg).
    expect(dots[8]).toEqual({ x: 100, y: 10 });
    expect(dots.length).toBe(Math.floor((150 - 14) / 12) + 1);
    expect(trailPoints([{ x: 0, y: 0 }])).toEqual([]);
    expect(trailPoints([{ x: 0, y: 0 }, { x: 10000, y: 0 }]).length).toBe(WAYFINDING.maxDots);
  });

  it('lights doors more as the player gets closer', () => {
    expect(doorGlowLevel(0)).toBe(1);
    expect(doorGlowLevel(WAYFINDING.glowNear)).toBe(1);
    expect(doorGlowLevel(WAYFINDING.glowFar)).toBe(0);
    expect(doorGlowLevel(500)).toBe(0);
    const mid = doorGlowLevel((WAYFINDING.glowNear + WAYFINDING.glowFar) / 2);
    expect(mid).toBeGreaterThan(0.4);
    expect(mid).toBeLessThan(0.6);
  });
});
