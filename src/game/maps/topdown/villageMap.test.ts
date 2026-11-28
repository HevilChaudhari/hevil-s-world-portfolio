import mapJson from '../../../../public/assets/maps/village.json';
import { describe, expect, it } from 'vitest';
import { BUILDINGS } from '@/data/buildings';
import { DIALOGUES } from '@/data/dialogues';
import { NPCS } from '@/data/npcs';
import { PLAYER_BODY } from '../../config/playerConfig';
import { INTERACTABLE_KINDS } from '../../interactions/interactableKinds';
import { TILE_LAYERS, collisionGrid, parseVillageMap, solidRects, solidTileIds, type Point, type TiledMapJson } from './villageMap';
import { TILESET_COLUMNS, TILESET_TILE_COUNT, isSolidTile } from './tileIndex';

const json = mapJson as unknown as TiledMapJson;
const map = parseVillageMap(json);
const grid = collisionGrid(json);
const rects = solidRects(map);

/** Whether the player's feet box fits at feet position (x, y). */
function fits(x: number, y: number): boolean {
  const left = x - PLAYER_BODY.width / 2;
  const top = y - PLAYER_BODY.height;
  const right = left + PLAYER_BODY.width;
  if (left < 0 || top < 0 || right > map.widthPx || y > map.heightPx) return false;
  const t = map.tileSize;
  for (let ty = Math.floor(top / t); ty <= Math.floor((y - 0.01) / t); ty++) {
    for (let tx = Math.floor(left / t); tx <= Math.floor((right - 0.01) / t); tx++) if (grid[ty][tx]) return false;
  }
  return !rects.some((r) => left < r.x + r.w && right > r.x && top < r.y + r.h && y > r.y);
}

/** Flood fill over a 2 px lattice from the spawn: every feet position the player can reach. */
const STEP = 2;
const reachable = (() => {
  const cols = Math.floor(map.widthPx / STEP);
  const rows = Math.floor(map.heightPx / STEP);
  const seen = new Uint8Array(cols * rows);
  const start = [Math.round(map.spawn.x / STEP), Math.round(map.spawn.y / STEP)];
  const queue = [start];
  seen[start[1] * cols + start[0]] = 1;
  while (queue.length) {
    const [cx, cy] = queue.pop()!;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen[ny * cols + nx]) continue;
      if (!fits(nx * STEP, ny * STEP)) continue;
      seen[ny * cols + nx] = 1;
      queue.push([nx, ny]);
    }
  }
  return (p: Point) => seen[Math.round(p.y / STEP) * cols + Math.round(p.x / STEP)] === 1;
})();

/** Some reachable feet position within `range` of an interaction point. */
function reachableNear(target: Point, range: number): boolean {
  for (let dy = -range; dy <= range; dy += STEP) {
    for (let dx = -range; dx <= range; dx += STEP) {
      if (Math.hypot(dx, dy) > range - 2) continue;
      const p = { x: target.x + dx, y: target.y + dy };
      if (reachable(p)) return true;
    }
  }
  return false;
}

describe('village tilemap (public/assets/maps/village.json)', () => {
  it('has full-size tile layers that only use ids from the tileset', () => {
    const tileset = json.tilesets[0];
    expect(tileset.columns).toBe(TILESET_COLUMNS);
    expect(tileset.tilecount).toBe(TILESET_TILE_COUNT);
    for (const name of TILE_LAYERS) {
      const data = json.layers.find((l) => l.name === name)?.data ?? [];
      expect(data, name).toHaveLength(json.width * json.height);
      expect(data.every((gid) => gid === 0 || (gid >= tileset.firstgid && gid < tileset.firstgid + tileset.tilecount)), name).toBe(true);
    }
  });

  it('marks exactly the solid tiles as colliding', () => {
    const expected = Array.from({ length: TILESET_TILE_COUNT }, (_, id) => id).filter(isSolidTile);
    expect([...solidTileIds(json)].sort((a, b) => a - b)).toEqual(expected);
  });

  it('places every portfolio building and villager exactly once', () => {
    expect(map.buildings.map((b) => b.building).sort()).toEqual(Object.keys(BUILDINGS).sort());
    expect(map.npcs.map((n) => n.npc).sort()).toEqual(Object.keys(NPCS).sort());
  });

  it('uses unique interactable ids and existing dialogues', () => {
    const ids = map.interactables.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of map.interactables) expect(DIALOGUES, item.id).toHaveProperty(item.dialogue);
  });

  it('keeps every object inside the map', () => {
    const points: Point[] = [map.spawn, ...map.buildings, ...map.npcs, ...map.interactables, ...map.props];
    for (const p of points) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(map.widthPx);
      expect(p.y).toBeLessThanOrEqual(map.heightPx);
    }
  });

  it('spawns the player on open ground', () => {
    expect(fits(map.spawn.x, map.spawn.y)).toBe(true);
  });

  it('lets the player walk from the spawn to every door, villager and sign', () => {
    const unreachable: string[] = [];
    for (const b of map.buildings) if (!reachableNear(b, INTERACTABLE_KINDS.building.range)) unreachable.push(`building ${b.building}`);
    for (const n of map.npcs) if (!reachableNear(n, INTERACTABLE_KINDS.npc.range)) unreachable.push(`npc ${n.npc}`);
    for (const i of map.interactables) if (!reachableNear(i, INTERACTABLE_KINDS[i.kind].range)) unreachable.push(i.id);
    expect(unreachable).toEqual([]);
  });
});
