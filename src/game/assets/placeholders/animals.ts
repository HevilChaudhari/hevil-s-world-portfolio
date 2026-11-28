import type Phaser from 'phaser';
import { Grid, lighten, shade } from './villager';
import type { Painter } from './types';

/**
 * ANIMALS: small side-view sheets (facing right; the game flips them to face
 * left), 1 px computed outline like the villagers. Frames left to right as
 * listed in ANIMAL_SHEETS; every animal stands on its sheet's bottom row.
 */
export type AnimalKind = 'chicken' | 'duck' | 'dog' | 'cat' | 'sheep';

export const ANIMAL_SHEETS = {
  chicken: { width: 14, height: 14, frames: ['walk0', 'walk1', 'peck', 'idle'] },
  duck: { width: 16, height: 11, frames: ['swim0', 'swim1', 'dip'] },
  dog: { width: 20, height: 15, frames: ['walk0', 'walk1', 'sit', 'idle'] },
  cat: { width: 16, height: 13, frames: ['walk0', 'walk1', 'sit', 'sleep'] },
  sheep: { width: 20, height: 16, frames: ['walk0', 'walk1', 'graze', 'idle'] },
} as const satisfies Record<AnimalKind, { width: number; height: number; frames: readonly string[] }>;

export type AnimalFrame<K extends AnimalKind> = (typeof ANIMAL_SHEETS)[K]['frames'][number];
export const animalFrame = <K extends AnimalKind>(kind: K, name: AnimalFrame<K>) => (ANIMAL_SHEETS[kind].frames as readonly string[]).indexOf(name);

type Draw = (g: Grid, frame: string) => void;

const chicken: Draw = (g, f) => {
  const W = 0xf6f3ea;
  const leg = 0xe0a030;
  g.rect(3, 6, 7, 5, W);
  g.rect(2, 5, 2, 3, shade(W, 0.85)); // tail
  g.rect(4, 9, 5, 1, shade(W, 0.88));
  if (f === 'peck') {
    g.rect(9, 7, 3, 4, W);
    g.set(12, 10, leg);
    g.set(10, 6, 0xd8453a);
    g.set(11, 8, 0x2b1d24);
  } else {
    g.rect(9, 3, 3, 4, W);
    g.rect(10, 2, 2, 1, 0xd8453a);
    g.set(12, 5, leg);
    g.set(11, 4, 0x2b1d24);
  }
  const step = f === 'walk1' ? 1 : 0;
  g.rect(5 + step, 11, 1, 2, leg);
  g.rect(7 - step, 11, 1, 2, leg);
};

const duck: Draw = (g, f) => {
  const body = 0x9a7350;
  if (f === 'dip') {
    g.rect(3, 5, 8, 4, body);
    g.rect(2, 3, 2, 2, shade(body, 0.8)); // tail up
    g.rect(10, 7, 3, 2, 0x2f7a4a);
  } else {
    g.rect(3, 5, 8, 4, body);
    g.rect(4, 5, 5, 1, lighten(body, 0.25));
    g.rect(2, 5, 1, 2, shade(body, 0.8));
    g.rect(10, 1, 3, 4, 0x2f7a4a);
    g.rect(10, 5, 2, 1, 0xf6f3ea);
    g.rect(13, 3, 2, 1, 0xe8b030);
    g.set(11, 2, 0x2b1d24);
  }
};

/** Ripples around a swimming duck, drawn after the outline (water has no outline). */
function duckRipples(g: Grid, f: string): void {
  const ripple = 0xcfeaf7;
  const shift = f === 'swim1' ? 1 : 0;
  g.rect(1 + shift, 10, 4, 1, ripple);
  g.rect(9 + shift, 10, 5, 1, ripple);
}

const dog: Draw = (g, f) => {
  const fur = 0xc08a4a;
  const dark = 0x6a4428;
  const white = 0xf6f0e2;
  if (f === 'sit') {
    g.rect(7, 6, 6, 7, fur);
    g.rect(11, 8, 2, 5, white);
    g.rect(11, 2, 5, 5, fur);
    g.rect(11, 2, 1, 3, dark);
    g.rect(16, 4, 2, 2, fur);
    g.set(17, 4, 0x2b1d24);
    g.set(14, 3, 0x2b1d24);
    g.rect(4, 11, 3, 1, fur); // tail on the ground
    g.rect(8, 13, 5, 1, shade(fur, 0.8));
    return;
  }
  g.rect(5, 6, 9, 5, fur);
  g.rect(12, 8, 2, 3, white);
  g.rect(13, 2, 4, 5, fur);
  g.rect(13, 2, 1, 4, dark);
  g.rect(17, 5, 2, 2, fur);
  g.set(18, 5, 0x2b1d24);
  g.set(15, 3, 0x2b1d24);
  const wag = f === 'idle' ? -1 : 0;
  g.rect(2, 4 + wag, 3, 2, fur);
  const step = f === 'walk1' ? 1 : 0;
  for (const [x, d] of [
    [6, step],
    [8, -step],
    [11, -step],
    [13, step],
  ])
    g.rect(x + d, 11, 1, 3, shade(fur, 0.8));
};

