import type Phaser from 'phaser';
import { PALETTE as C } from '../../config/constants';
import { NEIGHBOUR, TILE, TILESET_COLUMNS, TILESET_ROWS } from '../../maps/topdown/tileIndex';
import { ellipse, hash, px, type Painter } from './types';

/**
 * TEMPORARY TOP-DOWN TILESET (256 x 96, 16 x 16 tiles, layout in maps/topdown/tileIndex.ts).
 * A real PNG must keep the same tile order. Details/obstacle tiles are drawn on
 * a transparent background so the ground shows through.
 */
type G = Phaser.GameObjects.Graphics;
const S = 16;

const K = {
  grass: 0x6aac4f,
  grassLight: 0x84c262,
  grassDark: 0x56954a,
  soil: 0x7a5236,
  soilDark: 0x5e3d27,
  soilLight: 0x93663f,
  sand: 0xe0c58e,
  sandDark: 0xc9ab72,
  stone: 0xbdb29a,
  stoneLight: 0xd6ccb4,
  stoneDark: 0x948a72,
  mortar: 0x7d735f,
  water: 0x4f9bd1,
  waterDeep: 0x3f8ac2,
  ripple: 0x8cc8ea,
  foam: 0xd2ecf8,
  bank: 0x8b6a45,
  canopy: 0x2f6b45,
  canopyLight: 0x40875a,
  canopyHigh: 0x55a06a,
  canopyDark: 0x23533a,
  trunk: 0x5a3a22,
  shadow: 0x000000,
} as const;

/** Colour between a and b (t = 0..1). */
function mix(a: number, b: number, t: number): number {
  const ch = (c: number, s: number) => (c >> s) & 255;
  const m = (s: number) => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t);
  return (m(16) << 16) | (m(8) << 8) | m(0);
}

/**
 * Calm palette for large areas: details sit close to the base colour, so the
 * ground reads as soft clusters instead of high-contrast specks while the
 * camera moves.
 */
const SOFT = {
  grassLight: mix(K.grass, K.grassLight, 0.45),
  grassDark: mix(K.grass, K.grassDark, 0.5),
  ripple: mix(K.water, K.ripple, 0.7),
  foam: mix(K.foam, K.water, 0.3),
  waterShade: mix(K.water, K.waterDeep, 0.7),
} as const;

/** Chunky cluster: a rectangle with its corners trimmed when it is big enough. */
function blob(g: G, color: number, x: number, y: number, w: number, h: number): void {
  if (w < 3 || h < 3) {
    px(g, color, x, y, w, h);
    return;
  }
  px(g, color, x + 1, y, w - 2, h);
  px(g, color, x, y + 1, w, h - 2);
}

/** Grass variants: one flat green with a few soft clusters each (no single-pixel specks). */
const GRASS_CLUSTERS: readonly (readonly [x: number, y: number, w: number, h: number, light: boolean])[][] = [
  [
    [3, 4, 3, 2, false],
    [10, 11, 2, 2, true],
  ],
  [
    [2, 8, 5, 4, true],
    [10, 3, 3, 2, true],
    [12, 12, 2, 2, false],
  ],
  [
    [5, 5, 6, 5, false],
    [1, 13, 3, 2, false],
  ],
  [
    [4, 9, 2, 4, false],
    [7, 10, 1, 3, false],
    [11, 3, 3, 3, true],
  ],
];

function grassBase(g: G, ox: number, oy: number, variant: number): void {
  px(g, K.grass, ox, oy, S, S);
  for (const [x, y, w, h, light] of GRASS_CLUSTERS[variant]) blob(g, light ? SOFT.grassLight : SOFT.grassDark, ox + x, oy + y, w, h);
}

/** Irregular grass fringe along one side of a tile (where a path or bank meets grass). */
function fringe(g: G, ox: number, oy: number, side: 'N' | 'E' | 'S' | 'W', seed: number, depth = 2): void {
  for (let i = 0; i < S; i++) {
    const d = depth + Math.floor(hash(i, seed, 7) * 2);
    if (side === 'N') px(g, K.grass, ox + i, oy, 1, d);
    if (side === 'S') px(g, K.grass, ox + i, oy + S - d, 1, d);
    if (side === 'W') px(g, K.grass, ox, oy + i, d, 1);
    if (side === 'E') px(g, K.grass, ox + S - d, oy + i, d, 1);
  }
}

