import type Phaser from 'phaser';
import { VILLAGER_FEET_ROW, VILLAGER_FRAME, VILLAGER_FRAMES_PER_FACING } from '../../config/villagerConfig';
import { FACINGS, type Facing } from '../../entities/facing';
import type { Painter } from './types';

/**
 * VILLAGER SPRITESHEETS ("paper doll" painter)
 * --------------------------------------------
 * One painter for every villager, drawn at the player's scale and style: big
 * head, 1 px dark outline (computed, so it is always clean), light from the
 * top left. A look combines a build (adult / kid), hair, hat, outfit and
 * accessories. Each sheet has the player's layout: 8 facings in FACINGS order,
 * VILLAGER_FRAMES_PER_FACING frames each (idle, idle breathing, walk 1-4),
 * VILLAGER_FRAME-sized, standing on VILLAGER_FEET_ROW.
 *
 * The head is drawn by the same code in every frame of a facing and only moves
 * as a whole (the 1 px step / breathing bob), so faces never change shape.
 */
export { VILLAGER_FEET_ROW, VILLAGER_FRAME, VILLAGER_FRAMES_PER_FACING };

const OUTLINE = 0x2b1d24;
const EYE = 0x2b1d24;
const GLINT = 0xfff8ee;
const BLUSH = 0xf09a86;

export type HairStyle = 'short' | 'messy' | 'long' | 'bun' | 'ponytail' | 'bald';
export type HatStyle = 'straw' | 'cap' | 'beanie' | 'bucket';

export interface VillagerLook {
  build: 'adult' | 'kid';
  skin: number;
  hair: number;
  hairStyle: HairStyle;
  /** Shirt / jacket / dress colour. */
  top: number;
  /** jacket = open over `inner`; dress = skirt to the knees; robe = long coat to the boots; tank = sleeveless. */
  topStyle: 'shirt' | 'jacket' | 'dress' | 'robe' | 'tank';
  /** Broad chest and thick arms. */
  muscular?: boolean;
  /** Sweatband across the forehead. */
  headband?: number;
  inner?: number;
  bottom: number;
  bottomStyle: 'pants' | 'shorts';
  shoes: number;
  hat?: { style: HatStyle; color: number; band?: number };
  beard?: number;
  glasses?: boolean;
  blush?: boolean;
  apron?: number;
  scarf?: number;
  backpack?: number;
  headphones?: number;
}

// ---- colour helpers ---------------------------------------------------------------

const channel = (c: number, s: number) => (c >> s) & 255;
const rgb = (r: number, g: number, b: number) => (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
/** Darker version of c (f < 1). */
export const shade = (c: number, f = 0.74) => rgb(channel(c, 16) * f, channel(c, 8) * f, channel(c, 0) * f);
/** Lighter version of c (towards white by f). */
export const lighten = (c: number, f = 0.28) => rgb(...([16, 8, 0].map((s) => channel(c, s) + (255 - channel(c, s)) * f) as [number, number, number]));

// ---- geometry ---------------------------------------------------------------------

interface Geo {
  hairTop: number;
  faceTop: number;
  faceBot: number;
  chin: number;
  headL: number;
  headR: number;
  eyeY: number;
  eyeL: number;
  eyeR: number;
  mouthY: number;
  torsoTop: number;
  torsoBot: number;
  torsoL: number;
  torsoR: number;
  armLen: number;
  legTop: number;
  bootTop: number;
  feet: number;
  legL: number;
  legR: number;
  legW: number;
}

const ADULT: Geo = { hairTop: 4, faceTop: 9, faceBot: 16, chin: 17, headL: 5, headR: 16, eyeY: 12, eyeL: 8, eyeR: 12, mouthY: 15, torsoTop: 18, torsoBot: 25, torsoL: 6, torsoR: 15, armLen: 6, legTop: 26, bootTop: 31, feet: 33, legL: 7, legR: 12, legW: 3 };
const KID: Geo = { hairTop: 11, faceTop: 15, faceBot: 20, chin: 21, headL: 6, headR: 15, eyeY: 17, eyeL: 8, eyeR: 12, mouthY: 19, torsoTop: 22, torsoBot: 27, torsoL: 7, torsoR: 14, armLen: 4, legTop: 28, bootTop: 31, feet: 33, legL: 8, legR: 12, legW: 2 };
const CENTER = 10; // the frame's centre lies between columns 10 and 11

// ---- pixel grid -------------------------------------------------------------------

/** Pixel grid with a computed 1 px outline (also used by the animal painters). */
export class Grid {
  readonly px: (number | null)[];
  constructor(
    readonly w: number = VILLAGER_FRAME.width,
    readonly h: number = VILLAGER_FRAME.height,
  ) {
    this.px = new Array<number | null>(w * h).fill(null);
  }
  get(x: number, y: number): number | null {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.px[y * this.w + x] : null;
  }
  set(x: number, y: number, c: number | null | undefined): void {
    if (c === null || c === undefined) return;
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
  }
  rect(x: number, y: number, w: number, h: number, c: number | null | undefined): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  /** Horizontal span from x0 to x1 inclusive. */
  span(x0: number, x1: number, y: number, c: number | null | undefined): void {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.set(x, y, c);
  }
  /** Adds a 1 px outline around everything drawn (4-neighbourhood). */
  outline(): void {
    const add: number[] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y) !== null) continue;
        if (this.get(x - 1, y) !== null || this.get(x + 1, y) !== null || this.get(x, y - 1) !== null || this.get(x, y + 1) !== null) add.push(y * this.w + x);
      }
    for (const i of add) this.px[i] = OUTLINE;
  }
  mirrored(): Grid {
    const m = new Grid(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) m.px[y * this.w + (this.w - 1 - x)] = this.px[y * this.w + x];
    return m;
  }
}

