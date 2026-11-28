import type { Painter } from './types';
import { px } from './types';

/**
 * FISHING ROD (held by fishing villagers), 6 frames of 32x48 in one row:
 * facing down (water below) float up, float down, bite; then the same facing up.
 * The angler's feet stand at FISHING_ROD_ANCHOR inside each frame.
 */
export const FISHING_ROD_FRAME = { width: 32, height: 48 } as const;
export const FISHING_ROD_ANCHOR = { x: 12, y: 24 } as const;
export const FISHING_ROD_FRAMES = { down: [0, 1], downBite: 2, up: [3, 4], upBite: 5 } as const;

const ROD = 0x8a5a36;
const HANDLE = 0x4a2d1c;
const LINE = 0xe6e4dc;
const FLOAT_TOP = 0xd8453a;
const FLOAT_BOTTOM = 0xf6f2e8;
const RIPPLE = 0xcfeaf7;

type G = Parameters<Painter>[0];

/** 1 px line from (x0, y0) to (x1, y1). */
function line(g: G, color: number, x0: number, y0: number, x1: number, y1: number): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= steps; i++) px(g, color, Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps));
}

function rod(g: G, ox: number, handY: number, tipX: number, tipY: number): void {
  const hand = { x: ox + 18, y: handY };
  line(g, ROD, hand.x, hand.y, ox + tipX, tipY);
  px(g, HANDLE, hand.x - 1, hand.y + 1, 2, 2);
}

function float(g: G, x: number, y: number): void {
  px(g, FLOAT_TOP, x, y, 2, 1);
  px(g, FLOAT_BOTTOM, x, y + 1, 2, 1);
}

/** The kids' ball: 7x7, red and white panels, anchored at its centre. */
export const paintBall: Painter = (g) => {
  px(g, 0x2b1d24, 2, 0, 3, 7);
  px(g, 0x2b1d24, 0, 2, 7, 3);
  px(g, 0x2b1d24, 1, 1, 5, 5);
  px(g, 0xe0413a, 2, 1, 3, 5);
  px(g, 0xe0413a, 1, 2, 5, 3);
  px(g, 0xfaf4ea, 3, 1, 1, 5);
  px(g, 0xfaf4ea, 1, 3, 5, 1);
  px(g, 0xffffff, 2, 2, 1, 1);
  return { width: 7, height: 7 };
};

export const paintFishingRod: Painter = (g) => {
  const fw = FISHING_ROD_FRAME.width;
  const handY = FISHING_ROD_ANCHOR.y - 10;
  // Facing down: the rod reaches over the water in front.
  for (let f = 0; f < 3; f++) {
    const ox = f * fw;
    const bite = f === 2;
    const tipY = bite ? 24 : 22;
    rod(g, ox, handY, 27, tipY);
    if (bite) {
      line(g, LINE, ox + 27, tipY + 1, ox + 27, 31);
      px(g, RIPPLE, ox + 24, 32, 7, 1);
      px(g, RIPPLE, ox + 25, 31, 1, 1);
      px(g, RIPPLE, ox + 29, 31, 1, 1);
    } else {
      const fy = 31 + f;
      line(g, LINE, ox + 27, tipY + 1, ox + 27, fy - 1);
      float(g, ox + 27, fy);
      if (f === 0) px(g, RIPPLE, ox + 25, fy + 2, 5, 1);
    }
  }
  // Facing up: the rod rises over the head towards the water behind.
  for (let f = 0; f < 3; f++) {
    const ox = (3 + f) * fw;
    const bite = f === 2;
    const tipY = bite ? 3 : 1;
    rod(g, ox, handY, 27, tipY);
    if (bite) {
      px(g, RIPPLE, ox + 24, 6, 7, 1);
    } else {
      const fy = 5 + f;
      line(g, LINE, ox + 27, tipY + 1, ox + 27, fy - 1);
      float(g, ox + 27, fy);
      if (f === 0) px(g, RIPPLE, ox + 25, fy + 2, 5, 1);
    }
  }
  return { width: 6 * fw, height: FISHING_ROD_FRAME.height, frameWidth: fw, frameHeight: FISHING_ROD_FRAME.height };
};
