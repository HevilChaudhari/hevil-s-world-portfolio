import type Phaser from 'phaser';
import { PALETTE as C } from '../../config/constants';
import type { PropType } from '../../world/footprints';
import { cottage } from './topdownBuildings';
import { ellipse, hash, px, type Painter } from './types';

/**
 * TEMPORARY TOP-DOWN PROPS. Each is anchored bottom-centre; sizes are fixed in
 * world/footprints.ts (PROP_SIZES). Animated props are horizontal frame strips.
 */
type G = Phaser.GameObjects.Graphics;
const SHADOW = 0x000000;

const shadow = (g: G, cx: number, cy: number, rx: number, ry: number) => ellipse(g, SHADOW, cx, cy, rx, ry, 0.22);

function canopy(g: G, cx: number, cy: number, rx: number, ry: number, seed: number, fruit?: number): void {
  ellipse(g, 0x2f6b3a, cx, cy + 1, rx, ry);
  ellipse(g, 0x3f7d3a, cx, cy, rx - 1, ry - 1);
  ellipse(g, 0x4f8f3f, cx - 1, cy - 2, rx - 4, ry - 4);
  for (let i = 0; i < 9; i++) {
    const x = cx - rx + 3 + Math.floor(hash(i, seed) * (rx * 2 - 6));
    const y = cy - ry + 3 + Math.floor(hash(i, seed + 1) * (ry * 2 - 6));
    px(g, i % 3 === 0 ? 0x2f6b3a : 0x6fb352, x, y, 2, 2);
  }
  ellipse(g, 0x6fb352, cx - 4, cy - ry + 5, 4, 2);
  if (fruit !== undefined) {
    for (let i = 0; i < 7; i++) {
      const x = cx - rx + 4 + Math.floor(hash(i, seed + 5) * (rx * 2 - 8));
      const y = cy - ry + 5 + Math.floor(hash(i, seed + 6) * (ry * 2 - 8));
      px(g, fruit, x, y, 2, 2);
      px(g, 0xffffff, x, y, 1, 1);
    }
  }
}

function trunk(g: G, cx: number, top: number, bottom: number, w: number): void {
  px(g, C.bark, cx - w / 2, top, w, bottom - top);
  px(g, C.woodDark, cx - w / 2, top, 1, bottom - top);
  px(g, 0x8a5a36, cx + w / 2 - 2, top + 2, 1, bottom - top - 4);
  px(g, C.bark, cx - w / 2 - 1, bottom - 2, w + 2, 2);
}

const oak: Painter = (g) => {
  shadow(g, 16, 37, 11, 3);
  trunk(g, 16, 24, 39, 6);
  canopy(g, 16, 14, 15, 13, 3);
  return { width: 32, height: 40 };
};

const apple: Painter = (g) => {
  shadow(g, 16, 35, 11, 3);
  trunk(g, 16, 22, 37, 6);
  canopy(g, 16, 13, 15, 12, 9, 0xd9483b);
  return { width: 32, height: 38 };
};

const pine: Painter = (g) => {
  shadow(g, 12, 37, 8, 3);
  trunk(g, 12, 31, 39, 4);
  for (let layer = 0; layer < 4; layer++) {
    const top = 2 + layer * 7;
    const h = 11;
    for (let y = 0; y < h; y++) {
      const half = Math.min(11, 2 + Math.floor((y * (4 + layer * 2)) / h));
      px(g, C.pine, 12 - half, top + y, half * 2, 1);
      px(g, C.pineLight, 12 - half, top + y, Math.max(1, half - 1), 1);
    }
    px(g, 0x23533a, 12 - (6 + layer * 1), top + h - 1, 12 + layer * 2, 1);
  }
  px(g, 0x6fb352, 11, 2, 2, 2);
  return { width: 24, height: 40 };
};

const bush: Painter = (g) => {
  shadow(g, 9, 12, 8, 2);
  ellipse(g, 0x2f6b3a, 9, 8, 8, 6);
  ellipse(g, 0x4f8f3f, 9, 7, 7, 5);
  ellipse(g, 0x6fb352, 7, 5, 3, 2);
  px(g, C.flowerRed, 12, 6, 1, 1);
  px(g, C.flowerRed, 5, 9, 1, 1);
  return { width: 18, height: 14 };
};

const rock: Painter = (g) => {
  shadow(g, 7, 9, 7, 1);
  ellipse(g, C.stoneDark, 7, 6, 7, 4);
  ellipse(g, C.stone, 7, 5, 6, 3);
  px(g, C.stoneLight, 4, 3, 3, 1);
  return { width: 14, height: 10 };
};