function pathTile(g: G, ox: number, oy: number, mask: number): void {
  px(g, K.mortar, ox, oy, S, S);
  for (let row = 0; row < 4; row++) {
    const shift = row % 2 === 0 ? 0 : 3;
    for (let col = -1; col < 4; col++) {
      const x = col * 6 + shift;
      const w = 5;
      const x0 = Math.max(0, x);
      const x1 = Math.min(S, x + w);
      if (x1 <= x0) continue;
      const tone = hash(col + 9, row + mask * 4, 3);
      px(g, tone < 0.3 ? K.stoneDark : tone > 0.8 ? K.stoneLight : K.stone, ox + x0, oy + row * 4, x1 - x0, 3);
      if (x0 === x) px(g, K.stoneLight, ox + x0, oy + row * 4, 1, 1);
    }
  }
  if (!(mask & NEIGHBOUR.N)) {
    fringe(g, ox, oy, 'N', mask + 1);
    px(g, K.stoneDark, ox, oy + 3, S, 1);
  }
  if (!(mask & NEIGHBOUR.S)) {
    fringe(g, ox, oy, 'S', mask + 2);
    px(g, SOFT.grassDark, ox, oy + S - 4, S, 1);
  }
  if (!(mask & NEIGHBOUR.W)) fringe(g, ox, oy, 'W', mask + 3);
  if (!(mask & NEIGHBOUR.E)) fringe(g, ox, oy, 'E', mask + 4);
}

/**
 * Water: one clear blue with two soft highlight streaks that drift 1 px between
 * the two animation frames (no flashing). Banks are static: grass, earth, a
 * soft foam line and a thin shadow where the water deepens.
 */
function waterTile(g: G, ox: number, oy: number, mask: number, frame: 0 | 1): void {
  px(g, K.water, ox, oy, S, S);
  // Highlight positions vary with the mask so edge tiles don't all repeat the same pattern.
  for (const [i, w] of [
    [0, 3],
    [1, 2],
  ] as const) {
    const x = (Math.floor(hash(i, mask, 5) * 10) + 2 + frame) % 13;
    const y = 5 + i * 5 + Math.floor(hash(i, mask, 9) * 2);
    px(g, SOFT.ripple, ox + x, oy + y, w, 1);
  }
  if (!(mask & NEIGHBOUR.N)) {
    px(g, K.grass, ox, oy, S, 2);
    px(g, K.bank, ox, oy + 2, S, 2);
    px(g, SOFT.foam, ox, oy + 4, S, 1);
    px(g, SOFT.waterShade, ox, oy + 5, S, 1);
  }
  if (!(mask & NEIGHBOUR.S)) {
    px(g, SOFT.foam, ox, oy + S - 4, S, 1);
    px(g, K.grass, ox, oy + S - 3, S, 3);
    px(g, SOFT.grassDark, ox, oy + S - 3, S, 1);
  }
  if (!(mask & NEIGHBOUR.W)) {
    px(g, K.grass, ox, oy, 2, S);
    px(g, K.bank, ox + 2, oy, 1, S);
    px(g, SOFT.foam, ox + 3, oy, 1, S);
    px(g, SOFT.waterShade, ox + 4, oy + (mask & NEIGHBOUR.N ? 0 : 5), 1, S - (mask & NEIGHBOUR.N ? 0 : 5) - (mask & NEIGHBOUR.S ? 0 : 4));
  }
  if (!(mask & NEIGHBOUR.E)) {
    px(g, K.grass, ox + S - 2, oy, 2, S);
    px(g, K.bank, ox + S - 3, oy, 1, S);
    px(g, SOFT.foam, ox + S - 4, oy, 1, S);
  }
}

