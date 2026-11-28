/**
 * Generates the top-down village as a Tiled map: public/assets/maps/village.json.
 *
 *   npm run map:generate
 *
 * This wrote the FIRST version of the map. From then on the JSON is the source of
 * truth and can be edited in Tiled (see docs/DEVELOPMENT.md). Re-running this
 * script overwrites manual Tiled edits.
 *
 * Layout (72 x 58 tiles of 16 px):
 *   north    castle (Resume & Contact) with courtyard; pond + jetty (NW); orchard (NE)
 *   centre   plaza with the fountain; Projects Workshop (W) and Knowledge Library (E)
 *   middle   Developer's Forge (W), market stalls, Vlog House (E)
 *   river    runs west to east with two bridges; a waterwheel by the lab
 *   south    spawn, My Home + farm (SW), cottage, Testing Laboratory (SE)
 *   edges    forest all around
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { NEIGHBOUR, TILE, TILE_SIZE_PX, TILESET_COLUMNS, TILESET_ROWS, TILESET_TILE_COUNT, isSolidTile } from '../src/game/maps/topdown/tileIndex.ts';
import { BUILDING_SIZES, PROP_SIZES, SIGNPOST_SIZE, type PropType } from '../src/game/world/footprints.ts';

const OUT = 'public/assets/maps/village.json';
const W = 72;
const H = 58;
const T = TILE_SIZE_PX;

type Ground = 'grass' | 'soil' | 'path' | 'water' | 'bridge' | 'jetty' | 'sand';
type Fence = 'h' | 'v' | 'post' | null;

const ground: Ground[][] = Array.from({ length: H }, () => Array<Ground>(W).fill('grass'));
const forest: boolean[][] = Array.from({ length: H }, () => Array<boolean>(W).fill(false));
const fence: Fence[][] = Array.from({ length: H }, () => Array<Fence>(W).fill(null));
const details: number[][] = Array.from({ length: H }, () => Array<number>(W).fill(-1));

const inMap = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
function rect(x0: number, y0: number, x1: number, y1: number, kind: Ground): void {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inMap(x, y)) ground[y][x] = kind;
}
function ellipse(cx: number, cy: number, rx: number, ry: number, fn: (x: number, y: number) => void): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      if (inMap(x, y) && ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) fn(x, y);
    }
  }
}

/** Deterministic PRNG so the map is reproducible. */
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261128);

// ---- forest border ---------------------------------------------------------
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
    const wobble = Math.round(1.1 + Math.sin(x * 0.55) * 0.9 + Math.cos(y * 0.47 + x * 0.13) * 0.8);
    if (edge < 2 + Math.max(0, wobble)) forest[y][x] = true;
  }
}
for (const [cx, cy, r] of [
  [4, 4, 6],
  [W - 5, 4, 5],
  [3, H - 3, 4],
  [W - 5, H - 5, 6],
  [W - 4, 28, 4],
  [3, 28, 3],
] as const) {
  ellipse(cx, cy, r, r, (x, y) => (forest[y][x] = true));
}

// ---- roads and plaza (before water: bridges are made where roads meet the river) ----
const PLAZA = { x: 36, y: 21, r: 5.5 };
ellipse(PLAZA.x, PLAZA.y, PLAZA.r, PLAZA.r, (x, y) => (ground[y][x] = 'path'));
rect(32, 13, 40, 15, 'path'); // castle courtyard
rect(35, 13, 37, 17, 'path'); // north road
rect(7, 20, 31, 22, 'path'); // west road
rect(41, 20, 65, 22, 'path'); // east road
rect(35, 25, 37, 31, 'path'); // south road
rect(12, 30, 60, 31, 'path'); // cross road
rect(20, 31, 22, 44, 'path'); // west bridge road
rect(48, 31, 50, 44, 'path'); // east bridge road
rect(5, 43, 66, 44, 'path'); // south road
rect(9, 45, 10, 46, 'path'); // farm gate
rect(11, 13, 12, 19, 'path'); // pond path
rect(56, 12, 57, 19, 'path'); // orchard path

// Roads are never overgrown.
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ground[y][x] === 'path') forest[y][x] = false;