const stump: Painter = (g) => {
  shadow(g, 7, 9, 7, 1);
  px(g, C.bark, 2, 4, 10, 5);
  px(g, C.woodDark, 2, 4, 1, 5);
  ellipse(g, C.woodLight, 7, 4, 5, 2);
  px(g, C.wood, 6, 3, 2, 1);
  return { width: 14, height: 10 };
};

const fountain: Painter = (g) => {
  const W = 48;
  for (let f = 0; f < 3; f++) {
    const o = f * W;
    shadow(g, o + 24, 38, 23, 2);
    // Basin front wall
    px(g, C.stoneDark, o + 2, 27, 44, 12);
    px(g, C.stone, o + 3, 27, 42, 10);
    for (let x = 3; x < 45; x += 7) px(g, C.stoneDark, o + x, 28, 1, 9);
    px(g, C.stoneDark, o + 3, 32, 42, 1);
    // Rim and water surface
    ellipse(g, C.stoneLight, o + 24, 27, 22, 8);
    ellipse(g, C.waterDark, o + 24, 27, 19, 6);
    ellipse(g, C.water, o + 24, 27, 18, 5);
    for (let i = 0; i < 4; i++) {
      const x = 10 + ((i * 9 + f * 3) % 26);
      px(g, C.waterFoam, o + x, 25 + (i % 2) * 3, 3, 1);
    }
    // Centre column and upper bowl
    px(g, C.stoneDark, o + 21, 11, 6, 17);
    px(g, C.stone, o + 22, 11, 4, 17);
    ellipse(g, C.stoneLight, o + 24, 12, 7, 3);
    ellipse(g, C.water, o + 24, 12, 5, 2);
    // Spray: droplets fall from the top in three phases.
    px(g, C.waterFoam, o + 23, 3, 2, 8);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const t = (k + f / 3) / 4;
        const x = 24 + side * Math.round(4 + t * 12);
        const y = Math.round(6 + t * t * 18);
        px(g, k % 2 ? C.waterFoam : 0xffffff, o + x, y, 1, 2);
      }
    }
  }
  return { width: W * 3, height: 40, frameWidth: W, frameHeight: 40 };
};

const well: Painter = (g) => {
  shadow(g, 12, 28, 11, 2);
  ellipse(g, C.stoneDark, 12, 22, 10, 4);
  px(g, C.stoneDark, 2, 22, 20, 7);
  px(g, C.stone, 3, 22, 18, 6);
  for (let x = 3; x < 21; x += 6) px(g, C.stoneDark, x, 22, 1, 6);
  ellipse(g, C.waterDark, 12, 21, 7, 2);
  px(g, C.woodDark, 3, 7, 2, 16);
  px(g, C.woodDark, 19, 7, 2, 16);
  px(g, C.wood, 5, 9, 14, 1);
  px(g, C.roofDark, 0, 3, 24, 5);
  px(g, C.roof, 1, 1, 22, 5);
  px(g, 0xd06a4f, 2, 1, 20, 1);
  px(g, C.woodDark, 11, 10, 1, 6);
  px(g, C.wood, 9, 15, 5, 4);
  return { width: 24, height: 30 };
};

const bench: Painter = (g) => {
  shadow(g, 12, 13, 11, 1);
  px(g, C.woodDark, 2, 1, 20, 4);
  px(g, C.wood, 3, 1, 18, 1);
  px(g, C.wood, 3, 3, 18, 1);
  px(g, C.woodDark, 1, 6, 22, 4);
  px(g, C.woodLight, 2, 6, 20, 2);
  px(g, C.ink, 3, 10, 2, 3);
  px(g, C.ink, 19, 10, 2, 3);
  return { width: 24, height: 14 };
};

/** The lamp's glass (texture px), for its light pool at night (systems/DayCycle.ts). */
export const LAMP_LIGHT = { x: 2, y: 2, w: 4, h: 5, radius: 22 } as const;

const lamp: Painter = (g) => {
  shadow(g, 4, 27, 3, 1);
  px(g, C.ink, 3, 8, 2, 19);
  px(g, C.ink, 2, 25, 4, 3);
  px(g, C.ink, 1, 1, 6, 1);
  px(g, C.ink, 1, 7, 6, 1);
  px(g, C.ink, 1, 2, 1, 5);
  px(g, C.ink, 6, 2, 1, 5);
  px(g, 0xffd27a, 2, 2, 4, 5);
  px(g, 0xfff3c4, 3, 3, 2, 2);
  px(g, C.ink, 3, 0, 2, 1);
  return { width: 8, height: 28 };
};

