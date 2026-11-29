import type Phaser from 'phaser';
import { PALETTE as C } from '../../config/constants';
import { BUILDING_SIZES, PROP_SIZES } from '../../world/footprints';
import { ellipse, px, type Painter } from './types';

/**
 * TEMPORARY TOP-DOWN BUILDINGS (¾ view: big roof above, front wall below).
 * Anchored bottom-centre with the door centred at the bottom edge; sizes are
 * fixed in world/footprints.ts (BUILDING_SIZES). Replacement art must keep the
 * size and the door position.
 */
type G = Phaser.GameObjects.Graphics;

const X = {
  glass: 0x8ecae6,
  glassLight: 0xd6eef8,
  frame: 0xf6f1e3,
  brick: 0xa4553a,
  brickDark: 0x7f3f2b,
  slate: 0x56677a,
  slateDark: 0x3d4853,
  slateLight: 0x7a8ca0,
  glow: 0xf4a259,
  glowBright: 0xffd27a,
  labWall: 0xf2f0e6,
  labShade: 0xd5d2c4,
  blue: 0x4f7cac,
  blueDark: 0x3b5f86,
  blueLight: 0x6f9cc9,
  green: 0x3f7a4a,
  greenDark: 0x2f5f3a,
  greenLight: 0x5a9a62,
  teal: 0x3f8f8a,
  tealDark: 0x2f6f6b,
  tealLight: 0x5fb0aa,
  yellowWall: 0xf0d48a,
  yellowShade: 0xd6b86c,
  thatch: 0xc9a24a,
  thatchDark: 0x9c7a32,
  thatchLight: 0xe9c46a,
  castle: 0xa8a8a0,
  castleDark: 0x7a7a72,
  castleLight: 0xc4c4ba,
  flag: 0xc8423a,
  gold: 0xf4d35e,
} as const;

type WallStyle = 'plaster' | 'planks' | 'stone' | 'brick';

/**
 * A light source on a texture (texture px, top-left origin): window glass, a
 * lamp head, a fire. `radius` = how far (world px) its light pool reaches at
 * night; `panes` = draw warm lit glass over it (a window with a cross bar).
 * Used by the time-of-day lighting (systems/DayCycle.ts).
 */
export interface TextureLight {
  x: number;
  y: number;
  w: number;
  h: number;
  radius: number;
  panes?: boolean;
}

/** Window glass size used by windowAt (default width). */
const WINDOW = { w: 10, h: 9 } as const;

interface HouseSpec {
  width: number;
  height: number;
  /** Height of the visible front wall (the rest above is roof). */
  wallHeight: number;
  roof: [base: number, dark: number, light: number];
  wall: [base: number, shade: number];
  wallStyle: WallStyle;
  doorHeight: number;
  doorWidth?: number;
  doorColor?: number;
  windows: { x: number; w?: number }[];
  chimney?: { x: number; color: number };
  extras?: (g: G, s: HouseSpec, roofH: number) => void;
  /** Light sources drawn by `extras` (e.g. a furnace), given the roof height. */
  extraLights?: (roofH: number) => TextureLight[];
}

function roofShingles(g: G, x0: number, x1: number, y0: number, y1: number, [base, dark, light]: HouseSpec['roof']): void {
  px(g, dark, x0, y0, x1 - x0, y1 - y0);
  for (let y = y0 + 2, row = 0; y < y1 - 2; y += 4, row++) {
    px(g, base, x0 + 1, y, x1 - x0 - 2, 3);
    for (let x = x0 + 1 + (row % 2) * 3; x < x1 - 1; x += 6) px(g, dark, x, y, 1, 3);
  }
  px(g, light, x0 + 1, y0, x1 - x0 - 2, 2); // ridge
  px(g, dark, x0, y1 - 2, x1 - x0, 2); // eave
}

function wall(g: G, x0: number, x1: number, y0: number, y1: number, style: WallStyle, [base, shade]: HouseSpec['wall']): void {
  px(g, base, x0, y0, x1 - x0, y1 - y0);
  if (style === 'planks') for (let x = x0 + 3; x < x1; x += 4) px(g, shade, x, y0, 1, y1 - y0);
  if (style === 'stone' || style === 'brick') {
    const bw = style === 'brick' ? 6 : 8;
    const bh = style === 'brick' ? 3 : 4;
    for (let y = y0, row = 0; y < y1; y += bh, row++) {
      px(g, shade, x0, y, x1 - x0, 1);
      for (let x = x0 + (row % 2) * (bw / 2); x < x1; x += bw) px(g, shade, x, y, 1, bh);
    }
  }
  if (style === 'plaster') {
    px(g, shade, x0, y0, 1, y1 - y0);
    px(g, shade, x1 - 1, y0, 1, y1 - y0);
  }
  // Shadow under the eaves.
  g.fillStyle(0x000000, 0.18).fillRect(x0, y0, x1 - x0, 2);
}