const cat: Draw = (g, f) => {
  const fur = 0x8c8a90;
  const stripe = 0x5c5a62;
  if (f === 'sleep') {
    g.rect(3, 7, 9, 5, fur);
    g.rect(2, 9, 1, 2, fur);
    g.rect(5, 7, 1, 3, stripe);
    g.rect(8, 7, 1, 3, stripe);
    g.rect(9, 6, 4, 4, fur);
    g.set(10, 5, fur);
    g.set(12, 5, fur);
    g.rect(10, 8, 2, 1, 0x2b1d24); // closed eyes
    return;
  }
  if (f === 'sit') {
    g.rect(5, 5, 5, 7, fur);
    g.rect(6, 6, 1, 4, stripe);
    g.rect(8, 1, 5, 5, fur);
    g.set(8, 0, fur);
    g.set(12, 0, fur);
    g.set(11, 3, 0x6ab04a);
    g.rect(3, 9, 2, 3, fur); // tail
    return;
  }
  g.rect(3, 6, 8, 4, fur);
  g.rect(5, 6, 1, 3, stripe);
  g.rect(8, 6, 1, 3, stripe);
  g.rect(10, 3, 4, 4, fur);
  g.set(10, 2, fur);
  g.set(13, 2, fur);
  g.set(12, 4, 0x6ab04a);
  g.rect(1, 3, 2, 4, fur); // tail up
  const step = f === 'walk1' ? 1 : 0;
  for (const x of [4, 9]) {
    g.rect(x + step, 10, 1, 2, shade(fur, 0.8));
    g.rect(x + 2 - step, 10, 1, 2, shade(fur, 0.8));
  }
};

const sheep: Draw = (g, f) => {
  const wool = 0xf4f1e8;
  const face = 0x3e3434;
  g.rect(4, 4, 10, 7, wool);
  g.rect(3, 5, 12, 5, wool);
  g.rect(5, 3, 7, 1, wool);
  g.rect(5, 5, 3, 1, lighten(wool, 0.4));
  g.rect(4, 10, 10, 1, shade(wool, 0.88));
  if (f === 'graze') {
    g.rect(14, 8, 3, 4, face);
    g.set(14, 7, face);
  } else {
    g.rect(14, 4, 3, 4, face);
    g.set(14, 3, face);
    g.set(16, 5, 0xf4f1e8);
  }
  const step = f === 'walk1' ? 1 : 0;
  for (const [x, d] of [
    [5, step],
    [7, -step],
    [11, -step],
    [13, step],
  ])
    g.rect(x + d, 11, 1, 4, face);
};

const DRAW: Record<AnimalKind, Draw> = { chicken, duck, dog, cat, sheep };

/** Frames of an animal sheet as pixel grids (pure; used by the painter and tests). */
export function animalFrames(kind: AnimalKind): Grid[] {
  const { width, height, frames } = ANIMAL_SHEETS[kind];
  return frames.map((f) => {
    const g = new Grid(width, height);
    DRAW[kind](g, f);
    g.outline();
    if (kind === 'duck') duckRipples(g, f);
    return g;
  });
}

export function animalPainter(kind: AnimalKind): Painter {
  return (g: Phaser.GameObjects.Graphics) => {
    const { width, height } = ANIMAL_SHEETS[kind];
    animalFrames(kind).forEach((grid, f) => {
      const ox = f * width;
      for (let y = 0; y < grid.h; y++) {
        let x = 0;
        while (x < grid.w) {
          const color = grid.px[y * grid.w + x];
          let end = x + 1;
          while (end < grid.w && grid.px[y * grid.w + end] === color) end++;
          if (color !== null) g.fillStyle(color, 1).fillRect(ox + x, y, end - x, 1);
          x = end;
        }
      }
    });
    return { width: ANIMAL_SHEETS[kind].frames.length * width, height, frameWidth: width, frameHeight: height };
  };
}
