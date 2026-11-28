import type { BuildingId } from '@/data/buildings';
import type { DialogueId } from '@/data/dialogues';
import type { NpcId } from '@/data/npcs';
import { FACINGS, type Facing } from '../../entities/facing';
import { NEIGHBOUR, TILE } from './tileIndex';
import { BUILDING_SIZES, NPC_SOLID, PROP_SIZES, SIGNPOST_SIZE, solidRect, type PropType } from '../../world/footprints';

/**
 * Reads the village Tiled map (public/assets/maps/village.json) into typed
 * placements. Pure (no Phaser): the scene and the map tests share it.
 *
 * Object layers (all point objects, positions in px):
 *   spawn          one point "spawn": where the player starts (feet)
 *   buildings      property building = BuildingId; point = bottom centre of the door
 *   npcs           property npc = NpcId, facing = down|left|right|up; point = feet
 *   interactables  properties kind = sign|door, label, dialogue; point = sign base / door bottom
 *   props          property type = PropType; point = bottom centre of the sprite
 */


interface TiledProperty {
  name: string;
  value: unknown;
}
interface TiledObject {
  id: number;
  name: string;
  x: number;
  y: number;
  properties?: TiledProperty[];
}
export interface TiledLayer {
  name: string;
  type: string;
  data?: number[];
  objects?: TiledObject[];
}
export interface TiledTileset {
  firstgid: number;
  name: string;
  tilecount: number;
  columns: number;
  tiles?: { id: number; properties?: TiledProperty[] }[];
}
export interface TiledMapJson {
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  layers: TiledLayer[];
  tilesets: TiledTileset[];
}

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

export interface VillageMapData {
  widthTiles: number;
  heightTiles: number;
  tileSize: number;
  widthPx: number;
  heightPx: number;
  spawn: Point;
  buildings: (Point & { building: BuildingId })[];
  npcs: (Point & { npc: NpcId; facing: Facing })[];
  interactables: (Point & { id: string; kind: 'sign' | 'door'; label: string; dialogue: DialogueId })[];
  props: (Point & { type: PropType })[];
}

export const TILE_LAYERS = ['ground', 'details', 'obstacles'] as const;

function layer(json: TiledMapJson, name: string, type: 'tilelayer' | 'objectgroup'): TiledLayer {
  const found = json.layers.find((l) => l.name === name && l.type === type);
  if (!found) throw new Error(`Village map: missing ${type} "${name}"`);
  return found;
}

function prop(obj: TiledObject, name: string): string {
  const value = obj.properties?.find((p) => p.name === name)?.value;
  if (typeof value !== 'string' || value === '') throw new Error(`Village map: object ${obj.id} ("${obj.name}") needs a "${name}" property`);
  return value;
}

export function parseVillageMap(json: TiledMapJson): VillageMapData {
  const objects = (name: string) => layer(json, name, 'objectgroup').objects ?? [];
  const spawn = objects('spawn')[0];
  if (!spawn) throw new Error('Village map: the "spawn" layer needs a point');

  const facing = (obj: TiledObject): Facing => {
    const value = obj.properties?.find((p) => p.name === 'facing')?.value;
    return FACINGS.includes(value as Facing) ? (value as Facing) : 'down';
  };

  return {
    widthTiles: json.width,
    heightTiles: json.height,
    tileSize: json.tilewidth,
    widthPx: json.width * json.tilewidth,
    heightPx: json.height * json.tileheight,
    spawn: { x: spawn.x, y: spawn.y },
    buildings: objects('buildings').map((o) => ({ x: o.x, y: o.y, building: prop(o, 'building') as BuildingId })),
    npcs: objects('npcs').map((o) => ({ x: o.x, y: o.y, npc: prop(o, 'npc') as NpcId, facing: facing(o) })),
    interactables: objects('interactables').map((o) => {
      const kind = prop(o, 'kind');
      if (kind !== 'sign' && kind !== 'door') throw new Error(`Village map: interactable ${o.name} has unknown kind "${kind}"`);
      return { x: o.x, y: o.y, id: o.name, kind, label: prop(o, 'label'), dialogue: prop(o, 'dialogue') as DialogueId };
    }),
    props: objects('props').map((o) => {
      const type = prop(o, 'type');
      if (!(type in PROP_SIZES)) throw new Error(`Village map: prop ${o.id} has unknown type "${type}"`);
      return { x: o.x, y: o.y, type: type as PropType };
    }),
  };
}