// ---- poses ------------------------------------------------------------------------

interface Pose {
  /** Upper body (head, torso, arms) 1 px lower: breathing / weight on a step. */
  bob: 0 | 1;
  /** Front/back views: which leg is lifted (stepping back). */
  lift?: 'L' | 'R';
  /** Arm swing: +1 = screen-left arm forward (lower), screen-right arm back. */
  swing?: -1 | 0 | 1;
  /** Side views: +1 = near leg forward, far leg back. */
  stride?: -1 | 0 | 1;
  /** Side walk, passing step: the far foot is lifted. */
  passing?: boolean;
}

const FRONT_POSES: readonly Pose[] = [
  { bob: 0 },
  { bob: 1 },
  { bob: 1, lift: 'R', swing: 1 },
  { bob: 0 },
  { bob: 1, lift: 'L', swing: -1 },
  { bob: 0 },
];
const SIDE_POSES: readonly Pose[] = [{ bob: 0 }, { bob: 1 }, { bob: 1, stride: 1 }, { bob: 0, passing: true }, { bob: 1, stride: -1 }, { bob: 0, passing: true }];

type View = 'front' | 'back' | 'side' | 'front34' | 'back34';

// ---- body -------------------------------------------------------------------------

interface Colors {
  skin: number;
  skinShade: number;
  hair: number;
  hairShade: number;
  hairLight: number;
  top: number;
  topShade: number;
  topLight: number;
  bottom: number;
  bottomShade: number;
  shoes: number;
  shoesShade: number;
}

function colorsOf(l: VillagerLook): Colors {
  return {
    skin: l.skin,
    skinShade: shade(l.skin, 0.84),
    hair: l.hair,
    hairShade: shade(l.hair, 0.7),
    hairLight: lighten(l.hair, 0.22),
    top: l.top,
    topShade: shade(l.top, 0.75),
    topLight: lighten(l.top, 0.18),
    bottom: l.bottom,
    bottomShade: shade(l.bottom, 0.72),
    shoes: l.shoes,
    shoesShade: shade(l.shoes, 0.7),
  };
}

function legsFrontBack(g: Grid, G: Geo, l: VillagerLook, c: Colors, p: Pose, turn: boolean): void {
  const robe = l.topStyle === 'robe';
  for (const side of ['L', 'R'] as const) {
    const x0 = side === 'L' ? G.legL : G.legR;
    const lift = p.lift === side ? 2 : 0;
    const bottom = G.bootTop - 1 - lift;
    for (let y = G.legTop; y <= bottom; y++) {
      const covered = l.bottomStyle === 'shorts' ? y <= G.legTop + 1 : true;
      const col = covered ? c.bottom : l.topStyle === 'dress' ? c.skin : c.skin;
      g.span(x0, x0 + G.legW - 1, y, robe ? c.bottomShade : col);
      g.set(x0 + G.legW - 1, y, robe ? c.bottomShade : covered ? c.bottomShade : c.skinShade);
    }
    // Boots: one wider than the leg, pointing outwards (or to the right on a three-quarter view).
    const bx = turn ? x0 : side === 'L' ? x0 - 1 : x0;
    for (let y = G.bootTop - lift; y <= G.feet - lift; y++) g.span(bx, bx + G.legW, y, y === G.feet - lift ? c.shoesShade : c.shoes);
  }
}