function windowAt(g: G, x: number, y: number, w: number = WINDOW.w, h: number = WINDOW.h): void {
  px(g, X.frame, x - 1, y - 1, w + 2, h + 2);
  px(g, X.glass, x, y, w, h);
  px(g, X.glassLight, x + 1, y + 1, 2, 2);
  px(g, X.frame, x + Math.floor(w / 2), y, 1, h);
  px(g, X.frame, x, y + Math.floor(h / 2), w, 1);
  px(g, C.woodDark, x - 2, y + h + 1, w + 4, 2); // sill
}

function door(g: G, cx: number, bottom: number, w: number, h: number, color: number): void {
  const x = Math.round(cx - w / 2);
  px(g, C.woodDark, x - 1, bottom - h - 1, w + 2, h + 1);
  px(g, color, x, bottom - h, w, h);
  for (let i = x + 3; i < x + w - 1; i += 3) px(g, C.woodDark, i, bottom - h, 1, h);
  px(g, X.gold, x + w - 3, bottom - Math.floor(h / 2), 1, 1);
  px(g, C.stoneLight, x - 2, bottom - 1, w + 4, 1); // step
}

/** Lights of a house: its windows (lit glass) plus any extras. */
function houseLights(s: HouseSpec): TextureLight[] {
  const roofH = s.height - s.wallHeight;
  const windows = s.windows.map((w) => ({ x: w.x, y: roofH + 4, w: w.w ?? WINDOW.w, h: WINDOW.h, radius: 10, panes: true }));
  return [...windows, ...(s.extraLights?.(roofH) ?? [])];
}

type LitPainter = Painter & { readonly lights: readonly TextureLight[] };

function house(s: HouseSpec): LitPainter {
  const painter: Painter = (g) => {
    const { width: W, height: H } = s;
    const roofH = H - s.wallHeight;
    const inset = 3;
    wall(g, inset, W - inset, roofH - 2, H - 2, s.wallStyle, s.wall);
    px(g, C.stoneDark, inset, H - 2, W - inset * 2, 2); // foundation
    if (s.chimney) {
      px(g, C.ink, s.chimney.x - 1, 0, 8, 6);
      px(g, s.chimney.color, s.chimney.x, 1, 6, 5);
    }
    roofShingles(g, 0, W, s.chimney ? 3 : 0, roofH, s.roof);
    if (s.chimney) {
      px(g, C.ink, s.chimney.x - 1, 0, 8, 2);
      px(g, s.chimney.color, s.chimney.x, 2, 6, 4);
    }
    const winY = roofH + 4;
    for (const w of s.windows) windowAt(g, w.x, winY, w.w);
    door(g, W / 2, H - 2, s.doorWidth ?? 12, s.doorHeight, s.doorColor ?? C.wood);
    s.extras?.(g, s, roofH);
    return { width: W, height: H };
  };
  return Object.assign(painter, { lights: houseLights(s) });
}

/** Small round sign above the door with a picture on it. */
function emblem(g: G, cx: number, cy: number, draw: (x: number, y: number) => void): void {
  ellipse(g, C.woodDark, cx, cy, 6, 6);
  ellipse(g, C.plaster, cx, cy, 5, 5);
  draw(cx, cy);
}

const sizes = BUILDING_SIZES;

export const home = house({
  ...sizes['my-home'],
  wallHeight: 30,
  roof: [C.roof, C.roofDark, 0xd06a4f],
  wall: [C.plaster, C.plasterShade],
  wallStyle: 'plaster',
  windows: [{ x: 9 }, { x: 45 }],
  chimney: { x: 46, color: X.brick },
  extras: (g, s, roofH) => {
    // Flower boxes under the windows.
    for (const x of [8, 44]) {
      px(g, C.woodDark, x, roofH + 15, 12, 3);
      for (let i = 0; i < 4; i++) px(g, i % 2 ? C.flowerRed : C.flowerYellow, x + 1 + i * 3, roofH + 13, 2, 2);
    }
    emblem(g, s.width / 2, roofH + 4, (x, y) => {
      px(g, C.flowerRed, x - 3, y - 2, 2, 2);
      px(g, C.flowerRed, x + 1, y - 2, 2, 2);
      px(g, C.flowerRed, x - 3, y, 6, 1);
      px(g, C.flowerRed, x - 2, y + 1, 4, 1);
      px(g, C.flowerRed, x - 1, y + 2, 2, 1);
    });
  },
});

