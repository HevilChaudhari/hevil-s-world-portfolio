/**
 * Villager spritesheet geometry (painted by assets/placeholders/villager.ts):
 * 22x36 frames; the feet (with their outline) end at row 34 in every frame,
 * so the ground line is VILLAGER_FEET_ROW = 35. Eight facings in FACINGS
 * order, six frames each: idle, idle breathing, walk 1-4.
 */
export const VILLAGER_FRAME = { width: 22, height: 36 } as const;
export const VILLAGER_FEET_ROW = 35;
export const VILLAGER_FRAMES_PER_FACING = 6;
/** After the 8 facings: two sitting frames (facing down, breathing), for benches. */
export const VILLAGER_SIT_FRAMES = [48, 49] as const;

/** Ambient villager tuning (px/s, ms). */
export const AMBIENT_TUNING = {
  /** A walker waits while the player stands this close in front of it. */
  yieldDistance: 18,
  /** Walk animation speed for adults / running kids. */
  walkFrameRate: 7,
  runFrameRate: 12,
  /** Fishing: a bite every 5-11 s, shown for 0.7 s. */
  biteEveryMs: [5000, 11000],
  biteMs: 700,
} as const;
