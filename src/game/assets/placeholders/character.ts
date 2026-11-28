import type Phaser from 'phaser';
import { px } from './types';

/**
 * Shared 16x24 side-view character painter used by the player and every NPC.
 * Characters face right; the game mirrors them to face left.
 */
export const CHARACTER_FRAME = { width: 16, height: 24 } as const;

export interface CharacterLook {
  hair: number;
  skin: number;
  skinShade: number;
  shirt: number;
  shirtDark: number;
  pants: number;
  pantsDark: number;
  boots: number;
  eye: number;
  /** Optional neckwear accent (the player's scarf). */
  scarf?: number;
  hat?: { style: 'straw' | 'cap'; color: number; band?: number };
  bun?: boolean;
  glasses?: boolean;
  beard?: number;
  apron?: number;
  headphones?: number;
  /** Shirt extends into a coat/robe covering the upper legs. */
  longCoat?: boolean;
}

export interface Pose {
  /** Upper body shifts down by this many pixels (breathing / step bob). */
  bob: 0 | 1;
  backLegX: number;
  frontLegX: number;
  backLegLen: number;
  frontLegLen: number;
  /** Horizontal arm swing offset. */
  armDX: number;
  armUp?: boolean;
}

export const IDLE_POSES: readonly Pose[] = [
  { bob: 0, backLegX: 6, frontLegX: 8, backLegLen: 4, frontLegLen: 4, armDX: 0 },
  { bob: 1, backLegX: 6, frontLegX: 8, backLegLen: 4, frontLegLen: 4, armDX: 0 },
];

export function drawCharacter(g: Phaser.GameObjects.Graphics, ox: number, look: CharacterLook, p: Pose): void {
  const b = p.bob;

  // Legs + boots (drawn first; they don't bob)
  px(g, look.pantsDark, ox + p.backLegX, 18, 2, p.backLegLen);
  px(g, look.boots, ox + p.backLegX, 18 + p.backLegLen, 3, 2);

  // Torso and belt
  px(g, look.shirt, ox + 5, 11 + b, 6, 7 - b);
  px(g, look.shirtDark, ox + 5, 11 + b, 1, 7 - b);
  px(g, look.pants, ox + 5, 17, 6, 1);

  px(g, look.pants, ox + p.frontLegX, 18, 2, p.frontLegLen);
  px(g, look.boots, ox + p.frontLegX, 18 + p.frontLegLen, 3, 2);

  if (look.longCoat) {
    px(g, look.shirt, ox + 5, 17, 6, 3);
    px(g, look.shirtDark, ox + 5, 17, 1, 3);
  }
  if (look.apron !== undefined) px(g, look.apron, ox + 7, 13 + b, 4, 6 - b);
  if (look.scarf !== undefined) {
    px(g, look.scarf, ox + 5, 11 + b, 6, 1);
    px(g, look.scarf, ox + 4, 12 + b, 1, 2);
  }

  // Head
  px(g, look.skin, ox + 5, 4 + b, 6, 7);
  px(g, look.hair, ox + 4, 2 + b, 7, 3);
  px(g, look.hair, ox + 4, 5 + b, 2, 4);
  px(g, look.hair, ox + 10, 4 + b, 1, 1);
  px(g, look.skinShade, ox + 6, 7 + b);
  px(g, look.eye, ox + 9, 7 + b, 1, 2);

  if (look.bun) px(g, look.hair, ox + 2, 2 + b, 3, 3);
  if (look.beard !== undefined) {
    px(g, look.beard, ox + 6, 9 + b, 5, 2);
    px(g, look.beard, ox + 7, 11 + b, 3, 1);
  }
  if (look.glasses) {
    px(g, look.eye, ox + 8, 6 + b, 3, 1);
    px(g, 0xa7d8f0, ox + 10, 7 + b, 1, 1);
  }
  if (look.hat?.style === 'straw') {
    px(g, look.hat.color, ox + 2, 3 + b, 12, 1);
    px(g, look.hat.color, ox + 5, 0 + b, 6, 3);
    if (look.hat.band !== undefined) px(g, look.hat.band, ox + 5, 2 + b, 6, 1);
  } else if (look.hat?.style === 'cap') {
    px(g, look.hat.color, ox + 4, 1 + b, 7, 2);
    px(g, look.hat.color, ox + 10, 3 + b, 3, 1);
  }
  if (look.headphones !== undefined) {
    px(g, look.headphones, ox + 5, 1 + b, 6, 1);
    px(g, look.headphones, ox + 5, 5 + b, 2, 3);
  }

  // Front arm + hand
  const armX = ox + 7 + p.armDX;
  const armTop = (p.armUp ? 9 : 12) + b;
  px(g, look.shirtDark, armX, armTop, 2, 4);
  px(g, look.skin, armX, p.armUp ? armTop - 1 : armTop + 4, 2, 1);
}


