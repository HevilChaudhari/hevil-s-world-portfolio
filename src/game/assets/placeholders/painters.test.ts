import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { TILESET_COLUMNS, TILESET_ROWS, TILE_SIZE_PX } from '../../maps/topdown/tileIndex';
import { BUILDING_SIZES, PROP_SIZES, type PropType } from '../../world/footprints';
import { castle, forge, home, lab, library, vlog, workshop } from './topdownBuildings';
import { PROP_FRAMES, PROP_PAINTERS } from './topdownProps';
import { paintPlayer } from './player';
import { PLAYER_FRAME } from '../../config/playerConfig';
import { FACINGS } from '../../entities/facing';
import { PLAYER_FRAMES_PER_FACING } from '../../entities/playerAnimations';
import { VILLAGER_PAINTERS } from './npcs';
import { VILLAGER_FRAME, VILLAGER_FRAMES_PER_FACING, VILLAGER_SIT_FRAMES } from '../../config/villagerConfig';
import { paintVillageTiles } from './villageTiles';
import type { Painter } from './types';

/** Runs a painter against a fake Graphics that records the area drawn. */
function run(painter: Painter) {
  const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const g = {
    fillStyle: () => g,
    fillRect: (x: number, y: number, w: number, h: number) => {
      if (w <= 0 || h <= 0) return g;
      bounds.minX = Math.min(bounds.minX, x);
      bounds.minY = Math.min(bounds.minY, y);
      bounds.maxX = Math.max(bounds.maxX, x + w);
      bounds.maxY = Math.max(bounds.maxY, y + h);
      return g;
    },
  };
  const result = painter(g as unknown as Phaser.GameObjects.Graphics);
  return { result, bounds };
}

function expectInside(name: string, painter: Painter, width: number, height: number) {
  const { result, bounds } = run(painter);
  expect(result.frameWidth ?? result.width, `${name} width`).toBe(width);
  expect(result.frameHeight ?? result.height, `${name} height`).toBe(height);
  expect(bounds.minX, `${name} left`).toBeGreaterThanOrEqual(0);
  expect(bounds.minY, `${name} top`).toBeGreaterThanOrEqual(0);
  expect(bounds.maxX, `${name} right`).toBeLessThanOrEqual(result.width);
  expect(bounds.maxY, `${name} bottom`).toBeLessThanOrEqual(result.height);
}

describe('placeholder painters match the sizes the map and collisions use', () => {
  it('props', () => {
    for (const [type, painter] of Object.entries(PROP_PAINTERS) as [PropType, Painter][]) {
      const size = PROP_SIZES[type];
      expectInside(type, painter, size.width, size.height);
      const frames = PROP_FRAMES[type] ?? 1;
      expect(run(painter).result.width, `${type} frames`).toBe(size.width * frames);
    }
  });

  it('buildings', () => {
    const painters = { 'my-home': home, 'projects-workshop': workshop, 'developers-forge': forge, 'testing-lab': lab, 'knowledge-library': library, 'vlog-house': vlog, castle };
    for (const [id, painter] of Object.entries(painters) as [keyof typeof BUILDING_SIZES, Painter][]) {
      expectInside(id, painter, BUILDING_SIZES[id].width, BUILDING_SIZES[id].height);
    }
  });

  it('tileset and characters', () => {
    expectInside('tileset', paintVillageTiles, TILESET_COLUMNS * TILE_SIZE_PX, TILESET_ROWS * TILE_SIZE_PX);
    expectInside('player', paintPlayer, PLAYER_FRAME.width, PLAYER_FRAME.height);
    expect(run(paintPlayer).result.width).toBe(PLAYER_FRAME.width * FACINGS.length * PLAYER_FRAMES_PER_FACING);
    for (const [key, painter] of Object.entries(VILLAGER_PAINTERS)) {
      expectInside(key, painter, VILLAGER_FRAME.width, VILLAGER_FRAME.height);
      expect(run(painter).result.width, key).toBe(VILLAGER_FRAME.width * (FACINGS.length * VILLAGER_FRAMES_PER_FACING + VILLAGER_SIT_FRAMES.length));
    }
  });
});