function legsSide(g: Grid, G: Geo, l: VillagerLook, c: Colors, p: Pose): void {
  const stride = p.stride ?? 0;
  const near = CENTER - 1 + 2 * stride;
  const far = CENTER - 2 - 2 * stride;
  const farLift = p.passing ? 1 : 0;
  const leg = (x: number, color: number, lift: number) => {
    for (let y = G.legTop; y <= G.bootTop - 1 - lift; y++) g.span(x, x + G.legW - 1, y, color);
    for (let y = G.bootTop - lift; y <= G.feet - lift; y++) g.span(x, x + G.legW, y, y === G.feet - lift ? c.shoesShade : c.shoes);
  };
  const legColor = l.bottomStyle === 'shorts' || l.topStyle === 'dress' ? c.skinShade : c.bottomShade;
  leg(far, legColor, farLift);
  leg(near, l.bottomStyle === 'shorts' || l.topStyle === 'dress' ? c.skin : c.bottom, 0);
  if (l.bottomStyle === 'shorts') g.span(CENTER - 3, CENTER + 2, G.legTop, c.bottom);
}

function torso(g: Grid, G: Geo, l: VillagerLook, c: Colors, p: Pose, view: View): void {
  const y0 = G.torsoTop + p.bob;
  const side = view === 'side';
  const bulk = l.muscular ? 1 : 0;
  const L = side ? G.torsoL + 1 : G.torsoL - bulk;
  const R = side ? G.torsoR - 1 + bulk : G.torsoR + bulk;
  const front = view === 'front' || view === 'front34';
  const shift = view === 'front34' ? 1 : 0;

  // Skirt / long coat below the waist.
  if (l.topStyle === 'dress' || l.topStyle === 'robe') {
    const end = l.topStyle === 'robe' ? G.bootTop - 1 : G.legTop + (l.build === 'kid' ? 1 : 2);
    for (let y = G.torsoBot; y <= end; y++) {
      const flare = side ? 0 : y > G.torsoBot + 1 ? 1 : 0;
      g.span(L - flare, R + flare, y, y === end ? c.topShade : c.top);
      g.set(R + flare, y, c.topShade);
    }
    if (l.topStyle === 'robe' && front) g.span(CENTER + shift, CENTER + 1 + shift, G.torsoBot + 1, c.topShade);
  }

  for (let y = y0; y <= G.torsoBot; y++) {
    g.span(L, R, y, c.top);
    g.set(L, y, c.topLight);
    g.set(R, y, c.topShade);
  }
  // Waistband for trousers / shorts.
  if (l.topStyle === 'shirt' || l.topStyle === 'jacket' || l.topStyle === 'tank') g.span(L, R, G.torsoBot, shade(l.bottom, 0.85));
  // Tank top: scooped neckline; a muscular chest gets a pec line.
  if (l.topStyle === 'tank' && front) {
    g.span(CENTER - 1 + shift, CENTER + 2 + shift, y0, c.skin);
    g.span(CENTER + shift, CENTER + 1 + shift, y0 + 1, c.skin);
    if (l.muscular) g.span(L + 2, R - 2, y0 + 3, c.topShade);
  }

  if (l.topStyle === 'jacket' && front && l.inner !== undefined) {
    for (let y = y0; y < G.torsoBot; y++) g.span(CENTER - 1 + shift, CENTER + 2 + shift, y, y === y0 ? shade(l.inner, 0.85) : l.inner);
  }
  if (l.apron !== undefined) {
    if (front) {
      for (let y = y0 + 2; y <= G.legTop + 2; y++) g.span(L + 1 + shift, R - 1 + shift - (view === 'front34' ? 1 : 0), y, y === G.legTop + 2 ? shade(l.apron, 0.8) : l.apron);
      g.set(L + 1 + shift, y0, l.apron);
      g.set(L + 1 + shift, y0 + 1, l.apron);
      g.set(R - 1, y0, l.apron);
      g.set(R - 1, y0 + 1, l.apron);
    } else if (side) {
      for (let y = y0 + 2; y <= G.legTop + 2; y++) g.span(R - 1, R, y, l.apron);
    } else {
      g.span(L, R, y0 + 4, l.apron);
    }
  }
  if (l.backpack !== undefined) {
    const bp = l.backpack;
    if (view === 'back' || view === 'back34') {
      g.rect(L + 1, y0 + 1, R - L - 1, G.torsoBot - y0 - 1, bp);
      g.span(L + 1, R - 1, y0 + 1, lighten(bp, 0.2));
      g.span(L + 1, R - 1, G.torsoBot - 1, shade(bp));
      g.span(CENTER, CENTER + 1, y0 + 3, shade(bp, 0.6));
    } else if (side) {
      g.rect(L - 2, y0 + 1, 2, G.torsoBot - y0 - 1, bp);
      g.set(L - 2, G.torsoBot - 1, shade(bp));
    } else {
      g.set(L + 1, y0, shade(bp));
      g.set(L + 1, y0 + 1, shade(bp));
      g.set(R - 1, y0, shade(bp));
      g.set(R - 1, y0 + 1, shade(bp));
    }
  }
  if (l.scarf !== undefined) {
    g.span(L, R, y0, l.scarf);
    if (front) g.rect(R - 3 + shift, y0 + 1, 2, 2, shade(l.scarf, 0.85));
    if (side) g.rect(L - 1, y0 + 1, 2, 2, shade(l.scarf, 0.85));
  }
}

