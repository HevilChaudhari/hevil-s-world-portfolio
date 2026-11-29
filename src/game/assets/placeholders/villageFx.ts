import { ellipse, px, type Painter } from './types';
import type Phaser from 'phaser';

/**
 * Small animated art for village life, drawn from text grids (one character
 * per pixel, '.' = transparent). Every sheet is a row of equal frames.
 *
 * - Falling leaves: 12 frames of 7x7 (green, yellow, orange x 4 tumbling poses).
 * - Dizzy stars: 2 frames of 5x5.
 * - Banana in hand: 4 frames of 7x8 (whole, bitten, nearly gone, empty peel).
 * - Banana peel on the ground: 2 frames of 9x6 (lying, flying).
 * - Role props of the named villagers (see ROLE_PROPS).
 */
type G = Phaser.GameObjects.Graphics;
type Colors = Record<string, number>;

/** Draws a text grid at (ox, oy). */
function art(g: G, rows: readonly string[], colors: Colors, ox = 0, oy = 0): void {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = colors[row[x]];
      if (c !== undefined) g.fillStyle(c).fillRect(ox + x, oy + y, 1, 1);
    }
  });
}

/** A sheet from frames of the same size. */
function sheet(frames: readonly (readonly string[])[], colors: Colors | readonly Colors[], w: number, h: number): Painter {
  return (g) => {
    frames.forEach((rows, i) => art(g, rows, Array.isArray(colors) ? (colors as Colors[])[i] : (colors as Colors), i * w, 0));
    return { width: frames.length * w, height: h, frameWidth: w, frameHeight: h };
  };
}

// ---- falling leaves -------------------------------------------------------------
export const LEAF_FRAME = { width: 7, height: 7 } as const;
export const LEAF_POSES = 4;
const LEAF_SHAPES = [
  ['..LL...', '.LLLL..', 'LLLLLL.', '.LLDLL.', '..LLDL.', '...LLs.', '.....s.'],
  ['.......', '.......', 'LLLLLL.', '.DDDDLs', '.......', '.......', '.......'],
  ['...LL..', '..LLLL.', '.LLLLLL', '.LLDLL.', '.LDLL..', '.sLL...', '.s.....'],
  ['...L...', '..LLL..', '..LDL..', '..LDL..', '..LDL..', '...L...', '...s...'],
] as const;
const LEAF_COLORS: readonly Colors[] = [
  { L: 0x7cb24f, D: 0x4f8a3c, s: 0x5a3a22 },
  { L: 0xe8c04a, D: 0xc49a2e, s: 0x7a5232 },
  { L: 0xe8913a, D: 0xb86428, s: 0x6a4228 },
];
export const paintLeaves: Painter = sheet(
  LEAF_COLORS.flatMap(() => LEAF_SHAPES),
  LEAF_COLORS.flatMap((c) => LEAF_SHAPES.map(() => c)),
  LEAF_FRAME.width,
  LEAF_FRAME.height,
);

// ---- dizzy stars ------------------------------------------------------------------
const STAR = { Y: 0xffe066, W: 0xfffbe0, O: 0xc99a2e };
export const paintStar: Painter = sheet(
  [
    ['..Y..', '.YWY.', 'YWWWY', '.YWY.', '..Y..'],
    ['..O..', '..Y..', 'OYWYO', '..Y..', '..O..'],
  ],
  STAR,
  5,
  5,
);

// ---- time of day (systems/DayEffects.ts) -----------------------------------------
/** One white pixel: tinted and stretched for the warm glass of lit windows. */
export const paintPixel: Painter = (g) => {
  px(g, 0xffffff, 0, 0, 1, 1);
  return { width: 1, height: 1 };
};

/** Firefly: bright (frame 0) and dim (frame 1), blinking between them. */
export const paintFirefly: Painter = sheet(
  [
    ['.g.', 'gYg', '.g.'],
    ['...', '.g.', '...'],
  ],
  { Y: 0xf6ffa8, g: 0xb8e05a },
  3,
  3,
);

/** A star reflected on the water: twinkling (frame 0) and small (frame 1). */
export const paintSparkle: Painter = sheet(
  [
    ['.w.', 'wWw', '.w.'],
    ['...', '.W.', '...'],
  ],
  { W: 0xffffff, w: 0xbcd4ff },
  3,
  3,
);

/** The night watchman's lantern, held at his side (lit glass; the halo is drawn separately). */
export const LANTERN_SIZE = { width: 5, height: 7 } as const;
export const paintLantern: Painter = sheet([['..d..', '.ddd.', 'dYWYd', 'dYYYd', 'dYYYd', '.ddd.', '.....']], { d: 0x2b2224, Y: 0xffcf5a, W: 0xfff3c4 }, LANTERN_SIZE.width, LANTERN_SIZE.height);