/** Pose for front / back / three-quarter views. */
export interface FacingPose {
  /** Upper body drops by this many pixels (step bounce / breathing). */
  bob: 0 | 1;
  /** Leg lengths in px (4 = planted; shorter = foot lifted mid-step). */
  leftLeg: number;
  rightLeg: number;
  /** Arm swing: 1 = left arm back (raised) and right arm forward (lowered); -1 the opposite. */
  swing: -1 | 0 | 1;
}

export const FRONT_IDLE: readonly FacingPose[] = [
  { bob: 0, leftLeg: 4, rightLeg: 4, swing: 0 },
  { bob: 1, leftLeg: 4, rightLeg: 4, swing: 0 },
];

/** Walk cycle: step, pass, step with the other foot, pass. */
export const FRONT_WALK: readonly FacingPose[] = [
  { bob: 0, leftLeg: 4, rightLeg: 2, swing: 1 },
  { bob: 1, leftLeg: 4, rightLeg: 3, swing: 0 },
  { bob: 0, leftLeg: 2, rightLeg: 4, swing: -1 },
  { bob: 1, leftLeg: 3, rightLeg: 4, swing: 0 },
];

type View = 'front' | 'back';
type G = Phaser.GameObjects.Graphics;

/** Soft round shadow under the feet (drawn first, under the boots). */
export function drawFootShadow(g: G, ox: number): void {
  g.fillStyle(0x000000, 0.2);
  g.fillRect(ox + 4, 22, 8, 2);
  g.fillRect(ox + 3, 23, 10, 1);
}

/**
 * Legs, torso and arms for front / back views. `turn` = three-quarter view
 * turned to the right (diagonal facings); left diagonals are drawn mirrored.
 */
function body(g: G, ox: number, look: CharacterLook, p: FacingPose, view: View, turn: boolean): void {
  const b = p.bob;
  const legs: [x: number, len: number][] = turn
    ? [
        [6, p.leftLeg],
        [9, p.rightLeg],
      ]
    : [
        [5, p.leftLeg],
        [9, p.rightLeg],
      ];
  for (const [baseX, len] of legs) {
    // On diagonals the lifted foot also swings sideways, toward the walking direction.
    const x = baseX + (turn && len < 4 ? 1 : 0);
    px(g, look.pants, ox + x, 18, 2, len);
    px(g, look.pantsDark, ox + x, 18, 1, len);
    px(g, look.boots, ox + x - (x <= 6 ? 1 : 0), 18 + len, 3, 2);
    if (len < 4) px(g, look.pantsDark, ox + x, 18 + len - 1, 2, 1); // knee shading on the lifted leg
  }

  // Torso: on three-quarter views the far side is in shade.
  px(g, look.shirt, ox + 4, 11 + b, 8, 7 - b);
  px(g, look.shirtDark, ox + 4, 11 + b, turn ? 2 : 1, 7 - b);
  if (!turn) px(g, look.shirtDark, ox + 11, 11 + b, 1, 7 - b);
  px(g, look.pants, ox + 4, 17, 8, 1);
  if (look.longCoat) {
    px(g, look.shirt, ox + 4, 17, 8, 3);
    px(g, look.shirtDark, ox + 4, 19, 8, 1);
  }
  if (look.apron !== undefined) {
    if (view === 'back') {
      px(g, look.apron, ox + 5, 13 + b, 1, 4);
      px(g, look.apron, ox + 10, 13 + b, 1, 4);
    } else {
      px(g, look.apron, ox + (turn ? 6 : 5), 13 + b, 6, 6 - b);
    }
  }
  if (look.scarf !== undefined) {
    px(g, look.scarf, ox + 4, 11 + b, 8, 1);
    if (view === 'front') px(g, look.scarf, ox + (turn ? 10 : 9), 12 + b, 2, 3);
  }

  // Arms swing opposite to each other: the arm going back is raised, the one coming forward lowered.
  const arm = (x: number, swing: number) => {
    const top = 12 + b - (swing > 0 ? 1 : 0);
    const len = 4 + (swing < 0 ? 1 : 0);
    px(g, look.shirtDark, ox + x, top, 1, len);
    px(g, look.skin, ox + x, top + len, 1, 1);
  };
  if (!turn) arm(3, p.swing);
  arm(12, -p.swing);
  if (turn) px(g, look.shirtDark, ox + 4, 13 + b - (p.swing > 0 ? 1 : 0), 1, 3); // far arm, half hidden
}