// ---- water ------------------------------------------------------------------
/** Bridges (column ranges of the roads that cross the river). */
const BRIDGES = [
  { from: 20, to: 22 },
  { from: 48, to: 50 },
];
const meander = (x: number) => 36 + Math.round(1.4 * Math.sin((x + 14) / 7));
/** River centre row per column; straight under and next to each bridge so bridges are clean rectangles. */
const riverCentre = (x: number) => {
  const bridge = BRIDGES.find((b) => x >= b.from - 1 && x <= b.to + 1);
  return meander(bridge ? Math.round((bridge.from + bridge.to) / 2) : x);
};
for (let x = 0; x < W; x++) {
  const c = riverCentre(x);
  for (let y = c - 2; y <= c + 1; y++) {
    ground[y][x] = ground[y][x] === 'path' ? 'bridge' : 'water';
    forest[y][x] = false;
  }
}
const POND = { x: 11, y: 8.5, rx: 5.2, ry: 3.2 };
ellipse(POND.x, POND.y, POND.rx + 1, POND.ry + 1, (x, y) => (forest[y][x] = false));
ellipse(POND.x, POND.y, POND.rx, POND.ry, (x, y) => (ground[y][x] = 'water'));
for (let y = 10; y <= 12; y++) ground[y][11] = ground[y][11] === 'water' ? 'jetty' : ground[y][11];

// ---- farm -------------------------------------------------------------------
const FARM = { x0: 4, y0: 47, x1: 14, y1: 52 };
rect(FARM.x0, FARM.y0, FARM.x1, FARM.y1, 'soil');
for (let y = FARM.y0 - 1; y <= FARM.y1 + 1; y++) for (let x = FARM.x0 - 1; x <= FARM.x1 + 1; x++) forest[y][x] = false;
for (let x = FARM.x0 - 1; x <= FARM.x1 + 1; x++) {
  if (x !== 9 && x !== 10) fence[FARM.y0 - 1][x] = 'h';
  fence[FARM.y1 + 1][x] = 'h';
}
for (let y = FARM.y0; y <= FARM.y1; y++) {
  fence[y][FARM.x0 - 1] = 'v';
  fence[y][FARM.x1 + 1] = 'v';
}
for (const [x, y] of [
  [FARM.x0 - 1, FARM.y0 - 1],
  [FARM.x1 + 1, FARM.y0 - 1],
  [FARM.x0 - 1, FARM.y1 + 1],
  [FARM.x1 + 1, FARM.y1 + 1],
  [8, FARM.y0 - 1],
  [11, FARM.y0 - 1],
]) {
  fence[y][x] = 'post';
}
const CROPS = [TILE.cabbage, TILE.carrot, TILE.wheat];
for (let y = FARM.y0; y <= FARM.y1; y++) {
  for (let x = FARM.x0; x <= FARM.x1; x++) {
    if ((y - FARM.y0) % 2 === 0) details[y][x] = CROPS[((y - FARM.y0) / 2) % CROPS.length];
    else if (rand() < 0.35) details[y][x] = TILE.sprout;
  }
}

// ---- objects ----------------------------------------------------------------
interface TiledProperty {
  name: string;
  type: 'string' | 'bool' | 'int';
  value: string | boolean | number;
}
interface TiledObject {
  id: number;
  name: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  visible: boolean;
  point: true;
  properties?: TiledProperty[];
}
let nextObjectId = 1;
const point = (name: string, x: number, y: number, props: Record<string, string> = {}): TiledObject => ({
  id: nextObjectId++,
  name,
  type: '',
  x,
  y,
  width: 0,
  height: 0,
  rotation: 0,
  visible: true,
  point: true,
  properties: Object.entries(props).map(([n, value]) => ({ name: n, type: 'string', value })),
});

/** Centre x of a tile column, and the bottom edge / feet line of a tile row. */
const cx = (col: number) => col * T + T / 2;
const bottom = (row: number) => row * T;
const feet = (row: number) => row * T + T - 2;

/** Occupied world rectangles (sprites), to keep scattered scenery clear of them. */
const occupied: { x: number; y: number; w: number; h: number }[] = [];
function occupy(x: number, y: number, w: number, h: number, margin = 0): void {
  occupied.push({ x: x - w / 2 - margin, y: y - h - margin, w: w + margin * 2, h: h + margin * 2 });
}
/** Clears forest and details under a sprite so nothing grows through it. */
function clearUnder(x: number, y: number, w: number, h: number): void {
  for (let ty = Math.floor((y - h) / T); ty <= Math.floor((y - 1) / T); ty++) {
    for (let tx = Math.floor((x - w / 2) / T); tx <= Math.floor((x + w / 2 - 1) / T); tx++) {
      if (!inMap(tx, ty)) continue;
      forest[ty][tx] = false;
      details[ty][tx] = -1;
    }
  }
}
/** Whether every tile under a sprite is open grass (used to keep scattered scenery tidy). */
function onOpenGrass(x: number, y: number, w: number, h: number): boolean {
  for (let ty = Math.floor((y - h) / T); ty <= Math.floor((y - 1) / T); ty++) {
    for (let tx = Math.floor((x - w / 2) / T); tx <= Math.floor((x + w / 2 - 1) / T); tx++) {
      if (!inMap(tx, ty) || ground[ty][tx] !== 'grass' || forest[ty][tx] || fence[ty][tx]) return false;
    }
  }
  return true;
}
function assertDry(label: string, x: number, y: number, w: number, h: number): void {
  for (let ty = Math.floor((y - h) / T); ty <= Math.floor((y - 1) / T); ty++) {
    for (let tx = Math.floor((x - w / 2) / T); tx <= Math.floor((x + w / 2 - 1) / T); tx++) {
      if (inMap(tx, ty) && (ground[ty][tx] === 'water' || ground[ty][tx] === 'bridge')) {
        throw new Error(`${label} overlaps water at tile ${tx},${ty}`);
      }
    }
  }
}

