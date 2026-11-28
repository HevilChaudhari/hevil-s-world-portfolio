/**
 * Top-down player tuning. Speeds in px/s, accelerations in px/s².
 * Diagonal movement is normalised, so it is never faster than straight lines.
 */
export const PLAYER_MOVEMENT = {
  walkSpeed: 84,
  /** How quickly the player reaches walking speed... */
  acceleration: 900,
  /** ...and stops once the keys are released. */
  deceleration: 1300,
} as const;

/**
 * Distance (px) covered by one full walk cycle (4 frames = 2 steps). The walk
 * animation's frame rate is derived from it so the feet plant instead of
 * sliding: about 14 px per step for a 33 px tall character.
 */
export const PLAYER_WALK_CYCLE_PX = 28;
/** Walk frame rate at full walking speed (frames per second). */
export const PLAYER_WALK_FPS = (4 * PLAYER_MOVEMENT.walkSpeed) / PLAYER_WALK_CYCLE_PX;

/**
 * Player spritesheet geometry (public/assets/characters/player.png, built from
 * art/reference/adventurer-8dir-sheet.png in the palette of
 * art/reference/adventurer-sheet.png). Frames are 20x36 and the character is
 * 33 px tall; the feet end at row 34 in every frame, with a soft shadow just
 * below. Eight facings in FACINGS order, six frames each: idle, idle breathing,
 * walk 1-4. Each facing uses one shared head in all its frames.
 */
export const PLAYER_FRAME = { width: 20, height: 36 } as const;
export const PLAYER_FEET_ROW = 34;

/**
 * Collision box: just the feet, so the player can stand in front of tall
 * things and walk behind roofs and tree tops.
 */
export const PLAYER_BODY = { width: 10, height: 6, offsetX: (PLAYER_FRAME.width - 10) / 2, offsetY: PLAYER_FEET_ROW - 6 } as const;
