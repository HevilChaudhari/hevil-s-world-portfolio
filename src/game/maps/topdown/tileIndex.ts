/**
 * Tile ids of the top-down village tileset (0-based, as in Tiled's tileset;
 * Tiled's gid = id + firstgid). The tileset texture is TILESET_COLUMNS tiles
 * wide; ids run left to right, top to bottom. A real tileset PNG must keep this
 * layout. No imports: the map generator script (Node) shares this file.
 *
 * Autotiles: 16 consecutive ids per terrain, id = base + mask, where the mask
 * says which neighbours are the SAME terrain: N = 1, E = 2, S = 4, W = 8.
 */
export const TILE_SIZE_PX = 16;
export const TILESET_COLUMNS = 16;
export const TILESET_ROWS = 6;

export const NEIGHBOUR = { N: 1, E: 2, S: 4, W: 8 } as const;

export const TILE = {
  // Row 0: plain ground and small details
  grass: [0, 1, 2, 3] as const,
  soil: 4,
  sand: 5,
  bridgeLeft: 6,
  bridgeMid: 7,
  bridgeRight: 8,
  jetty: 9,
  flowerRed: 10,
  flowerYellow: 11,
  flowerWhite: 12,
  tuft: 13,
  tuftTall: 14,
  pebbles: 15,
  // Rows 1-4: autotiles (base + mask)
  path: 16,
  water: 32,
  /** Second water frame, swapped with `water` to animate ripples. */
  waterAlt: 48,
  forest: 64,
  // Row 5: crops, water plants, fences
  cabbage: 80,
  carrot: 81,
  wheat: 82,
  sprout: 83,
  lily: 84,
  reeds: 85,
  mushroom: 86,
  fenceH: 87,
  fenceV: 88,
  fencePost: 89,
  /**
   * Inner bank corners, drawn on the details layer over a water tile whose two
   * neighbours are water but the diagonal between them is land: NE, NW, SE, SW.
   */
  waterCornerNE: 90,
  waterCornerNW: 91,
  waterCornerSE: 92,
  waterCornerSW: 93,
} as const;

/** Ids that block movement (the generator writes them as `collides` tile properties). */
export function isSolidTile(id: number): boolean {
  if (id >= TILE.water && id < TILE.forest + 16) return true; // water (both frames) and forest
  return id === TILE.fenceH || id === TILE.fenceV || id === TILE.fencePost;
}

export const TILESET_TILE_COUNT = TILESET_COLUMNS * TILESET_ROWS;