export const workshop = house({
  ...sizes['projects-workshop'],
  wallHeight: 32,
  roof: [C.roof, C.roofDark, 0xd06a4f],
  wall: [C.wood, C.woodDark],
  wallStyle: 'planks',
  doorColor: C.woodLight,
  windows: [{ x: 10 }, { x: 60 }],
  extras: (g, s, roofH) => {
    emblem(g, s.width / 2, roofH + 4, (x, y) => {
      ellipse(g, C.stoneDark, x, y, 4, 4);
      ellipse(g, C.plaster, x, y, 2, 2);
      for (const [dx, dy] of [
        [0, -5],
        [0, 4],
        [-5, 0],
        [4, 0],
      ]) {
        px(g, C.stoneDark, x + dx, y + dy, 1, 1);
      }
    });
    // Lumber leaning on the wall.
    px(g, C.woodLight, 28, roofH + 6, 2, 22);
    px(g, C.woodLight, 31, roofH + 8, 2, 20);
  },
});

export const forge = house({
  ...sizes['developers-forge'],
  wallHeight: 32,
  roof: [X.slate, X.slateDark, X.slateLight],
  wall: [C.stone, C.stoneDark],
  wallStyle: 'stone',
  doorColor: C.woodDark,
  windows: [],
  chimney: { x: 54, color: X.brick },
  extraLights: (roofH) => [{ x: 10, y: roofH + 7, w: 12, h: 10, radius: 16 }],
  extras: (g, s, roofH) => {
    // Glowing furnace window.
    px(g, C.ink, 9, roofH + 6, 14, 12);
    px(g, X.glow, 10, roofH + 7, 12, 10);
    px(g, X.glowBright, 12, roofH + 10, 8, 5);
    // Anvil by the door.
    px(g, C.ink, 51, s.height - 10, 12, 3);
    px(g, C.ink, 55, s.height - 7, 4, 5);
    emblem(g, s.width / 2, roofH + 4, (x, y) => {
      px(g, C.ink, x - 4, y - 1, 8, 2);
      px(g, C.ink, x - 1, y + 1, 2, 2);
      px(g, C.ink, x - 3, y + 3, 6, 1);
    });
  },
});

export const lab = house({
  ...sizes['testing-lab'],
  wallHeight: 34,
  roof: [X.blue, X.blueDark, X.blueLight],
  wall: [X.labWall, X.labShade],
  wallStyle: 'plaster',
  windows: [{ x: 8 }, { x: 62 }],
  extras: (g, s, roofH) => {
    // Glass dome (observatory) on the roof.
    ellipse(g, X.frame, s.width / 2, 12, 13, 10);
    ellipse(g, X.glass, s.width / 2, 12, 11, 8);
    px(g, X.glassLight, s.width / 2 - 6, 7, 3, 2);
    px(g, X.frame, s.width / 2, 3, 1, 18);
    emblem(g, s.width / 2, roofH + 4, (x, y) => {
      px(g, C.ink, x - 1, y - 4, 2, 3);
      px(g, C.ink, x - 3, y - 1, 6, 1);
      px(g, 0x7fc26a, x - 3, y, 6, 3);
      px(g, C.ink, x - 3, y + 3, 6, 1);
    });
  },
});

export const library = house({
  ...sizes['knowledge-library'],
  wallHeight: 40,
  roof: [X.green, X.greenDark, X.greenLight],
  wall: [C.stoneLight, C.stone],
  wallStyle: 'stone',
  doorColor: C.woodDark,
  windows: [{ x: 8, w: 8 }, { x: 64, w: 8 }],
  extras: (g, s, roofH) => {
    // Columns either side of the door.
    for (const x of [24, 31, 47, 54]) {
      px(g, C.plaster, x, roofH + 2, 3, s.wallHeight - 4);
      px(g, C.plasterShade, x + 2, roofH + 2, 1, s.wallHeight - 4);
    }
    px(g, C.plaster, 22, roofH, 37, 3);
    emblem(g, s.width / 2, roofH + 8, (x, y) => {
      px(g, 0x7a4f7f, x - 4, y - 2, 4, 5);
      px(g, 0x3b5f86, x, y - 2, 4, 5);
      px(g, C.ink, x, y - 2, 1, 5);
    });
  },
});

