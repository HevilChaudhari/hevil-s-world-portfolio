import { ellipse, px, type Painter } from './types';

/**
 * Little effects for slapstick moments, frames in a row, anchored bottom-centre.
 * Splash: 3 frames of 28x14 (droplets up, ring, wide ring). Dust: 3 frames of 18x8.
 */
export const SPLASH_FRAME = { width: 28, height: 14 } as const;
export const DUST_FRAME = { width: 18, height: 8 } as const;

const FOAM = 0xf2fbff;
const LIGHT = 0xbfe6f7;
const DUST = 0xd8cbb0;

export const paintSplash: Painter = (g) => {
  const w = SPLASH_FRAME.width;
  // Frame 0: droplets thrown up around a white burst.
  ellipse(g, FOAM, 14, 11, 7, 2);
  for (const [x, y] of [
    [8, 3],
    [11, 1],
    [16, 0],
    [19, 4],
    [13, 5],
  ])
    px(g, LIGHT, x, y, 2, 2);
  // Frame 1: a ring opening up.
  ellipse(g, LIGHT, w + 14, 11, 10, 3);
  ellipse(g, 0x4f9bd1, w + 14, 11, 7, 2);
  px(g, FOAM, w + 12, 5, 2, 2);
  // Frame 2: a wide, faint ring.
  ellipse(g, LIGHT, 2 * w + 14, 11, 13, 3, 0.8);
  ellipse(g, 0x4f9bd1, 2 * w + 14, 11, 11, 2);
  return { width: 3 * w, height: SPLASH_FRAME.height, frameWidth: w, frameHeight: SPLASH_FRAME.height };
};

export const paintDust: Painter = (g) => {
  const w = DUST_FRAME.width;
  ellipse(g, DUST, 9, 6, 5, 2);
  ellipse(g, DUST, w + 5, 5, 4, 2, 0.9);
  ellipse(g, DUST, w + 13, 5, 4, 2, 0.9);
  ellipse(g, DUST, 2 * w + 3, 4, 3, 2, 0.6);
  ellipse(g, DUST, 2 * w + 15, 4, 3, 2, 0.6);
  return { width: 3 * w, height: DUST_FRAME.height, frameWidth: w, frameHeight: DUST_FRAME.height };
};