const stall: Painter = (g) => {
  shadow(g, 20, 33, 19, 1);
  // Counter
  px(g, C.woodDark, 2, 19, 36, 14);
  px(g, C.wood, 3, 19, 34, 12);
  for (let x = 3; x < 37; x += 5) px(g, C.woodDark, x, 22, 1, 9);
  px(g, C.woodLight, 2, 18, 36, 2);
  // Produce on the counter
  for (let i = 0; i < 8; i++) {
    const colors = [C.flowerRed, C.flowerYellow, 0x7fc26a, 0xe07a2e];
    px(g, colors[i % 4], 5 + i * 4, 15 + (i % 2), 3, 3);
  }
  // Poles and striped awning
  px(g, C.woodDark, 3, 8, 2, 11);
  px(g, C.woodDark, 35, 8, 2, 11);
  for (let x = 0; x < 40; x += 1) {
    const stripe = Math.floor(x / 5) % 2 === 0 ? C.flowerRed : C.cloud;
    px(g, stripe, x, 1, 1, 9);
    if (x % 5 < 3) px(g, stripe, x, 10, 1, 2);
  }
  px(g, C.roofDark, 0, 0, 40, 1);
  return { width: 40, height: 34 };
};

const hay: Painter = (g) => {
  shadow(g, 8, 11, 7, 1);
  px(g, 0xc9a24a, 0, 2, 16, 9);
  px(g, 0xe9c46a, 1, 2, 14, 3);
  px(g, 0xa9843a, 0, 6, 16, 1);
  for (let x = 2; x < 15; x += 3) px(g, 0xf4d98a, x, 4 + (x % 2), 1, 1);
  return { width: 16, height: 12 };
};

const scarecrow: Painter = (g) => {
  shadow(g, 8, 25, 4, 1);
  px(g, C.woodDark, 7, 8, 2, 18);
  px(g, C.woodDark, 1, 11, 14, 2);
  px(g, 0x5a7fa8, 3, 10, 10, 7);
  px(g, 0x3b5f86, 3, 16, 10, 1);
  px(g, 0xe9c46a, 0, 11, 2, 2);
  px(g, 0xe9c46a, 14, 11, 2, 2);
  px(g, 0xe9d7a8, 5, 3, 6, 7);
  px(g, C.ink, 6, 6, 1, 1);
  px(g, C.ink, 9, 6, 1, 1);
  px(g, C.woodDark, 6, 8, 4, 1);
  px(g, 0xc9a24a, 2, 3, 12, 1);
  px(g, 0xc9a24a, 5, 0, 6, 3);
  return { width: 16, height: 26 };
};

const beehive: Painter = (g) => {
  shadow(g, 6, 13, 5, 1);
  px(g, 0xd9a441, 1, 4, 10, 9);
  px(g, 0xb8862f, 1, 8, 10, 1);
  px(g, 0xe9c46a, 0, 2, 12, 2);
  px(g, C.woodDark, 5, 10, 2, 2);
  px(g, C.ink, 2, 0, 1, 1);
  px(g, C.ink, 9, 1, 1, 1);
  return { width: 12, height: 14 };
};

const waterwheel: Painter = (g) => {
  const S = 32;
  for (let f = 0; f < 2; f++) {
    const o = f * S;
    const cx = o + 16;
    const cy = 15;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + f * (Math.PI / 8);
      for (let r = 2; r <= 13; r += 1) px(g, C.woodDark, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
      px(g, C.wood, Math.round(cx + Math.cos(a) * 13) - 1, Math.round(cy + Math.sin(a) * 13) - 1, 3, 3);
    }
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      px(g, C.wood, Math.round(cx + Math.cos(a) * 11), Math.round(cy + Math.sin(a) * 11), 1, 1);
    }
    px(g, C.woodDark, cx - 2, cy - 2, 4, 4);
    // Splash where the paddles meet the river.
    px(g, C.waterFoam, o + 6 + f * 3, 28, 4, 1);
    px(g, C.waterFoam, o + 20 - f * 3, 29, 5, 1);
  }
  return { width: S * 2, height: 32, frameWidth: S, frameHeight: 32 };
};

/** Painters per prop type (crate and barrel reuse the shared object painters). */
export const PROP_PAINTERS: Partial<Record<PropType, Painter>> = {
  oak,
  pine,
  apple,
  bush,
  rock,
  stump,
  fountain,
  well,
  bench,
  lamp,
  stall,
  hay,
  scarecrow,
  beehive,
  waterwheel,
  cottage,
};

/** Frame counts of animated props (others are single images). */
export const PROP_FRAMES: Partial<Record<PropType, number>> = { fountain: 3, waterwheel: 2 };
