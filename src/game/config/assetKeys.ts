import { assetUrl } from '@/utils/assetUrl';
import { PLAYER_FRAME } from './playerConfig';

/**
 * Texture keys used throughout the game. Scenes reference textures ONLY by these keys.
 *
 * Every key has a runtime-generated placeholder (see game/assets/placeholders/).
 * To replace a placeholder with real pixel art, add an entry with the same key to
 * IMAGE_ASSETS or SPRITESHEET_ASSETS below; the placeholder is then skipped.
 * Keep the placeholder's dimensions / frame layout (documented on each painter).
 */
export const TEXTURE_KEYS = {
  // Top-down tileset: 16 x 6 tiles of 16 px, layout in game/maps/topdown/tileIndex.ts
  villageTiles: 'env-village-tiles',
  // Props (sizes in game/world/footprints.ts; fountain/waterwheel are frame strips)
  propOak: 'prop-oak',
  propPine: 'prop-pine',
  propApple: 'prop-apple',
  propBush: 'prop-bush',
  propRock: 'prop-rock',
  propStump: 'prop-stump',
  propFountain: 'prop-fountain',
  propWell: 'prop-well',
  propBench: 'prop-bench',
  propLamp: 'prop-lamp',
  propStall: 'prop-stall',
  propHay: 'prop-hay',
  propScarecrow: 'prop-scarecrow',
  propBeehive: 'prop-beehive',
  propWaterwheel: 'prop-waterwheel',
  propCottage: 'bld-cottage',
  // Interactable / obstacle objects
  signpost: 'obj-signpost',
  crate: 'obj-crate',
  barrel: 'obj-barrel',
  // UI drawn inside the game world
  promptKey: 'ui-prompt-key',
  // Portfolio buildings (¾ view, door centred at the bottom edge)
  bldHome: 'bld-my-home',
  bldWorkshop: 'bld-projects-workshop',
  bldForge: 'bld-developers-forge',
  bldLab: 'bld-testing-lab',
  bldLibrary: 'bld-knowledge-library',
  bldVlog: 'bld-vlog-house',
  bldCastle: 'bld-castle',
  // Characters (frames in blocks per facing; player: see PLAYER_FRAME, villagers: VILLAGER_FRAME)
  player: 'chr-player',
  npcGuide: 'npc-guide',
  npcWorkshopKeeper: 'npc-workshop-keeper',
  npcQaEngineer: 'npc-qa-engineer',
  npcLibrarian: 'npc-librarian',
  npcVideoCreator: 'npc-video-creator',
  // Ambient villagers (walk the paths, fish, play)
  npcFarmer: 'npc-farmer',
  npcTraveller: 'npc-traveller',
  npcGrandma: 'npc-grandma',
  npcPostman: 'npc-postman',
  npcFisher: 'npc-fisher',
  npcFisherKid: 'npc-fisher-kid',
  npcPondFisher: 'npc-pond-fisher',
  npcKidRed: 'npc-kid-red',
  npcKidBlue: 'npc-kid-blue',
  npcKidGreen: 'npc-kid-green',
  npcMayank: 'npc-mayank',
  npcBaker: 'npc-baker',
  npcSmith: 'npc-smith',
  npcMusician: 'npc-musician',
  npcJogger: 'npc-jogger',
  npcArtist: 'npc-artist',
  npcGrandpa: 'npc-grandpa',
  npcKidPink: 'npc-kid-pink',
  npcKidYellow: 'npc-kid-yellow',
  npcKidPurple: 'npc-kid-purple',
  npcKidOrange: 'npc-kid-orange',
  npcKidTeal: 'npc-kid-teal',
  npcBanana: 'npc-banana',
  // Night owls (world/villageSchedule.ts)
  npcWatchman: 'npc-watchman',
  npcStargazer: 'npc-stargazer',
  lantern: 'obj-lantern',
  fxSleep: 'fx-sleep',
  // Animals (side view, flipped to face left)
  animalChicken: 'ani-chicken',
  animalDuck: 'ani-duck',
  animalDog: 'ani-dog',
  animalCat: 'ani-cat',
  animalSheep: 'ani-sheep',
  // Splash / dust effects (frames in a row)
  fxSplash: 'fx-splash',
  fxDust: 'fx-dust',
  fishingRod: 'obj-fishing-rod',
  ball: 'obj-ball',
  // Village life (placeholders/villageFx.ts): falling leaves, dizzy stars, banana and its peel
  fxLeaf: 'fx-leaf',
  fxStar: 'fx-star',
  // Time of day (placeholders/villageFx.ts): lit window glass, fireflies, stars on the water, morning mist
  fxPixel: 'fx-pixel',
  fxFirefly: 'fx-firefly',
  fxSparkle: 'fx-sparkle',
  fxMist: 'fx-mist',
  fxGlow: 'fx-glow',
  banana: 'obj-banana',
  bananaPeel: 'obj-banana-peel',
  // What the named villagers busy themselves with (ROLE_PROPS)
  roleGuide: 'role-guide',
  roleWorkshopKeeper: 'role-workshop-keeper',
  roleQaEngineer: 'role-qa-engineer',
  roleLibrarian: 'role-librarian',
  roleVideoCreator: 'role-video-creator',
} as const;

/** Tiled maps (JSON), loaded by PreloadScene. */
export const MAP_ASSETS = {
  village: { key: 'map-village', path: 'assets/maps/village.json' },
} as const;

export type TextureKey = (typeof TEXTURE_KEYS)[keyof typeof TEXTURE_KEYS];

export interface ImageAsset {
  key: TextureKey;
  /** Path relative to /public, e.g. 'assets/environment/tileset.png'. */
  path: string;
}

export interface SpritesheetAsset extends ImageAsset {
  frameWidth: number;
  frameHeight: number;
}

/**
 * Real image files to load. Empty while everything is a placeholder.
 * Example: { key: TEXTURE_KEYS.villageTiles, path: 'assets/environment/village-tiles.png' }
 */
export const IMAGE_ASSETS: readonly ImageAsset[] = [];

/** Real spritesheets to load (their placeholder painter is then skipped). */
export const SPRITESHEET_ASSETS: readonly SpritesheetAsset[] = [
  // Built from art/reference/adventurer-sheet.png; layout documented in config/playerConfig.ts.
  { key: TEXTURE_KEYS.player, path: 'assets/characters/player.png', frameWidth: PLAYER_FRAME.width, frameHeight: PLAYER_FRAME.height },
];

export const resolveAssetPath = (asset: ImageAsset): string => assetUrl(asset.path);