const buildings: TiledObject[] = [];
const BUILDING_DOORS: [keyof typeof BUILDING_SIZES, number, number][] = [
  ['castle', 36, 13],
  ['projects-workshop', 14, 20],
  ['knowledge-library', 60, 20],
  ['developers-forge', 17, 30],
  ['vlog-house', 55, 30],
  ['my-home', 13, 43],
  ['testing-lab', 58, 43],
];
for (const [id, col, row] of BUILDING_DOORS) {
  const size = BUILDING_SIZES[id];
  const x = cx(col);
  const y = bottom(row);
  assertDry(id, x, y, size.width, size.height);
  clearUnder(x, y, size.width, size.height);
  occupy(x, y, size.width, size.height, 12);
  buildings.push(point(id, x, y, { building: id }));
  // A road in front of the door also runs one row under the building's bottom (hidden by the
  // walls), so the road's grass edge isn't drawn as a strip between the wall and the road.
  for (let c = 0; c < W; c++) {
    const inside = c * T >= x - size.width / 2 + 4 && (c + 1) * T <= x + size.width / 2 - 4;
    if (inside && ground[row][c] === 'path') ground[row - 1][c] = 'path';
  }
}

const props: TiledObject[] = [];
function prop(type: PropType, x: number, y: number, extra: Record<string, string> = {}): void {
  const size = PROP_SIZES[type];
  if (!size.inWater) assertDry(type, x, y, size.width, size.height);
  clearUnder(x, y, size.width, size.height);
  occupy(x, y, size.width, size.height, 6);
  props.push(point(type, x, y, { type, ...extra }));
}
const at = (col: number, row: number) => [cx(col), bottom(row + 1)] as const;

// The cottage (its door is an interactable below).
prop('cottage', ...at(33, 42));
// Plaza: fountain, benches, lamps.
prop('fountain', cx(PLAZA.x), bottom(PLAZA.y + 2));
for (const [col, row] of [
  [32, 18],
  [40, 18],
  [32, 24],
  [40, 24],
]) {
  prop('bench', ...at(col, row));
}
for (const [col, row] of [
  [34, 16],
  [38, 16],
  [34, 27],
  [38, 27],
  [24, 19],
  [48, 19],
  [24, 42],
  [46, 42],
]) {
  prop('lamp', ...at(col, row));
}
// Market.
prop('stall', ...at(43, 28));
prop('stall', ...at(47, 28));
prop('crate', ...at(45, 29));
prop('barrel', ...at(59, 28));
// Workshop yard.
prop('crate', ...at(18, 17));
prop('crate', ...at(19, 17));
prop('barrel', ...at(18, 18));
// Forge yard.
prop('barrel', ...at(22, 28));
prop('crate', ...at(22, 27));
// Home and farm.
prop('well', ...at(18, 41));
prop('scarecrow', ...at(12, 49));
prop('hay', ...at(17, 48));
prop('hay', ...at(18, 49));
// Orchard and beehives.
for (const [col, row] of [
  [51, 7],
  [55, 6],
  [60, 7],
  [64, 8],
  [52, 11],
  [61, 11],
  [65, 12],
]) {
  prop('apple', ...at(col, row));
}
prop('beehive', ...at(58, 9));
prop('beehive', ...at(59, 10));
// Waterwheel turning in the river beside the lab.
prop('waterwheel', cx(63), bottom(riverCentre(63) + 2));
// Lab yard.
prop('crate', ...at(63, 41));

const npcs: TiledObject[] = [];
const NPC_SPOTS: [string, number, number, string][] = [
  ['guide', 20, 45, 'down'],
  ['workshop-keeper', 18, 22, 'down'],
  ['librarian', 64, 22, 'left'],
  ['qa-engineer', 62, 45, 'left'],
  ['video-creator', 52, 32, 'down'],
];
for (const [npc, col, row, facing] of NPC_SPOTS) {
  occupy(cx(col), feet(row), 16, 24, 8);
  npcs.push(point(npc, cx(col), feet(row), { npc, facing }));
}