/** A little "Z" floating up from a sleeping animal. */
export const paintSleep: Painter = sheet([['ZZZ', '..Z', '.Z.', 'Z..', 'ZZZ']], { Z: 0xe8f0ff }, 3, 5);

export const GLOW_SIZE = 24;
/** Warm halo around a lamp or fire at night (drawn additively over the lighting). */
export const paintGlow: Painter = (g) => {
  const c = GLOW_SIZE / 2;
  for (const r of [11, 8, 5, 3]) ellipse(g, 0xff9a48, c, c, r, r, 0.13);
  return { width: GLOW_SIZE, height: GLOW_SIZE };
};

export const MIST_SIZE = { width: 44, height: 12 } as const;
/** A soft puff of morning mist: stepped, see-through white ellipses (pixel edges, no blur). */
export const paintMist: Painter = (g) => {
  const { width: w, height: h } = MIST_SIZE;
  ellipse(g, 0xffffff, w / 2, h / 2, w / 2 - 1, h / 2 - 1, 0.22);
  ellipse(g, 0xffffff, w / 2 - 3, h / 2, w / 2 - 9, h / 2 - 2, 0.22);
  ellipse(g, 0xffffff, w / 2 + 2, h / 2, w / 4, h / 2 - 3, 0.22);
  return { width: w, height: h };
};

// ---- banana -----------------------------------------------------------------------
const BANANA = { Y: 0xf2d340, D: 0xc9a52a, B: 0x6a4a22, P: 0xf8eaa0 };
export const BANANA_FRAMES = { whole: 0, bitten: 1, nearlyGone: 2, peel: 3 } as const;
export const paintBanana: Painter = sheet(
  [
    ['.....B.', '....YY.', '...YYD.', '..YYD..', '.YYD...', 'YYD....', 'DD.....', '.......'],
    ['.......', '.......', '...PPD.', '..YYD..', '.YYD...', 'YYD....', 'DD.....', '.......'],
    ['.......', '.......', '.......', '.......', '.PPD...', 'YYD....', 'DD.....', '.......'],
    ['.......', '.......', '.Y...Y.', '.YD.YD.', '..YYD..', '..YD...', '..DD...', '.......'],
  ],
  BANANA,
  7,
  8,
);
export const PEEL_FRAME = { width: 9, height: 6 } as const;
export const paintBananaPeel: Painter = sheet(
  [
    ['.........', 'Y.......Y', 'YD.....DY', '.YDY.YDY.', '..YYBYY..', '...DDD...'],
    ['....Y....', '...YDY...', 'Y..YBY..Y', 'YD.YDY.DY', '.YDDDDDY.', '.........'],
  ],
  { ...BANANA, B: 0x8a6a2a },
  PEEL_FRAME.width,
  PEEL_FRAME.height,
);

// ---- role props of the named villagers -----------------------------------------------
/**
 * What each named villager does while nobody talks to them. A prop is drawn
 * in front of the villager, anchored bottom-centre at (villager x + dx, feet y + dy).
 * `rate` is the animation speed; `restMs` pauses the loop on frame 0 now and then.
 */
export interface RoleProp {
  frames: readonly (readonly string[])[];
  colors: Colors;
  width: number;
  height: number;
  dx: number;
  dy: number;
  rate: number;
  /** Frames of the busy loop (indices). */
  loop: readonly number[];
  /** Held in the hands (put away while the villager talks); otherwise it stands on the ground and stays. */
  held: boolean;
}

const INK = 0x2b1d24;