export const vlog = house({
  ...sizes['vlog-house'],
  wallHeight: 30,
  roof: [X.teal, X.tealDark, X.tealLight],
  wall: [X.yellowWall, X.yellowShade],
  wallStyle: 'plaster',
  windows: [{ x: 9 }, { x: 45 }],
  extras: (g, s, roofH) => {
    // Antenna on the roof.
    px(g, C.ink, 48, 2, 1, 14);
    px(g, C.ink, 44, 4, 9, 1);
    px(g, C.flowerRed, 47, 1, 3, 2);
    emblem(g, s.width / 2, roofH + 4, (x, y) => {
      px(g, C.flowerRed, x - 2, y - 3, 1, 6);
      px(g, C.flowerRed, x - 1, y - 2, 1, 4);
      px(g, C.flowerRed, x, y - 1, 2, 2);
    });
  },
});

export const cottage = house({
  ...PROP_SIZES.cottage,
  doorHeight: 15,
  doorWidth: 10,
  wallHeight: 24,
  roof: [X.thatch, X.thatchDark, X.thatchLight],
  wall: [C.plaster, C.plasterShade],
  wallStyle: 'plaster',
  windows: [{ x: 7, w: 8 }],
});

const paintCastle: Painter = (g) => {
  const { width: W, height: H } = sizes.castle;
  const stone = (x: number, y: number, w: number, h: number) => wall(g, x, x + w, y, y + h, 'stone', [X.castle, X.castleDark]);
  const battlements = (x: number, y: number, w: number) => {
    for (let i = x; i < x + w; i += 8) {
      px(g, X.castleDark, i, y - 5, 5, 5);
      px(g, X.castleLight, i, y - 5, 5, 1);
    }
  };
  const cone = (cx: number, top: number, half: number, h: number, color: number, dark: number) => {
    for (let y = 0; y < h; y++) {
      const w = Math.max(1, Math.round((half * (y + 1)) / h));
      px(g, color, cx - w, top + y, w * 2, 1);
      px(g, dark, cx, top + y, w, 1);
    }
  };

  // Keep (back) with central tower.
  stone(24, 36, W - 48, H - 38);
  battlements(24, 36, W - 48);
  stone(70, 22, 36, 40);
  cone(88, 0, 20, 24, X.blue, X.blueDark);
  px(g, X.flag, 88, 0, 1, 1);
  // Towers.
  for (const x of [0, W - 36]) {
    stone(x + 2, 34, 32, H - 36);
    cone(x + 18, 8, 18, 28, C.roof, C.roofDark);
    for (const y of [48, 76]) {
      px(g, C.ink, x + 16, y, 4, 9);
      px(g, X.glowBright, x + 17, y + 2, 2, 5);
    }
  }
  // Banners.
  for (const x of [48, W - 58]) {
    px(g, X.flag, x, 52, 10, 22);
    px(g, X.flag, x + 2, 74, 6, 3);
    px(g, X.gold, x + 3, 58, 4, 4);
    px(g, C.ink, x - 1, 51, 12, 1);
  }
  // Windows on the keep.
  for (const x of [56, 112]) {
    px(g, C.ink, x, 84, 8, 10);
    px(g, X.glass, x + 1, 85, 6, 8);
  }
  // Gate: arch, double door, steps.
  const gateW = 26;
  const gx = W / 2 - gateW / 2;
  px(g, X.castleDark, gx - 3, H - 40, gateW + 6, 38);
  ellipse(g, X.castleDark, W / 2, H - 40, gateW / 2 + 3, 6);
  px(g, C.ink, gx, H - 36, gateW, 34);
  ellipse(g, C.ink, W / 2, H - 36, gateW / 2, 5);
  // Two leaves side by side fill the doorWidth opening.
  const leaf = (sizes.castle.doorWidth - 1) / 2;
  door(g, W / 2 - 6, H - 2, leaf, sizes.castle.doorHeight, C.wood);
  door(g, W / 2 + 6, H - 2, leaf, sizes.castle.doorHeight, C.wood);
  px(g, C.stoneLight, gx - 6, H - 2, gateW + 12, 2);
  return { width: W, height: H };
};

export const castle: LitPainter = Object.assign(paintCastle, {
  lights: [
    // Keep windows (glass), lit at night.
    ...[56, 112].map((x) => ({ x: x + 1, y: 85, w: 6, h: 8, radius: 10, panes: true })),
    // Tower slits (already painted glowing).
    ...[0, sizes.castle.width - 36].flatMap((x) => [48, 76].map((y) => ({ x: x + 17, y: y + 2, w: 2, h: 5, radius: 8 }))),
  ],
});