const interactables: TiledObject[] = [];
const SIGNS: [string, number, number, string][] = [
  ['sign-welcome', 15, 45, 'Read the sign'],
  ['sign-bridge', 23, 32, 'Read the sign'],
  ['sign-east', 66, 23, 'Read the sign'],
];
for (const [id, col, row, label] of SIGNS) {
  clearUnder(cx(col), feet(row), SIGNPOST_SIZE.width, SIGNPOST_SIZE.height);
  occupy(cx(col), feet(row), SIGNPOST_SIZE.width, SIGNPOST_SIZE.height, 8);
  interactables.push(point(id, cx(col), feet(row), { kind: 'sign', label, dialogue: id }));
}
interactables.push(point('door-cottage', cx(33), bottom(43), { kind: 'door', label: 'Knock on the door', dialogue: 'door-cottage' }));

const SPAWN = { col: 17, row: 43 };
occupy(cx(SPAWN.col), feet(SPAWN.row), 16, 24, 10);
const spawn = [point('spawn', cx(SPAWN.col), feet(SPAWN.row))];

// ---- scattered scenery ---------------------------------------------------------
const isGrass = (x: number, y: number) => inMap(x, y) && ground[y][x] === 'grass' && !forest[y][x] && !fence[y][x];
const free = (x: number, y: number, w: number, h: number) =>
  !occupied.some((r) => x - w / 2 < r.x + r.w && x + w / 2 > r.x && y - h < r.y + r.h && y > r.y);

function scatter(type: PropType, chance: number, clearance: number): void {
  const size = PROP_SIZES[type];
  for (let ty = 1; ty < H - 1; ty++) {
    for (let tx = 1; tx < W - 1; tx++) {
      if (rand() >= chance) continue;
      let ok = true;
      for (let dy = -clearance; dy <= clearance && ok; dy++) {
        for (let dx = -clearance; dx <= clearance && ok; dx++) ok = isGrass(tx + dx, ty + dy);
      }
      const x = cx(tx);
      const y = bottom(ty + 1);
      if (!ok || !free(x, y, size.width, size.height) || !onOpenGrass(x, y, size.width, size.height)) continue;
      prop(type, x, y);
    }
  }
}
scatter('oak', 0.05, 1);
scatter('pine', 0.03, 1);
scatter('bush', 0.03, 0);
scatter('rock', 0.012, 0);
scatter('stump', 0.006, 0);

for (let ty = 0; ty < H; ty++) {
  for (let tx = 0; tx < W; tx++) {
    if (details[ty][tx] !== -1) continue;
    const g = ground[ty][tx];
    if (g === 'grass' && !forest[ty][tx] && !fence[ty][tx]) {
      const r = rand();
      if (r < 0.025) details[ty][tx] = TILE.flowerRed;
      else if (r < 0.05) details[ty][tx] = TILE.flowerYellow;
      else if (r < 0.065) details[ty][tx] = TILE.flowerWhite;
      else if (r < 0.12) details[ty][tx] = TILE.tuft;
      else if (r < 0.14) details[ty][tx] = TILE.tuftTall;
      else if (r < 0.15) details[ty][tx] = TILE.pebbles;
      else if (r < 0.155) details[ty][tx] = TILE.mushroom;
    } else if (g === 'water') {
      const nextToLand = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ].some(([dx, dy]) => inMap(tx + dx, ty + dy) && ground[ty + dy][tx + dx] === 'grass');
      const r = rand();
      if (nextToLand && r < 0.22) details[ty][tx] = TILE.reeds;
      else if (r < 0.04) details[ty][tx] = TILE.lily;
    }
  }
}

// Inner bank corners: water whose two neighbours are water but the diagonal between them is land.
const isWet = (x: number, y: number) => !inMap(x, y) || ['water', 'bridge', 'jetty'].includes(ground[y][x]);
for (let ty = 0; ty < H; ty++) {
  for (let tx = 0; tx < W; tx++) {
    if (ground[ty][tx] !== 'water') continue;
    // [vertical step, horizontal step, tile]
    const corner = (
      [
        [-1, 1, TILE.waterCornerNE],
        [-1, -1, TILE.waterCornerNW],
        [1, 1, TILE.waterCornerSE],
        [1, -1, TILE.waterCornerSW],
      ] as const
    ).find(([dy, dx]) => isWet(tx, ty + dy) && isWet(tx + dx, ty) && !isWet(tx + dx, ty + dy));
    if (corner) details[ty][tx] = corner[2];
  }
}