export const ROLE_PROPS = {
  /** Village Guide: studies a map, tracing the route with the dots moving along it. */
  guide: {
    held: true,
    width: 16,
    height: 9,
    dx: 0,
    dy: -8,
    rate: 3,
    loop: [0, 1, 2, 3],
    colors: { K: INK, P: 0xf4e2b0, S: 0xd9c08a, R: 0x4f8a3c, X: 0x2f6b45, H: 0xeebd94 },
    frames: [
      ['KKKKKKKKKKKKKKKK', 'KPPPPPPSPPPPPPPK', 'KPRPPPPSPPPPPPPK', 'KPPPRPPSPPPPXPPK', 'KPPPPPRSPPPPPPPK', 'KPPPPPPSRPPPPPPK', 'KPPPPPPSPPRPPPPK', 'HKKKKKKKKKKKKKKH', 'HH............HH'],
      ['KKKKKKKKKKKKKKKK', 'KPPPPPPSPPPPPPPK', 'KPPPPPPSPPPPPPPK', 'KPPPRPPSPPPPXPPK', 'KPPPPPRSPPPPPPPK', 'KPPPPPPSRPPPPPPK', 'KPPPPPPSPPRPPPPK', 'HKKKKKKKKKKKKKKH', 'HH............HH'],
      ['KKKKKKKKKKKKKKKK', 'KPPPPPPSPPPPPPPK', 'KPPPPPPSPPPPPPPK', 'KPPPPPPSPPPPXPPK', 'KPPPPPRSPPPPPPPK', 'KPPPPPPSRPPPPPPK', 'KPPPPPPSPPRPRPPK', 'HKKKKKKKKKKKKKKH', 'HH............HH'],
      ['KKKKKKKKKKKKKKKK', 'KPPPPPPSPPPPPPPK', 'KPPPPPPSPPPPPPPK', 'KPPPPPPSPPPPRPPK', 'KPPPPPPSPPPPPPPK', 'KPPPPPPSPPPPPPPK', 'KPPPPPPSPPPPPPPK', 'HKKKKKKKKKKKKKKH', 'HH............HH'],
    ],
  },
  /** Workshop Keeper: hammers a nail into a plank on a sawhorse in front of him. */
  workshopKeeper: {
    held: false,
    width: 20,
    height: 16,
    dx: 0,
    dy: 3,
    rate: 7,
    loop: [0, 1, 2, 3, 1],
    colors: { K: INK, W: 0xc98a4a, D: 0x8a5a36, M: 0x9aa3ad, m: 0x5f6870, H: 0x6a4228, S: 0xffe9a3 },
    frames: [
      ['.........KKKK.......', '.........KMMm.......', '.........KKKK.......', '..........H.........', '..........H.........', '..........H.........', '..........H.........', '..........m.........', 'KKKKKKKKKKKKKKKKKKKK', 'KWWWWWWWWWWWWWWWWWWK', 'KDDDDDDDDDDDDDDDDDDK', '.KD..............DK.', '.KD..............DK.', '.KD..............DK.', '.KD..............DK.', '.KK..............KK.'],
      ['....................', '....................', '.........KKKK.......', '.........KMMm.......', '.........KKKK.......', '..........H.........', '..........H.........', '..........m.........', 'KKKKKKKKKKKKKKKKKKKK', 'KWWWWWWWWWWWWWWWWWWK', 'KDDDDDDDDDDDDDDDDDDK', '.KD..............DK.', '.KD..............DK.', '.KD..............DK.', '.KD..............DK.', '.KK..............KK.'],
      ['....................', '....................', '....................', '....................', '..........H.........', '.........KKKK.......', '.........KMMm.......', '.........KKKK.......', 'KKKKKKKKKKmKKKKKKKKK', 'KWWWWWWWWWWWWWWWWWWK', 'KDDDDDDDDDDDDDDDDDDK', '.KD..............DK.', '.KD..............DK.', '.KD..............DK.', '.KD..............DK.', '.KK..............KK.'],
      ['....................', '.......S...S........', '........S.S.........', '....................', '..........H.........', '.........KKKK.......', '.......SSKMMm.......', '.........KKKK.......', 'KKKKKKKKKKmKKKKKKKKK', 'KWWWWWWWWWWWWWWWWWWK', 'KDDDDDDDDDDDDDDDDDDK', '.KD..............DK.', '.KD..............DK.', '.KD..............DK.', '.KD..............DK.', '.KK..............KK.'],
    ],
  },
  /** QA Engineer: ticks test cases off on a clipboard, one by one. */
  qaEngineer: {
    held: true,
    width: 10,
    height: 11,
    dx: -5,
    dy: -7,
    rate: 2.5,
    loop: [0, 1, 2, 3, 3],
    colors: { K: INK, B: 0x8a5a36, P: 0xfaf6ea, L: 0x9aa3ad, C: 0x3f9a4a, G: 0x9aa3ad, Y: 0xf0c23a },
    frames: [
      ['...KKKK...', 'KKKGGGGKKK', 'KBPPPPPPBK', 'KBPLLLL.BK', 'KBPPPPPPBK', 'KBPLLLL.BK', 'KBPPPPPPBK', 'KBPLLLL.BK', 'KBPPPPPPBK', 'KBBBBBBBBK', 'KKKKKKKKKK'].map((r, i) => (i ? r.replaceAll('.', 'P') : r)),
      ['...KKKK...', 'KKKGGGGKKK', 'KBPPPPPPBK', 'KBPLLLLCBK', 'KBPPPPCPBK', 'KBPLLLL.BK', 'KBPPPPPPBK', 'KBPLLLL.BK', 'KBPPPPPPBK', 'KBBBBBBBBK', 'KKKKKKKKKK'].map((r, i) => (i ? r.replaceAll('.', 'P') : r)),
      ['...KKKK...', 'KKKGGGGKKK', 'KBPPPPPPBK', 'KBPLLLLCBK', 'KBPPPPCPBK', 'KBPLLLLCBK', 'KBPPPPCPBK', 'KBPLLLL.BK', 'KBPPPPPYBK', 'KBBBBBBBBK', 'KKKKKKKKKK'].map((r, i) => (i ? r.replaceAll('.', 'P') : r)),
      ['...KKKK...', 'KKKGGGGKKK', 'KBPPPPPPBK', 'KBPLLLLCBK', 'KBPPPPCPBK', 'KBPLLLLCBK', 'KBPPPPCPBK', 'KBPLLLLCBK', 'KBPPPPCPBK', 'KBBBBBBBBK', 'KKKKKKKKKK'].map((r, i) => (i ? r.replaceAll('.', 'P') : r)),
    ],
  },
  /** Librarian: reads a book and turns its pages. */
  librarian: {
    held: true,
    width: 14,
    height: 9,
    dx: -4,
    dy: -8,
    rate: 5,
    loop: [0, 0, 0, 0, 0, 0, 1, 2, 3, 0],
    colors: { K: INK, C: 0x2f6b5a, P: 0xfaf6ea, L: 0xb8b2a4, F: 0xe8e0cc },
    frames: [
      ['..............', 'KKKKKK.KKKKKK.', 'KPPPPPKPPPPPPK', 'KPLLLPKPLLLLPK', 'KPPPPPKPPPPPPK', 'KPLLLPKPLLLPPK', 'KPPPPPKPPPPPPK', 'CCCCCCKCCCCCCC', '..............'],
      ['........FF....', 'KKKKKK.FFFKKK.', 'KPPPPPKFFFPPPK', 'KPLLLPKFFFLLPK', 'KPPPPPKFFFPPPK', 'KPLLLPKFFPLPPK', 'KPPPPPKFPPPPPK', 'CCCCCCKCCCCCCC', '..............'],
      ['......FF......', 'KKKKKKFFKKKKK.', 'KPPPPPFFPPPPPK', 'KPLLLPFFPLLLPK', 'KPPPPPFFPPPPPK', 'KPLLLPFFPLLPPK', 'KPPPPPFKPPPPPK', 'CCCCCCKCCCCCCC', '..............'],
      ['....FF........', 'KKKFFF.KKKKKK.', 'KPPFFFKPPPPPPK', 'KPLFFFKPLLLLPK', 'KPPFFFKPPPPPPK', 'KPLFFPKPLLLPPK', 'KPPFPPKPPPPPPK', 'CCCCCCKCCCCCCC', '..............'],
    ],
  },
  /** Video Creator: films the village with a camera; the record light blinks. */
  videoCreator: {
    held: true,
    width: 12,
    height: 9,
    dx: 0,
    dy: -8,
    rate: 2,
    loop: [0, 1, 2, 1],
    colors: { K: INK, B: 0x34343c, G: 0x5a5a66, L: 0x7fc7e8, W: 0xfaf6ea, R: 0xe0413a, r: 0x5a2a2a },
    frames: [
      ['..KKKK......', '.KBBBBKKKKK.', 'KBBGGBBBBBBK', 'KBGLLGBBBRBK', 'KBGLWGBBBBBK', 'KBGLLGBBBBBK', 'KBBGGBBBBBBK', '.KKKKKKKKKK.', '...KK..KK...'],
      ['..KKKK......', '.KBBBBKKKKK.', 'KBBGGBBBBBBK', 'KBGLLGBBBrBK', 'KBGLLGBBBBBK', 'KBGWLGBBBBBK', 'KBBGGBBBBBBK', '.KKKKKKKKKK.', '...KK..KK...'],
      ['..KKKK......', '.KBBBBKKKKK.', 'KBBGGBBBBBBK', 'KBGWLGBBBRBK', 'KBGLLGBBBBBK', 'KBGLLGBBBBBK', 'KBBGGBBBBBBK', '.KKKKKKKKKK.', '...KK..KK...'],
    ],
  },
} as const satisfies Record<string, RoleProp>;

export type RolePropId = keyof typeof ROLE_PROPS;

export const rolePropPainter = (id: RolePropId): Painter => {
  const p = ROLE_PROPS[id];
  return sheet(p.frames, p.colors, p.width, p.height);
};
