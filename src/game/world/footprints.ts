/**
 * Sizes and solid footprints of everything that stands in the top-down village.
 * Shared by the scene (sprites + collision), the map generator script and the
 * map tests, so it has no imports. Replacement art must keep these sizes.
 *
 * Every sprite is anchored bottom-centre at its map position. A solid footprint
 * is a box centred horizontally on that point, rising `h` px from the bottom.
 */
export interface SolidBox {
  w: number;
  h: number;
}

export interface BuildingSize {
  width: number;
  height: number;
  /** Collision box (the walls); the roof above it can be walked behind. */
  solid: SolidBox;
  /** Painted door size (its bottom sits on the 2 px step at the sprite's bottom): the prompt goes above it, the entry/exit cutscenes open it. */
  doorHeight: number;
  doorWidth: number;
}

/** Portfolio buildings, keyed by BuildingId (checked in world/worldArt.ts). Door at bottom centre. */
export const BUILDING_SIZES = {
  'my-home': { width: 64, height: 64, solid: { w: 58, h: 40 }, doorHeight: 18, doorWidth: 12 },
  'projects-workshop': { width: 80, height: 64, solid: { w: 74, h: 40 }, doorHeight: 20, doorWidth: 18 },
  'developers-forge': { width: 72, height: 64, solid: { w: 66, h: 40 }, doorHeight: 18, doorWidth: 12 },
  'testing-lab': { width: 80, height: 72, solid: { w: 74, h: 44 }, doorHeight: 18, doorWidth: 12 },
  'knowledge-library': { width: 80, height: 80, solid: { w: 74, h: 48 }, doorHeight: 22, doorWidth: 14 },
  'vlog-house': { width: 64, height: 64, solid: { w: 58, h: 40 }, doorHeight: 18, doorWidth: 12 },
  castle: { width: 176, height: 128, solid: { w: 168, h: 84 }, doorHeight: 28, doorWidth: 23 },
} as const satisfies Record<string, BuildingSize>;

export type PropType =
  | 'oak'
  | 'pine'
  | 'apple'
  | 'bush'
  | 'rock'
  | 'stump'
  | 'fountain'
  | 'well'
  | 'bench'
  | 'lamp'
  | 'stall'
  | 'crate'
  | 'barrel'
  | 'hay'
  | 'scarecrow'
  | 'beehive'
  | 'waterwheel'
  | 'cottage';

export interface PropSize {
  width: number;
  height: number;
  solid: SolidBox | null;
  /** May stand in water (the generator allows it over water tiles). */
  inWater?: boolean;
}

export const PROP_SIZES: Record<PropType, PropSize> = {
  oak: { width: 32, height: 40, solid: { w: 10, h: 6 } },
  pine: { width: 24, height: 40, solid: { w: 8, h: 6 } },
  apple: { width: 32, height: 38, solid: { w: 10, h: 6 } },
  bush: { width: 18, height: 14, solid: { w: 14, h: 6 } },
  rock: { width: 14, height: 10, solid: { w: 12, h: 6 } },
  stump: { width: 14, height: 10, solid: { w: 10, h: 5 } },
  fountain: { width: 48, height: 40, solid: { w: 44, h: 22 } },
  well: { width: 24, height: 30, solid: { w: 20, h: 10 } },
  bench: { width: 24, height: 14, solid: { w: 22, h: 6 } },
  lamp: { width: 8, height: 28, solid: { w: 4, h: 3 } },
  stall: { width: 40, height: 34, solid: { w: 38, h: 12 } },
  crate: { width: 16, height: 16, solid: { w: 14, h: 8 } },
  barrel: { width: 12, height: 16, solid: { w: 10, h: 6 } },
  hay: { width: 16, height: 12, solid: { w: 14, h: 6 } },
  scarecrow: { width: 16, height: 26, solid: { w: 4, h: 3 } },
  beehive: { width: 12, height: 14, solid: { w: 10, h: 5 } },
  waterwheel: { width: 32, height: 32, solid: null, inWater: true },
  cottage: { width: 48, height: 48, solid: { w: 44, h: 30 } },
};

/** Signposts (interactable kind "sign"). */
export const SIGNPOST_SIZE: PropSize = { width: 18, height: 22, solid: { w: 6, h: 4 } };
/** Villagers block the player with a small box at their feet. */
export const NPC_SOLID: SolidBox = { w: 10, h: 6 };

/** Solid box as a world rectangle for an object anchored bottom-centre at (x, y). */
export function solidRect(x: number, y: number, box: SolidBox): { x: number; y: number; w: number; h: number } {
  return { x: x - box.w / 2, y: y - box.h, w: box.w, h: box.h };
}