/**
 * Bank bands used by waterTile() edges, as a rank per row/column from that side:
 * 3 = grass, 2 = bank, 1 = foam, 0 = water. (Frame 0 positions.)
 */
const BAND = {
  N: (row: number) => (row <= 1 ? 3 : row <= 3 ? 2 : row === 4 ? 1 : 0),
  S: (row: number) => (row >= 13 ? 3 : row === 12 ? 1 : 0),
  W: (col: number) => (col <= 1 ? 3 : col === 2 ? 2 : col === 3 ? 1 : 0),
  E: (col: number) => (col >= 14 ? 3 : col === 13 ? 2 : col === 12 ? 1 : 0),
};

/**
 * Inner bank corner (transparent elsewhere): where the bank of the tile above/below
 * and the bank of the tile beside meet, so the shoreline turns the corner cleanly.
 */
function waterCorner(g: G, ox: number, oy: number, v: 'N' | 'S', h: 'E' | 'W'): void {
  for (let row = 0; row < S; row++) {
    for (let col = 0; col < S; col++) {
      const rank = Math.min(BAND[v](row), BAND[h](col));
      if (rank === 0) continue;
      const color = rank === 3 ? (v === 'S' && row === 13 ? SOFT.grassDark : K.grass) : rank === 2 ? K.bank : SOFT.foam;
      px(g, color, ox + col, oy + row);
    }
  }
}

function forestTile(g: G, ox: number, oy: number, mask: number): void {
  const top = mask & NEIGHBOUR.N ? 0 : 4;
  const bottom = mask & NEIGHBOUR.S ? S : 10;
  const left = mask & NEIGHBOUR.W ? 0 : 3;
  const right = mask & NEIGHBOUR.E ? S : S - 3;

  // Trunks and shadow peeking out under the southern edge.
  if (!(mask & NEIGHBOUR.S)) {
    g.fillStyle(K.shadow, 0.22).fillRect(ox + left, oy + 11, right - left, 4);
    px(g, K.trunk, ox + 4, oy + 9, 2, 5);
    px(g, K.trunk, ox + 11, oy + 9, 2, 4);
  }
  px(g, K.canopyDark, ox + left, oy + top, right - left, bottom - top);
  // Lumpy canopy: overlapping crowns with highlights.
  for (const [cx, cy, r] of [
    [4, 4, 5],
    [12, 3, 5],
    [8, 9, 5],
    [2, 12, 4],
    [14, 12, 4],
  ] as const) {
    const x0 = Math.max(left, cx - r);
    const x1 = Math.min(right, cx + r);
    const y0 = Math.max(top, cy - r);
    const y1 = Math.min(bottom, cy + r);
    if (x1 <= x0 || y1 <= y0) continue;
    px(g, K.canopy, ox + x0, oy + y0, x1 - x0, y1 - y0);
    px(g, K.canopyLight, ox + x0 + 1, oy + y0, Math.max(1, x1 - x0 - 3), Math.max(1, Math.floor((y1 - y0) / 3)));
    px(g, K.canopyHigh, ox + x0 + 2, oy + y0, 2, 1);
  }
  // Scalloped outer edges.
  for (let i = 0; i < S; i += 4) {
    if (!(mask & NEIGHBOUR.N)) px(g, K.canopy, ox + i + 1, oy + top - 2, 2, 2);
    if (!(mask & NEIGHBOUR.S)) px(g, K.canopyDark, ox + i + 1, oy + bottom, 2, 1);
    if (!(mask & NEIGHBOUR.W)) px(g, K.canopy, ox + left - 2, oy + i + 1, 2, 2);
    if (!(mask & NEIGHBOUR.E)) px(g, K.canopy, ox + right, oy + i + 1, 2, 2);
  }
}

function flower(g: G, ox: number, oy: number, petal: number, centre: number): void {
  for (const [x, y] of [
    [3, 5],
    [10, 9],
  ]) {
    px(g, SOFT.grassDark, ox + x + 1, oy + y + 2, 1, 3);
    px(g, petal, ox + x, oy + y, 3, 3);
    px(g, centre, ox + x + 1, oy + y + 1, 1, 1);
  }
}