function arms(g: Grid, G: Geo, l: VillagerLook, c: Colors, p: Pose, view: View): void {
  const y0 = G.torsoTop + p.bob;
  const bare = l.topStyle === 'tank';
  const sleeve = bare ? c.skin : c.topShade;
  const thick = l.muscular ? 1 : 0;
  // Bare arms: a lit bicep on top, shade down the outside.
  const armRow = (x0: number, x1: number, y: number) => {
    g.span(x0, x1, y, sleeve);
    if (bare && y === y0 + 1) g.set(x0 + (x1 > x0 ? 1 : 0), y, lighten(c.skin, 0.25));
    if (bare && x1 > x0) g.set(x1, y, c.skinShade);
  };
  if (view === 'side') {
    const swing = -(p.stride ?? 0);
    const x = CENTER + swing;
    for (let y = y0; y < y0 + G.armLen; y++) armRow(x, x + 1 + thick, y);
    if (!bare) g.span(x, x + 1 + thick, y0, c.top);
    g.span(x + (swing > 0 ? 1 : 0), x + 1 + thick + (swing > 0 ? 1 : 0), y0 + G.armLen, c.skin);
    return;
  }
  const arm = (x0: number, width: number, swing: number) => {
    const len = G.armLen + (swing > 0 ? 1 : swing < 0 ? -1 : 0);
    for (let y = y0; y < y0 + len; y++) armRow(x0, x0 + width - 1, y);
    g.span(x0, x0 + width - 1, y0 + len, bare ? c.skinShade : c.skin);
  };
  const s = p.swing ?? 0;
  const far = view === 'front34' ? 'R' : view === 'back34' ? 'L' : null;
  const w = 2 + thick;
  arm(G.torsoL - 2 - 2 * thick + (far === 'L' ? 1 + thick : 0), far === 'L' ? 1 : w, s);
  arm(G.torsoR + 1 + thick, far === 'R' ? 1 : w, -s);
}

// ---- head -------------------------------------------------------------------------

/** Rounded hair cap from hairTop down to row `bottom`, between headL and headR. */
function cap(g: Grid, G: Geo, b: number, bottom: number, color: number): void {
  g.span(G.headL + 2, G.headR - 2, G.hairTop + b, color);
  g.span(G.headL + 1, G.headR - 1, G.hairTop + 1 + b, color);
  for (let y = G.hairTop + 2; y <= bottom; y++) g.span(G.headL, G.headR, y + b, color);
}

function capShading(g: Grid, G: Geo, c: Colors, b: number, bottom: number): void {
  for (let y = G.hairTop + 2; y <= bottom; y++) g.set(G.headR, y + b, c.hairShade);
  g.span(G.headL + 2, G.headL + 4, G.hairTop + 1 + b, c.hairLight);
  g.set(G.headL + 2, G.hairTop + 2 + b, c.hairLight);
}