function hat(g: G, ox: number, look: CharacterLook, b: number, view: View, turn: boolean): void {
  if (look.hat?.style === 'straw') {
    px(g, look.hat.color, ox + 1, 3 + b, 14, 2);
    px(g, look.hat.color, ox + 4, 0 + b, 8, 3);
    if (look.hat.band !== undefined) px(g, look.hat.band, ox + 4, 2 + b, 8, 1);
  } else if (look.hat?.style === 'cap') {
    px(g, look.hat.color, ox + 4, 1 + b, 8, 3);
    if (view === 'front') px(g, look.hat.color, ox + (turn ? 7 : 5), 4 + b, 6, 1);
  }
}

function headphones(g: G, ox: number, color: number, b: number, view: View, turn: boolean): void {
  px(g, color, ox + 4, 1 + b, 8, 1);
  // Three-quarter views show one ear cup: the left one facing the viewer, the right one from behind.
  const showLeft = !turn || view === 'front';
  const showRight = !turn || view === 'back';
  if (showLeft) px(g, color, ox + 3, 6 + b, 2, 3);
  if (showRight) px(g, color, ox + 11, 6 + b, 2, 3);
}

/** Facing the viewer (walking down the screen); `turn` = three-quarter view to the right. */
export function drawCharacterFront(g: G, ox: number, look: CharacterLook, p: FacingPose, turn = false): void {
  const b = p.bob;
  body(g, ox, look, p, 'front', turn);
  px(g, look.skin, ox + 5, 4 + b, 6, 7);
  px(g, look.skinShade, ox + 5, 10 + b, 6, 1);
  px(g, look.hair, ox + 4, 2 + b, 8, 3);
  if (turn) {
    // Back of the head on the left, face turned right.
    px(g, look.hair, ox + 4, 5 + b, 2, 4);
    px(g, look.hair, ox + 11, 5 + b, 1, 1);
    px(g, look.hair, ox + 7, 5 + b, 2, 1);
    px(g, look.skinShade, ox + 6, 7 + b, 1, 2); // ear
    px(g, look.eye, ox + 8, 7 + b, 1, 2);
    px(g, look.eye, ox + 10, 7 + b, 1, 2);
    px(g, look.skinShade, ox + 9, 9 + b, 2, 1);
  } else {
    px(g, look.hair, ox + 4, 5 + b, 1, 3);
    px(g, look.hair, ox + 11, 5 + b, 1, 3);
    px(g, look.hair, ox + 6, 5 + b, 2, 1);
    px(g, look.eye, ox + 6, 7 + b, 1, 2);
    px(g, look.eye, ox + 9, 7 + b, 1, 2);
    px(g, look.skinShade, ox + 7, 9 + b, 2, 1);
  }
  if (look.bun) px(g, look.hair, ox + (turn ? 4 : 6), 1 + b, turn ? 3 : 4, turn ? 2 : 1);
  if (look.beard !== undefined) {
    px(g, look.beard, ox + (turn ? 6 : 5), 9 + b, turn ? 5 : 6, 2);
    px(g, look.beard, ox + (turn ? 7 : 6), 11 + b, 4, 1);
  }
  if (look.glasses) {
    const [a, c] = turn ? [7, 10] : [5, 8];
    px(g, look.eye, ox + a, 7 + b, 3, 1);
    px(g, look.eye, ox + c, 7 + b, turn ? 2 : 3, 1);
    px(g, 0xa7d8f0, ox + a + 1, 8 + b, 1, 1);
    if (!turn) px(g, 0xa7d8f0, ox + c + 1, 8 + b, 1, 1);
  }
  hat(g, ox, look, b, 'front', turn);
  if (look.headphones !== undefined) headphones(g, ox, look.headphones, b, 'front', turn);
}

/** Facing away (walking up the screen); `turn` = three-quarter view to the right. */
export function drawCharacterBack(g: G, ox: number, look: CharacterLook, p: FacingPose, turn = false): void {
  const b = p.bob;
  body(g, ox, look, p, 'back', turn);
  px(g, look.skin, ox + 5, 9 + b, 6, 2); // neck
  px(g, look.hair, ox + 4, 2 + b, 8, 8);
  px(g, look.skinShade, ox + 4, 9 + b, 8, 1);
  if (turn) {
    // Cheek and ear visible on the right.
    px(g, look.skin, ox + 11, 5 + b, 1, 4);
    px(g, look.skinShade, ox + 10, 6 + b, 1, 2);
  }
  if (look.bun) px(g, look.hair, ox + 6, 0 + b, 4, 3);
  hat(g, ox, look, b, 'back', turn);
  if (look.headphones !== undefined) headphones(g, ox, look.headphones, b, 'back', turn);
}