function blades(g: G, ox: number, oy: number, tall: boolean): void {
  const h = tall ? 6 : 4;
  for (const [x, d] of [
    [6, 1],
    [7, 0],
    [8, 2],
    [9, 0],
    [10, 1],
  ]) {
    px(g, SOFT.grassDark, ox + x, oy + 12 - h + d, 1, h - d);
  }
  px(g, mix(SOFT.grassDark, K.grassDark, 0.5), ox + 6, oy + 11, 5, 1);
}

const crop = {
  cabbage(g: G, ox: number, oy: number) {
    ellipse(g, 0x3f7a3a, ox + 8, oy + 9, 5, 4);
    ellipse(g, 0x7fc26a, ox + 8, oy + 8, 3, 3);
    px(g, 0xa9dd8f, ox + 7, oy + 6, 2, 1);
  },
  carrot(g: G, ox: number, oy: number) {
    px(g, 0xe07a2e, ox + 7, oy + 9, 3, 3);
    for (const x of [6, 8, 10]) px(g, 0x4f9e3f, ox + x, oy + 4, 1, 5);
    px(g, 0x6fbf4f, ox + 7, oy + 3, 3, 1);
  },
  wheat(g: G, ox: number, oy: number) {
    for (const x of [3, 6, 9, 12]) {
      px(g, 0xb8963f, ox + x, oy + 5, 1, 9);
      px(g, 0xe9c46a, ox + x - 1, oy + 2, 3, 4);
    }
  },
  sprout(g: G, ox: number, oy: number) {
    px(g, 0x4f9e3f, ox + 8, oy + 8, 1, 3);
    px(g, 0x7fc26a, ox + 6, oy + 7, 2, 1);
    px(g, 0x7fc26a, ox + 9, oy + 6, 2, 1);
  },
};

function fenceTile(g: G, ox: number, oy: number, kind: 'h' | 'v' | 'post'): void {
  const post = (x: number) => {
    px(g, C.woodDark, ox + x, oy + 3, 4, 12);
    px(g, C.woodLight, ox + x + 1, oy + 3, 2, 1);
    g.fillStyle(K.shadow, 0.2).fillRect(ox + x, oy + 14, 5, 2);
  };
  if (kind === 'h') {
    px(g, C.wood, ox, oy + 6, S, 2);
    px(g, C.wood, ox, oy + 10, S, 2);
    px(g, C.woodLight, ox, oy + 6, S, 1);
    post(1);
    post(11);
  } else if (kind === 'v') {
    px(g, C.wood, ox + 6, oy, 2, S);
    px(g, C.woodLight, ox + 6, oy, 1, S);
    post(6);
  } else {
    post(6);
  }
}