function headFront(g: Grid, G: Geo, l: VillagerLook, c: Colors, b: number, turn: boolean): void {
  const t = turn ? 1 : 0;
  const faceL = G.headL + 1 + t;
  const faceR = G.headR - 1 + (turn ? 0 : 0);
  // Face, chin and ears.
  g.rect(faceL, G.faceTop + b, faceR - faceL + 1, G.faceBot - G.faceTop + 1, c.skin);
  g.span(faceL + 1, faceR - 1, G.chin + b, c.skinShade);
  g.set(G.headL + (turn ? 1 : 0), G.eyeY + b, c.skin);
  g.set(G.headL + (turn ? 1 : 0), G.eyeY + 1 + b, c.skinShade);
  if (!turn) {
    g.set(G.headR, G.eyeY + b, c.skin);
    g.set(G.headR, G.eyeY + 1 + b, c.skinShade);
  }
  // Eyes: 2x2 with a glint; on a three-quarter view the far eye is 1 px wide.
  const eye = (x: number, w: number) => {
    g.rect(x, G.eyeY + b, w, 2, EYE);
    if (w === 2) g.set(x, G.eyeY + b, GLINT);
  };
  eye(G.eyeL + t, 2);
  eye(G.eyeR + 2 * t, turn ? 1 : 2);
  if (l.blush) {
    g.set(G.eyeL - 1 + t, G.eyeY + 2 + b, BLUSH);
    g.set(G.eyeR + 2 + t, G.eyeY + 2 + b, BLUSH);
  }
  g.span(CENTER + t, CENTER + 1 + t, G.mouthY + b, c.skinShade);
  if (l.beard !== undefined) {
    const beard = l.beard;
    for (let y = G.mouthY - 1; y <= G.chin; y++) g.span(faceL, faceR, y + b, beard);
    g.span(faceL + 1, faceR - 1, G.chin + 1 + b, beard);
    g.span(CENTER + t, CENTER + 1 + t, G.mouthY + b, shade(beard, 0.6));
    g.span(faceL, faceR, G.chin + 1 + b, shade(beard, 0.85));
  }
  if (l.glasses) {
    g.span(G.eyeL - 1 + t, G.eyeL + 2 + t, G.eyeY - 1 + b, OUTLINE);
    g.span(G.eyeR - 1 + 2 * t, G.eyeR + 2 + t, G.eyeY - 1 + b, OUTLINE);
    g.span(G.eyeL + 2 + t, G.eyeR - 1 + 2 * t, G.eyeY + b, OUTLINE);
  }
  hairFront(g, G, l, c, b, turn);
  if (l.headband !== undefined) g.span(G.headL, G.headR, G.faceTop + b, l.headband);
  hat(g, G, l, b, 'front');
  if (l.headphones !== undefined) {
    g.span(G.headL + 1, G.headR - 1, G.hairTop - 1 + b, l.headphones);
    g.rect(G.headL - 1 + t, G.eyeY - 2 + b, 2, 3, l.headphones);
    if (!turn) g.rect(G.headR, G.eyeY - 2 + b, 2, 3, l.headphones);
  }
}

function hairFront(g: Grid, G: Geo, l: VillagerLook, c: Colors, b: number, turn: boolean): void {
  const H = c.hair;
  if (l.hairStyle === 'bald') {
    cap(g, G, b, G.faceTop - 1, c.skin);
    g.span(G.headL + 3, G.headL + 5, G.hairTop + 1 + b, lighten(c.skin, 0.3));
    for (let y = G.faceTop - 1; y <= G.eyeY - 1; y++) {
      g.span(G.headL, G.headL + 1, y + b, H);
      g.span(G.headR - 1, G.headR, y + b, c.hairShade);
    }
    return;
  }
  cap(g, G, b, G.faceTop, H);
  // Fringe: jagged bangs; on a three-quarter view the hair covers more of the far-left side.
  const fringe = turn ? [G.headL, G.headL + 1, G.headL + 2, CENTER + 1, G.headR] : [G.headL, G.headL + 1, CENTER, CENTER + 1, G.headR - 1, G.headR];
  for (const x of fringe) g.set(x, G.faceTop + 1 + b, H);
  for (let y = G.faceTop + 1; y <= G.eyeY - 1; y++) {
    g.set(G.headL, y + b, H);
    if (turn) g.set(G.headL + 1, y + b, H);
    g.set(G.headR, y + b, c.hairShade);
  }
  capShading(g, G, c, b, G.faceTop);
  g.span(G.headL + 1, G.headR - 1, G.faceTop + b, H);
  if (l.hairStyle === 'messy') {
    for (const [x, y] of [
      [G.headL + 2, G.hairTop - 1],
      [CENTER, G.hairTop - 2],
      [CENTER, G.hairTop - 1],
      [CENTER + 1, G.hairTop - 1],
      [G.headR - 2, G.hairTop - 1],
      [G.headL, G.hairTop + 1],
      [G.headR, G.hairTop + 1],
    ])
      g.set(x, y + b, H);
  }
  if (l.hairStyle === 'long') {
    for (let y = G.faceTop + 1; y <= G.torsoTop + 3; y++) {
      g.span(G.headL - 1 + (turn ? 1 : 0), G.headL, y + b, H);
      if (!turn) g.span(G.headR, G.headR + 1, y + b, c.hairShade);
    }
  }
  if (l.hairStyle === 'bun') {
    g.rect(CENTER - 1, G.hairTop - 3 + b, 4, 3, H);
    g.span(CENTER - 1, CENTER + 2, G.hairTop - 1 + b, c.hairShade);
    g.set(CENTER - 1, G.hairTop - 3 + b, c.hairLight);
  }
  if (l.hairStyle === 'ponytail' && !turn) g.rect(G.headR + 1, G.faceTop + b, 1, 4, c.hairShade);
}

