import mapJson from '../../../../public/assets/maps/village.json';
import { describe, expect, it } from 'vitest';
import { NPC_SOLID } from '../../world/footprints';
import { collisionGrid, parseVillageMap, solidRects, type TiledMapJson } from './villageMap';
import { buildWalkGrid, findPath, isFree, nearestFree } from './walkGrid';

const json = mapJson as unknown as TiledMapJson;
const map = parseVillageMap(json);
const grid = buildWalkGrid(map.widthPx, map.heightPx, map.tileSize, collisionGrid(json), solidRects(map), { w: NPC_SOLID.w, h: NPC_SOLID.h });

/** Every point along the path (sampled every 2 px) is walkable. */
function walkable(path: { x: number; y: number }[]): boolean {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2));
    for (let s = 0; s <= steps; s++) if (!isFree(grid, { x: a.x + ((b.x - a.x) * s) / steps, y: a.y + ((b.y - a.y) * s) / steps })) return false;
  }
  return true;
}

describe('walk grid pathfinding', () => {
  it('crosses the river by a bridge, never through water or houses', () => {
    // From the north bank (by the fisherman) to the garden beside My Home on the south bank.
    const path = findPath(grid, { x: 232, y: 520 }, { x: 130, y: 650 });
    expect(path).not.toBeNull();
    expect(walkable(path!)).toBe(true);
    const onBridge = path!.some((p) => p.x >= 320 && p.x <= 368 && p.y > 530 && p.y < 610) || path!.some((p, i) => i > 0 && path![i - 1].y < 530 && p.y > 610 && p.x >= 320 && p.x <= 368);
    expect(onBridge).toBe(true);
  });

  it('walks around the fountain in the square', () => {
    const path = findPath(grid, { x: 584, y: 300 }, { x: 584, y: 400 });
    expect(path).not.toBeNull();
    expect(walkable(path!)).toBe(true);
  });

  it('finds the nearest free spot next to something solid', () => {
    const spot = nearestFree(grid, { x: 584, y: 352 }, 40); // the fountain itself
    expect(spot).not.toBeNull();
    expect(isFree(grid, spot!)).toBe(true);
  });

  it('gives up when there is no way through', () => {
    expect(findPath(grid, { x: 232, y: 520 }, { x: 600, y: 570 }, 50)).toBeNull();
  });
});