export const paintVillageTiles: Painter = (g) => {
  const at = (id: number) => [(id % TILESET_COLUMNS) * S, Math.floor(id / TILESET_COLUMNS) * S] as const;

  TILE.grass.forEach((id, variant) => grassBase(g, ...at(id), variant));

  {
    const [ox, oy] = at(TILE.soil);
    px(g, K.soil, ox, oy, S, S);
    for (let y = 0; y < S; y += 4) {
      px(g, K.soilDark, ox, oy + y + 2, S, 1);
      px(g, K.soilLight, ox, oy + y, S, 1);
    }
  }
  {
    const [ox, oy] = at(TILE.sand);
    px(g, K.sand, ox, oy, S, S);
    for (let i = 0; i < 8; i++) px(g, K.sandDark, ox + Math.floor(hash(i, 2) * S), oy + Math.floor(hash(i, 3) * S));
  }
  // Bridge (runs north-south): planks across, rails on the outer edges.
  for (const [id, rail] of [
    [TILE.bridgeLeft, 'L'],
    [TILE.bridgeMid, ''],
    [TILE.bridgeRight, 'R'],
  ] as const) {
    const [ox, oy] = at(id);
    px(g, C.wood, ox, oy, S, S);
    for (let y = 0; y < S; y += 4) {
      px(g, C.woodDark, ox, oy + y + 3, S, 1);
      px(g, C.woodLight, ox, oy + y, S, 1);
    }
    if (rail === 'L') {
      px(g, C.woodDark, ox, oy, 3, S);
      px(g, C.woodLight, ox + 1, oy, 1, S);
    }
    if (rail === 'R') {
      px(g, C.woodDark, ox + S - 3, oy, 3, S);
      px(g, C.woodLight, ox + S - 2, oy, 1, S);
    }
  }
  {
    const [ox, oy] = at(TILE.jetty);
    px(g, K.water, ox, oy, S, S);
    px(g, C.wood, ox + 2, oy, 12, S);
    for (let y = 0; y < S; y += 4) px(g, C.woodDark, ox + 2, oy + y + 3, 12, 1);
    px(g, C.woodDark, ox + 2, oy, 1, S);
    px(g, C.woodDark, ox + 13, oy, 1, S);
  }
  flower(g, ...at(TILE.flowerRed), C.flowerRed, C.flowerYellow);
  flower(g, ...at(TILE.flowerYellow), C.flowerYellow, 0xe07a2e);
  flower(g, ...at(TILE.flowerWhite), 0xf6f1e3, C.flowerYellow);
  blades(g, ...at(TILE.tuft), false);
  blades(g, ...at(TILE.tuftTall), true);
  {
    const [ox, oy] = at(TILE.pebbles);
    for (const [x, y] of [
      [4, 5],
      [10, 10],
    ]) {
      px(g, mix(C.stoneDark, K.grass, 0.3), ox + x, oy + y + 1, 3, 1);
      px(g, mix(C.stoneLight, K.grass, 0.25), ox + x, oy + y, 3, 1);
    }
  }

  for (let mask = 0; mask < 16; mask++) {
    pathTile(g, ...at(TILE.path + mask), mask);
    waterTile(g, ...at(TILE.water + mask), mask, 0);
    waterTile(g, ...at(TILE.waterAlt + mask), mask, 1);
    forestTile(g, ...at(TILE.forest + mask), mask);
  }

  crop.cabbage(g, ...at(TILE.cabbage));
  crop.carrot(g, ...at(TILE.carrot));
  crop.wheat(g, ...at(TILE.wheat));
  crop.sprout(g, ...at(TILE.sprout));
  {
    const [ox, oy] = at(TILE.lily);
    ellipse(g, 0x3f8a3f, ox + 7, oy + 9, 5, 3);
    px(g, K.water, ox + 7, oy + 8, 3, 1);
    px(g, 0xf2a7c3, ox + 9, oy + 6, 2, 2);
  }
  {
    const [ox, oy] = at(TILE.reeds);
    for (const [x, h] of [
      [3, 10],
      [6, 12],
      [9, 9],
      [12, 11],
    ]) {
      px(g, 0x5f8a3a, ox + x, oy + 15 - h, 1, h);
      if (h > 10) px(g, 0x6b4226, ox + x, oy + 15 - h, 1, 3);
    }
  }
  {
    const [ox, oy] = at(TILE.mushroom);
    px(g, 0xf2ead8, ox + 7, oy + 9, 2, 3);
    ellipse(g, 0xc8423a, ox + 8, oy + 8, 4, 2);
    px(g, 0xffffff, ox + 6, oy + 7, 1, 1);
    px(g, 0xffffff, ox + 9, oy + 7, 1, 1);
  }
  waterCorner(g, ...at(TILE.waterCornerNE), 'N', 'E');
  waterCorner(g, ...at(TILE.waterCornerNW), 'N', 'W');
  waterCorner(g, ...at(TILE.waterCornerSE), 'S', 'E');
  waterCorner(g, ...at(TILE.waterCornerSW), 'S', 'W');
  fenceTile(g, ...at(TILE.fenceH), 'h');
  fenceTile(g, ...at(TILE.fenceV), 'v');
  fenceTile(g, ...at(TILE.fencePost), 'post');

  return { width: TILESET_COLUMNS * S, height: TILESET_ROWS * S };
};