function headBack(g: Grid, G: Geo, l: VillagerLook, c: Colors, b: number, turn: boolean): void {
  // Neck, then the back of the head.
  g.span(CENTER - 1, CENTER + 2, G.chin + b, c.skinShade);
  if (l.hairStyle === 'bald') {
    cap(g, G, b, G.faceTop - 2, c.skin);
    g.span(G.headL + 3, G.headL + 5, G.hairTop + 1 + b, lighten(c.skin, 0.3));
    for (let y = G.faceTop - 1; y <= G.faceBot; y++) g.span(G.headL, G.headR, y + b, y === G.faceBot ? c.hairShade : c.hair);
  } else {
    const right = G.headR;
    cap(g, G, b, G.eyeY - 1, c.hair);
    for (let y = G.eyeY; y <= G.faceBot; y++) g.span(G.headL, right, y + b, c.hair);
    g.span(G.headL + 1, right - 1, G.faceBot + 1 + b, c.hairShade);
    capShading(g, G, c, b, G.faceBot);
    for (let y = G.faceBot - 1; y <= G.faceBot; y++) g.span(G.headL + 1, right, y + b, c.hairShade);
    if (l.hairStyle === 'long') for (let y = G.faceBot; y <= G.torsoTop + 3; y++) g.span(G.headL, G.headR, y + b, y >= G.torsoTop + 2 ? c.hairShade : c.hair);
    if (l.hairStyle === 'ponytail') g.rect(CENTER, G.faceBot + b, 2, G.torsoTop + 3 - G.faceBot, c.hairShade);
    if (l.hairStyle === 'bun') {
      g.rect(CENTER - 1, G.hairTop + 2 + b, 4, 3, c.hairLight);
      g.span(CENTER - 1, CENTER + 2, G.hairTop + 4 + b, c.hairShade);
    }
    if (l.hairStyle === 'messy') {
      g.set(CENTER, G.hairTop - 2 + b, c.hair);
      g.span(CENTER, CENTER + 1, G.hairTop - 1 + b, c.hair);
      g.set(G.headL + 2, G.hairTop - 1 + b, c.hair);
    }
  }
  if (turn && l.hairStyle !== 'long') {
    // Cheek and ear on the right as the head turns that way (drawn over the hair's edge).
    g.rect(G.headR - 1, G.eyeY + b, 2, G.faceBot - G.eyeY, c.skin);
    g.set(G.headR, G.faceBot - 1 + b, c.skinShade);
    g.set(G.headR - 2, G.eyeY + b, c.skinShade);
    g.set(G.headR - 2, G.eyeY + 1 + b, c.skinShade);
  }
  if (l.headband !== undefined) {
    g.span(G.headL, G.headR, G.faceTop + b, l.headband);
    g.rect(CENTER, G.faceTop + 1 + b, 2, 2, shade(l.headband, 0.8)); // knot tails
  }
  hat(g, G, l, b, 'back');
  if (l.headphones !== undefined) {
    g.span(G.headL + 1, G.headR - 1, G.hairTop - 1 + b, l.headphones);
    g.rect(G.headL - 1, G.eyeY - 2 + b, 2, 3, l.headphones);
    g.rect(G.headR, G.eyeY - 2 + b, 2, 3, l.headphones);
  }
}