// ---- tile ids ----------------------------------------------------------------
const same = (x: number, y: number, test: (x: number, y: number) => boolean) => (inMap(x, y) ? test(x, y) : true);
function mask(x: number, y: number, test: (x: number, y: number) => boolean): number {
  return (
    (same(x, y - 1, test) ? NEIGHBOUR.N : 0) |
    (same(x + 1, y, test) ? NEIGHBOUR.E : 0) |
    (same(x, y + 1, test) ? NEIGHBOUR.S : 0) |
    (same(x - 1, y, test) ? NEIGHBOUR.W : 0)
  );
}
const pathLike = (x: number, y: number) => ['path', 'bridge', 'jetty'].includes(ground[y][x]);
const waterLike = (x: number, y: number) => ['water', 'bridge', 'jetty'].includes(ground[y][x]);
const forestAt = (x: number, y: number) => forest[y][x];

function groundId(x: number, y: number): number {
  switch (ground[y][x]) {
    case 'grass': {
      const r = rand();
      return r < 0.7 ? TILE.grass[0] : r < 0.82 ? TILE.grass[1] : r < 0.92 ? TILE.grass[2] : TILE.grass[3];
    }
    case 'soil':
      return TILE.soil;
    case 'sand':
      return TILE.sand;
    case 'path':
      return TILE.path + mask(x, y, pathLike);
    case 'water':
      return TILE.water + mask(x, y, waterLike);
    case 'jetty':
      return TILE.jetty;
    case 'bridge': {
      const left = inMap(x - 1, y) && ground[y][x - 1] === 'bridge';
      const right = inMap(x + 1, y) && ground[y][x + 1] === 'bridge';
      return !left ? TILE.bridgeLeft : !right ? TILE.bridgeRight : TILE.bridgeMid;
    }
  }
}

const gid = (id: number) => (id < 0 ? 0 : id + 1);
const groundData: number[] = [];
const detailData: number[] = [];
const obstacleData: number[] = [];
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    groundData.push(gid(groundId(x, y)));
    detailData.push(gid(forest[y][x] ? -1 : details[y][x]));
    const f = fence[y][x];
    const obstacle = forest[y][x]
      ? TILE.forest + mask(x, y, forestAt)
      : f === 'h'
        ? TILE.fenceH
        : f === 'v'
          ? TILE.fenceV
          : f === 'post'
            ? TILE.fencePost
            : -1;
    obstacleData.push(gid(obstacle));
  }
}

// ---- Tiled JSON ----------------------------------------------------------------
const tileLayer = (id: number, name: string, data: number[]) => ({ id, name, type: 'tilelayer', x: 0, y: 0, width: W, height: H, opacity: 1, visible: true, data });
const objectLayer = (id: number, name: string, objects: TiledObject[]) => ({ id, name, type: 'objectgroup', draworder: 'topdown', x: 0, y: 0, opacity: 1, visible: true, objects });

const solidTiles = Array.from({ length: TILESET_TILE_COUNT }, (_, id) => id).filter(isSolidTile);
const map = {
  compressionlevel: -1,
  type: 'map',
  version: '1.10',
  tiledversion: '1.10.2',
  orientation: 'orthogonal',
  renderorder: 'right-down',
  infinite: false,
  width: W,
  height: H,
  tilewidth: T,
  tileheight: T,
  nextlayerid: 9,
  nextobjectid: nextObjectId,
  layers: [
    tileLayer(1, 'ground', groundData),
    tileLayer(2, 'details', detailData),
    tileLayer(3, 'obstacles', obstacleData),
    objectLayer(4, 'spawn', spawn),
    objectLayer(5, 'buildings', buildings),
    objectLayer(6, 'npcs', npcs),
    objectLayer(7, 'interactables', interactables),
    objectLayer(8, 'props', props),
  ],
  tilesets: [
    {
      firstgid: 1,
      name: 'village',
      image: 'village-tiles.png',
      imagewidth: TILESET_COLUMNS * T,
      imageheight: TILESET_ROWS * T,
      tilewidth: T,
      tileheight: T,
      columns: TILESET_COLUMNS,
      tilecount: TILESET_TILE_COUNT,
      margin: 0,
      spacing: 0,
      tiles: solidTiles.map((id) => ({ id, properties: [{ name: 'collides', type: 'bool', value: true }] })),
    },
  ],
};

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(map));
console.log(`Wrote ${OUT}: ${W}x${H} tiles, ${buildings.length} buildings, ${npcs.length} NPCs, ${interactables.length} interactables, ${props.length} props.`);
