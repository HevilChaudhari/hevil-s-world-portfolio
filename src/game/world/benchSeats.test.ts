import mapJson from '../../../public/assets/maps/village.json';
import { describe, expect, it } from 'vitest';
import { chooseDestination, freePoints } from '../entities/roaming';
import { collisionGrid, parseVillageMap, solidRects, type TiledMapJson } from '../maps/topdown/villageMap';
import { buildWalkGrid, isFree } from '../maps/topdown/walkGrid';
import { SeatRegistry, benchSeats } from './benchSeats';
import { NPC_SOLID } from './footprints';

const json = mapJson as unknown as TiledMapJson;
const map = parseVillageMap(json);
const grid = buildWalkGrid(map.widthPx, map.heightPx, map.tileSize, collisionGrid(json), solidRects(map), { w: NPC_SOLID.w, h: NPC_SOLID.h });
const benches = map.props.filter((p) => p.type === 'bench');
const seats = benchSeats(benches);

/** Deterministic pseudo-random numbers in [0, 1). */
function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('benches', () => {
  it('every bench has two seats you can walk up to', () => {
    expect(benches.length).toBeGreaterThanOrEqual(13);
    expect(seats).toHaveLength(benches.length * 2);
    for (const s of seats) expect(isFree(grid, s.front), s.id).toBe(true);
  });

  it('one sitter per seat, one seat per sitter', () => {
    const reg = new SeatRegistry(seats);
    expect(reg.take(seats[0].id, 'player')).toBe(true);
    expect(reg.take(seats[0].id, 'grandma')).toBe(false);
    expect(reg.take(seats[1].id, 'player')).toBe(true);
    expect(reg.occupant(seats[0].id)).toBeNull();
    expect(reg.free()).toHaveLength(seats.length - 1);
    reg.release('player');
    expect(reg.free()).toHaveLength(seats.length);
    expect(reg.nearestFree(seats[3].front)?.id).toBe(seats[3].id);
  });
});

describe('chooseDestination', () => {
  const spots = freePoints(grid);
  const home = { x: 584, y: 400 };

  it('stays within the roaming range', () => {
    const rng = seeded(4);
    for (let i = 0; i < 200; i++) {
      const d = chooseDestination(rng, { home, roam: 200, sitChance: 0.3, pois: [], freeSpots: spots, seats: new SeatRegistry(seats) })!;
      const p = d.kind === 'seat' ? d.seat.front : d.point;
      expect(Math.hypot(p.x - home.x, p.y - home.y)).toBeLessThanOrEqual(200);
      expect(isFree(grid, p)).toBe(true);
    }
  });

  it('heads for a bench when it rolls one and a seat is free', () => {
    const d = chooseDestination(() => 0, { home, roam: Infinity, sitChance: 0.5, pois: [], freeSpots: spots, seats: new SeatRegistry(seats) });
    expect(d?.kind).toBe('seat');
    const full = new SeatRegistry(seats);
    seats.forEach((s, i) => full.take(s.id, `v${i}`));
    expect(chooseDestination(() => 0, { home, roam: Infinity, sitChance: 0.5, pois: [], freeSpots: spots, seats: full })?.kind).toBe('spot');
  });
});