function headSide(g: Grid, G: Geo, l: VillagerLook, c: Colors, b: number): void {
  const faceL = G.headL + 4;
  g.rect(faceL, G.faceTop + b, G.headR - faceL + 1, G.faceBot - G.faceTop + 1, c.skin);
  g.span(faceL + 1, G.headR - 1, G.chin + b, c.skinShade);
  g.set(G.headR + 1, G.eyeY + 1 + b, c.skin); // nose
  g.set(G.headR, G.mouthY + b, c.skinShade);
  g.rect(G.headR - 1, G.eyeY + b, 1, 2, EYE);
  if (l.blush) g.set(G.headR - 2, G.eyeY + 2 + b, BLUSH);
  if (l.beard !== undefined) {
    for (let y = G.mouthY - 1; y <= G.chin + 1; y++) g.span(faceL + 1, G.headR, y + b, l.beard);
    g.set(G.headR, G.mouthY + b, shade(l.beard, 0.6));
  }
  if (l.glasses) {
    g.span(G.headR - 2, G.headR, G.eyeY - 1 + b, OUTLINE);
    g.span(faceL + 1, G.headR - 3, G.eyeY - 1 + b, OUTLINE);
  }
  if (l.hairStyle === 'bald') {
    cap(g, G, b, G.faceTop - 1, c.skin);
    g.span(G.headL + 3, G.headL + 5, G.hairTop + 1 + b, lighten(c.skin, 0.3));
    for (let y = G.faceTop - 1; y <= G.faceBot - 1; y++) g.span(G.headL, G.headL + 3, y + b, c.hair);
  } else {
    cap(g, G, b, G.faceTop, c.hair);
    for (let y = G.faceTop; y <= G.faceBot - 1; y++) g.span(G.headL, G.headL + 3, y + b, c.hair);
    g.span(G.headL + 1, G.headL + 3, G.faceBot + b, c.hairShade);
    g.set(G.headR - 1, G.faceTop + 1 + b, c.hair);
    g.set(G.headR - 3, G.faceTop + 1 + b, c.hair);
    capShading(g, G, c, b, G.faceTop);
    if (l.hairStyle === 'long') for (let y = G.faceBot; y <= G.torsoTop + 3; y++) g.span(G.headL, G.headL + 3, y + b, y >= G.torsoTop + 2 ? c.hairShade : c.hair);
    if (l.hairStyle === 'ponytail') g.rect(G.headL - 2, G.faceTop + b, 2, 6, c.hairShade);
    if (l.hairStyle === 'bun') g.rect(G.headL - 2, G.hairTop + 2 + b, 3, 3, c.hairLight);
    if (l.hairStyle === 'messy') {
      g.set(CENTER, G.hairTop - 2 + b, c.hair);
      g.span(CENTER - 1, CENTER, G.hairTop - 1 + b, c.hair);
      g.set(G.headL - 1, G.faceTop + b, c.hair);
    }
  }
  // Ear: just in front of the hair.
  g.set(faceL, G.eyeY + b, c.skinShade);
  g.set(faceL, G.eyeY + 1 + b, c.skinShade);
  if (l.headband !== undefined) {
    g.span(G.headL, G.headR, G.faceTop + b, l.headband);
    g.rect(G.headL - 2, G.faceTop + 1 + b, 2, 1, shade(l.headband, 0.8));
  }
  hat(g, G, l, b, 'side');
  if (l.headphones !== undefined) {
    g.span(G.headL + 1, G.headR - 1, G.hairTop - 1 + b, l.headphones);
    g.rect(faceL - 1, G.eyeY - 1 + b, 3, 3, l.headphones);
  }
}

function hat(g: Grid, G: Geo, l: VillagerLook, b: number, view: 'front' | 'back' | 'side'): void {
  if (!l.hat) return;
  const { style, color } = l.hat;
  const dark = shade(color, 0.75);
  const top = G.hairTop + b;
  if (style === 'straw' || style === 'bucket') {
    const brimOut = style === 'straw' ? 3 : 1;
    g.span(G.headL + 1, G.headR - 1, top - 1, color);
    for (let y = top; y <= top + 2; y++) g.span(G.headL + 1, G.headR - 1, y, color);
    g.span(G.headL + 1, G.headR - 1, top + 2, l.hat.band ?? dark);
    g.span(G.headL - brimOut, G.headR + brimOut, top + 3, color);
    g.span(G.headL - brimOut + 1, G.headR + brimOut - 1, top + 4, dark);
    g.span(G.headL + 2, G.headL + 4, top - 1, lighten(color, 0.3));
  } else if (style === 'cap') {
    g.span(G.headL + 1, G.headR - 1, top - 1, color);
    for (let y = top; y <= top + 3; y++) g.span(G.headL, G.headR, y, color);
    g.span(G.headL + 2, G.headL + 3, top, lighten(color, 0.3));
    if (view === 'front') g.span(CENTER - 3, CENTER + 4, top + 4, dark);
    if (view === 'side') g.span(G.headR - 1, G.headR + 3, top + 3, dark);
    if (view === 'back') g.span(CENTER - 1, CENTER + 2, top + 3, dark);
  } else {
    // beanie
    g.span(G.headL + 2, G.headR - 2, top - 2, color);
    g.span(G.headL + 1, G.headR - 1, top - 1, color);
    for (let y = top; y <= top + 3; y++) g.span(G.headL, G.headR, y, color);
    g.span(G.headL, G.headR, top + 4, lighten(color, 0.25));
    g.rect(CENTER, top - 4, 2, 2, lighten(color, 0.45));
    for (let y = top - 1; y <= top + 3; y++) g.set(G.headR, y, dark);
  }
}

