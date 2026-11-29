import mapJson from '../../../public/assets/maps/village.json';
import { describe, expect, it } from 'vitest';
import { collisionGrid, duckFits, parseVillageMap, solidRects, type TiledMapJson } from '../maps/topdown/villageMap';
import { NPC_SOLID } from './footprints';
import { AMBIENT_ANIMALS, ALL_AMBIENT_FISHERS as AMBIENT_FISHERS, ALL_AMBIENT_PLAY_GROUPS as AMBIENT_PLAY_GROUPS, ALL_AMBIENT_ROAMERS as AMBIENT_ROAMERS, POINTS_OF_INTEREST, RIVER_FALL_SPOTS, VILLAGE_DOG } from './ambientVillagers';
import { ROAMER_HAUNTS } from './villageSchedule';

const json = mapJson as unknown as TiledMapJson;
const map = parseVillageMap(json);
const grid = collisionGrid(json);
const rects = solidRects(map);

/** Whether a villager's feet box (NPC_SOLID) fits at feet position (x, y): no solid tiles or objects. */
function fits(x: number, y: number): boolean {
  const left = x - NPC_SOLID.w / 2;
  const top = y - NPC_SOLID.h;
  const right = left + NPC_SOLID.w;
  if (left < 0 || top < 0 || right > map.widthPx || y > map.heightPx) return false;
  const t = map.tileSize;
  for (let ty = Math.floor(top / t); ty <= Math.floor((y - 0.01) / t); ty++) {
    for (let tx = Math.floor(left / t); tx <= Math.floor((right - 0.01) / t); tx++) if (grid[ty][tx]) return false;
  }
  return !rects.some((r) => left < r.x + r.w && right > r.x && top < r.y + r.h && y > r.y);
}

const ground = json.layers.find((l) => l.name === 'ground')!.data!;
const details = json.layers.find((l) => l.name === 'details')!.data!;
const tileAt = (x: number, y: number) => Math.floor(y / map.tileSize) * json.width + Math.floor(x / map.tileSize);
/** Open water: a water tile with no bridge / jetty over it. */
const isWater = (x: number, y: number) => {
  const id = ground[tileAt(x, y)] - 1;
  const detail = details[tileAt(x, y)] - 1;
  return id >= 32 && id < 64 && !(detail >= 6 && detail <= 9);
};
const everyPoint = (area: { x: number; y: number; w: number; h: number }, test: (x: number, y: number) => boolean) => {
  for (let py = area.y; py <= area.y + area.h; py += 2) for (let px = area.x; px <= area.x + area.w; px += 2) if (!test(px, py)) return `(${px}, ${py})`;
  return null;
};

describe('ambient villagers and animals stay where they can be', () => {
  it.each(AMBIENT_ROAMERS.map((r) => [r.id, r] as const))('roamer %s starts on walkable ground', (_, r) => {
    expect(fits(r.home.x, r.home.y)).toBe(true);
  });

  it('every time-of-day haunt (e.g. the fountain at sunset) is walkable', () => {
    for (const [id, byPhase] of Object.entries(ROAMER_HAUNTS)) {
      for (const [phase, haunt] of Object.entries(byPhase)) expect(fits(haunt.home.x, haunt.home.y), `${id} ${phase}`).toBe(true);
    }
  });

  it('every point of interest and Mayank jump spot is walkable; he lands in water', () => {
    for (const p of POINTS_OF_INTEREST) expect(fits(p.x, p.y), `(${p.x}, ${p.y})`).toBe(true);
    for (const s of RIVER_FALL_SPOTS) {
      expect(fits(s.bank.x, s.bank.y)).toBe(true);
      expect(isWater(s.water.x, s.water.y)).toBe(true);
    }
    expect(fits(VILLAGE_DOG.home.x, VILLAGE_DOG.home.y)).toBe(true);
  });

  it.each(AMBIENT_FISHERS.map((f) => [f.id, f] as const))('fisher %s stands on land with water in front', (_, fisher) => {
    expect(fits(fisher.x, fisher.y)).toBe(true);
    expect(isWater(fisher.x, fisher.y + (fisher.facing === 'down' ? 12 : -14))).toBe(true);
  });

  it.each(AMBIENT_PLAY_GROUPS.map((g) => [g.id, g] as const))('play area %s is free everywhere and holds its ball', (_, group) => {
    expect(everyPoint(group.area, fits)).toBeNull();
    const { x, y, w, h } = group.area;
    expect(group.ball.x >= x && group.ball.x <= x + w && group.ball.y >= y && group.ball.y <= y + h).toBe(true);
  });

  it.each(AMBIENT_ANIMALS.map((a, i) => [`${a.kind} ${i}`, a] as const))('%s area is %s', (_, a) => {
    // Ducks: the whole sprite over open water, never on the painted bank.
    expect(everyPoint(a.area, a.kind === 'duck' ? (x, y) => isWater(x, y) && duckFits(json, map.tileSize, { x, y }) : fits)).toBeNull();
  });
});