/** Tile ids (0-based, -1 = empty) whose tileset entry has `collides: true`. */
export function solidTileIds(json: TiledMapJson): Set<number> {
  const tileset = json.tilesets[0];
  return new Set((tileset.tiles ?? []).filter((t) => t.properties?.some((p) => p.name === 'collides' && p.value === true)).map((t) => t.id));
}

/** Per-tile blocked flags from every tile layer. */
export function collisionGrid(json: TiledMapJson): boolean[][] {
  const solid = solidTileIds(json);
  const firstgid = json.tilesets[0].firstgid;
  const grid = Array.from({ length: json.height }, () => Array<boolean>(json.width).fill(false));
  for (const name of TILE_LAYERS) {
    const data = layer(json, name, 'tilelayer').data ?? [];
    data.forEach((gid, i) => {
      if (gid > 0 && solid.has(gid - firstgid)) grid[Math.floor(i / json.width)][i % json.width] = true;
    });
  }
  return grid;
}

/** Open water at p: a water tile with no bridge or jetty over it (ducks swim here). */
export function isOpenWater(json: TiledMapJson, tileSize: number, p: Point): boolean {
  const ground = json.layers.find((l) => l.name === 'ground')?.data;
  const details = json.layers.find((l) => l.name === 'details')?.data;
  if (!ground || !details) return false;
  const i = Math.floor(p.y / tileSize) * json.width + Math.floor(p.x / tileSize);
  const id = ground[i] - 1;
  const detail = details[i] - 1;
  return id >= TILE.water && id < TILE.water + 32 && !(detail >= TILE.bridgeLeft && detail <= TILE.jetty);
}

/** Solid boxes of buildings, props, villagers and signposts (world px). */
export function solidRects(data: VillageMapData): Rect[] {
  const rects: Rect[] = [];
  for (const b of data.buildings) rects.push(solidRect(b.x, b.y, BUILDING_SIZES[b.building].solid));
  for (const p of data.props) {
    const box = PROP_SIZES[p.type].solid;
    if (box) rects.push(solidRect(p.x, p.y, box));
  }
  for (const n of data.npcs) rects.push(solidRect(n.x, n.y, NPC_SOLID));
  for (const i of data.interactables) if (i.kind === 'sign' && SIGNPOST_SIZE.solid) rects.push(solidRect(i.x, i.y, SIGNPOST_SIZE.solid));
  return rects;
}

/**
 * Pixels of a water tile's edge that are painted as grass/bank/foam where the
 * neighbour on that side isn't water (see BAND in placeholders/villageTiles.ts),
 * plus the inner bank corners drawn on the details layer.
 */
const BANK_PX = { N: 5, S: 4, W: 4, E: 4, corner: 5 } as const;

/** True when pixel p shows open water (not a bank, bridge or jetty): a duck's body may be here. */
export function isWaterPixel(json: TiledMapJson, tileSize: number, p: Point): boolean {
  if (p.x < 0 || p.y < 0 || p.x >= json.width * tileSize || p.y >= json.height * tileSize) return false;
  if (!isOpenWater(json, tileSize, p)) return false;
  const ground = layer(json, 'ground', 'tilelayer').data ?? [];
  const details = layer(json, 'details', 'tilelayer').data ?? [];
  const tx = Math.floor(p.x / tileSize);
  const ty = Math.floor(p.y / tileSize);
  const i = ty * json.width + tx;
  const id = ground[i] - 1;
  const mask = (id - TILE.water) % 16;
  const col = p.x - tx * tileSize;
  const row = p.y - ty * tileSize;
  const far = tileSize - 1;
  if (!(mask & NEIGHBOUR.N) && row < BANK_PX.N) return false;
  if (!(mask & NEIGHBOUR.S) && row > far - BANK_PX.S) return false;
  if (!(mask & NEIGHBOUR.W) && col < BANK_PX.W) return false;
  if (!(mask & NEIGHBOUR.E) && col > far - BANK_PX.E) return false;
  const c = BANK_PX.corner;
  switch (details[i] - 1) {
    case TILE.waterCornerNE:
      return !(row < c && col > far - c);
    case TILE.waterCornerNW:
      return !(row < c && col < c);
    case TILE.waterCornerSE:
      return !(row > far - c && col > far - c);
    case TILE.waterCornerSW:
      return !(row > far - c && col < c);
    default:
      return true;
  }
}

/** A swimming duck (sprite anchored bottom-centre at p, about 16x11) is entirely over open water. */
export function duckFits(json: TiledMapJson, tileSize: number, p: Point): boolean {
  for (const dy of [0, -5, -10]) for (const dx of [-7, 0, 7]) if (!isWaterPixel(json, tileSize, { x: p.x + dx, y: p.y + dy })) return false;
  return true;
}