// ---- frames -----------------------------------------------------------------------

function drawFrame(l: VillagerLook, facing: Facing, p: Pose): Grid {
  const G = l.build === 'kid' ? KID : ADULT;
  const c = colorsOf(l);
  const base: 'down' | 'up' | 'right' | 'down-right' | 'up-right' =
    facing === 'down' || facing === 'up' ? facing : facing === 'left' || facing === 'right' ? 'right' : facing.startsWith('down') ? 'down-right' : 'up-right';
  const g = new Grid();
  if (base === 'right') {
    legsSide(g, G, l, c, p);
    torso(g, G, l, c, p, 'side');
    headSide(g, G, l, c, p.bob);
    arms(g, G, l, c, p, 'side');
  } else {
    const view: View = base === 'down' ? 'front' : base === 'up' ? 'back' : base === 'down-right' ? 'front34' : 'back34';
    legsFrontBack(g, G, l, c, p, view === 'front34');
    torso(g, G, l, c, p, view);
    arms(g, G, l, c, p, view);
    if (view === 'front' || view === 'front34') headFront(g, G, l, c, p.bob, view === 'front34');
    else headBack(g, G, l, c, p.bob, view === 'back34');
  }
  g.outline();
  const mirror = facing === 'left' || facing === 'down-left' || facing === 'up-left';
  return mirror ? g.mirrored() : g;
}

/**
 * Sitting (facing down): the standing frame with the thighs folded away, so
 * everything above the knees drops by `fold` px while the feet stay on the
 * ground row. The face is the standing face, just lower.
 */
function sitting(g: Grid, G: Geo, fold: number): Grid {
  const s = new Grid(g.w, g.h);
  const cut = G.legTop + 1; // first leg row that is folded away
  for (let y = 0; y < g.h; y++) {
    let from: number;
    if (y >= cut + fold) from = y;
    else if (y >= fold) from = y - fold;
    else continue;
    for (let x = 0; x < g.w; x++) s.px[y * g.w + x] = g.px[from * g.w + x];
  }
  return s;
}

/** All frames of a villager, in sheet order (pure; used by the painter and tests). */
export function villagerFrames(look: VillagerLook): Grid[] {
  const frames = FACINGS.flatMap((facing) => {
    const side = facing === 'left' || facing === 'right';
    return (side ? SIDE_POSES : FRONT_POSES).map((pose) => drawFrame(look, facing, pose));
  });
  const G = look.build === 'kid' ? KID : ADULT;
  const fold = look.build === 'kid' ? 2 : 3;
  return [...frames, sitting(frames[0], G, fold), sitting(frames[1], G, fold)];
}

/** Painter for a villager's spritesheet. */
export function villagerPainter(look: VillagerLook): Painter {
  return (g: Phaser.GameObjects.Graphics) => {
    const { width: fw, height: fh } = VILLAGER_FRAME;
    const frames = villagerFrames(look);
    const kid = look.build === 'kid';
    frames.forEach((grid, f) => {
      const ox = f * fw;
      // Soft shadow under the feet.
      g.fillStyle(0x000000, 0.22);
      g.fillRect(ox + (kid ? 6 : 5), VILLAGER_FEET_ROW - 1, kid ? 10 : 12, 1);
      g.fillRect(ox + (kid ? 7 : 6), VILLAGER_FEET_ROW, kid ? 8 : 10, 1);
      // Sprite, as horizontal runs of one colour.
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
    return { width: frames.length * fw, height: fh, frameWidth: fw, frameHeight: fh };
  };
}
