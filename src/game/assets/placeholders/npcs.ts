import { TEXTURE_KEYS } from '../../config/assetKeys';
import type { Painter } from './types';
import { villagerPainter, type VillagerLook } from './villager';

/**
 * VILLAGER LOOKS
 * Every villager is drawn by the paper-doll painter in villager.ts (player
 * scale, 8 facings x 6 frames, see VILLAGER_FRAME). Frame 0 (facing down) is
 * also the dialogue portrait of the named villagers.
 */
const SKIN = { light: 0xf6cfa6, fair: 0xeebd94, tan: 0xd49a6a, brown: 0xa86b45, deep: 0x7a4a2e } as const;

export const VILLAGER_LOOKS = {
  // ---- named villagers (talk to them) ----
  /** Village elder by the square: straw hat, white beard, green waistcoat. */
  guide: { build: 'adult', skin: SKIN.fair, hair: 0xe9e6dc, hairStyle: 'bald', beard: 0xf2efe6, top: 0x4f8a3c, topStyle: 'jacket', inner: 0xf1e6c8, bottom: 0x6b4a2f, bottomStyle: 'pants', shoes: 0x4a2d1c, hat: { style: 'straw', color: 0xe8c26a, band: 0xb4472f } },
  /** Carpenter: red work shirt, leather apron, dark beard, flat cap. */
  workshopKeeper: { build: 'adult', skin: SKIN.tan, hair: 0x3a2417, hairStyle: 'short', beard: 0x3a2417, top: 0xc0463a, topStyle: 'shirt', bottom: 0x4c5a74, bottomStyle: 'pants', shoes: 0x4a2d1c, apron: 0x8a5a36, hat: { style: 'cap', color: 0x5b3a26 } },
  /** Tester: white lab coat, round glasses, tousled black hair. */
  qaEngineer: { build: 'adult', skin: SKIN.light, hair: 0x22202a, hairStyle: 'messy', glasses: true, top: 0xf4f2ea, topStyle: 'robe', bottom: 0x3f5f8a, bottomStyle: 'pants', shoes: 0x2f2a33, blush: true },
  /** Librarian: grey bun, glasses, plum dress and a mustard scarf. */
  librarian: { build: 'adult', skin: SKIN.fair, hair: 0xa9a7a2, hairStyle: 'bun', glasses: true, top: 0x7c4a86, topStyle: 'dress', bottom: 0x5a3762, bottomStyle: 'pants', shoes: 0x3a2433, scarf: 0xe0a83a },
  /** Video creator: headphones, orange hoodie, teal trousers. */
  videoCreator: { build: 'adult', skin: SKIN.deep, hair: 0x1d1a1e, hairStyle: 'short', headphones: 0x34343c, top: 0xec8a2e, topStyle: 'shirt', bottom: 0x2f6f73, bottomStyle: 'pants', shoes: 0xf0ece2 },

  // ---- ambient villagers ----
  /** Farmer: straw hat, long chestnut hair, green dress, cream apron. */
  farmer: { build: 'adult', skin: SKIN.tan, hair: 0x7a3d22, hairStyle: 'long', top: 0x5f9a48, topStyle: 'dress', bottom: 0x4b3a2a, bottomStyle: 'pants', shoes: 0x5a3a24, apron: 0xf0e4c4, hat: { style: 'straw', color: 0xe8c26a, band: 0x5f9a48 }, blush: true },
  /** Traveller: blue beanie, mustard jacket, big backpack. */
  traveller: { build: 'adult', skin: SKIN.light, hair: 0xc98a3a, hairStyle: 'short', top: 0xd99a32, topStyle: 'jacket', inner: 0x3a4f78, bottom: 0x5a4a3c, bottomStyle: 'pants', shoes: 0x3a2a20, backpack: 0x7a5232, hat: { style: 'beanie', color: 0x3f6fb0 } },
  /** Grandmother: white bun, rose shawl, lavender dress. */
  grandma: { build: 'adult', skin: SKIN.fair, hair: 0xefeee8, hairStyle: 'bun', top: 0x9b7fb8, topStyle: 'dress', bottom: 0x6a5487, bottomStyle: 'pants', shoes: 0x4a3340, scarf: 0xd9707a, glasses: true },
  /** Postman: navy cap and jacket, satchel. */
  postman: { build: 'adult', skin: SKIN.brown, hair: 0x241c1a, hairStyle: 'short', top: 0x2f4f86, topStyle: 'jacket', inner: 0xf2efe6, bottom: 0x2b3550, bottomStyle: 'pants', shoes: 0x241c1a, backpack: 0x9a6538, hat: { style: 'cap', color: 0x2f4f86 } },
  /** Fisherman: yellow oilskin and bucket hat, grey beard. */
  fisher: { build: 'adult', skin: SKIN.tan, hair: 0x8f8a84, hairStyle: 'short', beard: 0xa9a49c, top: 0xf0c23a, topStyle: 'robe', bottom: 0x3f4f5e, bottomStyle: 'pants', shoes: 0x2f3b45, hat: { style: 'bucket', color: 0xe0ae2c } },
  /** Pond fisherman: wide straw hat, black moustache, rolled-up blue shirt, brown trousers. */
  pondFisher: { build: 'adult', skin: SKIN.brown, hair: 0x241c1a, hairStyle: 'short', beard: 0x241c1a, top: 0x4f7fb5, topStyle: 'shirt', bottom: 0x6a4a32, bottomStyle: 'pants', shoes: 0x3a2a20, hat: { style: 'straw', color: 0xe8c26a, band: 0x8a3a2a } },
  /** Child fishing beside the fisherman: red scarf, teal shirt, ponytail. */
  fisherKid: { build: 'kid', skin: SKIN.light, hair: 0x5a3320, hairStyle: 'ponytail', top: 0x2f8f8a, topStyle: 'shirt', bottom: 0x4b5a7a, bottomStyle: 'shorts', shoes: 0x7a3a2a, scarf: 0xd2453a, blush: true },
  /** Mayank: gym-bro in a charcoal tank top, red headband, grey joggers. Hevil's dramatic best friend. */
  mayank: { build: 'adult', skin: SKIN.tan, hair: 0x1d1a1e, hairStyle: 'messy', muscular: true, headband: 0xe0413a, top: 0x34363f, topStyle: 'tank', bottom: 0x8a8f99, bottomStyle: 'pants', shoes: 0xf2f0ea },
  /** Baker: flour-dusted bun, peach shirt, white apron. */
  baker: { build: 'adult', skin: SKIN.fair, hair: 0xc98a4a, hairStyle: 'bun', top: 0xe0906a, topStyle: 'shirt', bottom: 0x6a4a3a, bottomStyle: 'pants', shoes: 0x4a2d1c, apron: 0xf8f4ea, blush: true },
  /** Blacksmith: broad, dark leather apron, black beard. */
  smith: { build: 'adult', skin: SKIN.brown, hair: 0x241c1a, hairStyle: 'short', beard: 0x241c1a, muscular: true, top: 0x7a4f3a, topStyle: 'shirt', bottom: 0x3a3a44, bottomStyle: 'pants', shoes: 0x241c1a, apron: 0x3a2f2c },
  /** Musician: teal beanie, long black hair, plum jacket. */
  musician: { build: 'adult', skin: SKIN.tan, hair: 0x1d1a1e, hairStyle: 'long', top: 0x7c4a86, topStyle: 'jacket', inner: 0xf0e4c4, bottom: 0x2f3550, bottomStyle: 'pants', shoes: 0x241c1a, hat: { style: 'beanie', color: 0x3f8a8a } },
  /** Jogger: ponytail, mint tank top, shorts, yellow sweatband. */
  jogger: { build: 'adult', skin: SKIN.light, hair: 0x8a4a2a, hairStyle: 'ponytail', top: 0x4fc0a8, topStyle: 'tank', bottom: 0x2f3550, bottomStyle: 'shorts', shoes: 0xf2f0ea, headband: 0xffd86b, blush: true },
  /** Painter: dark bun, glasses, sky-blue shirt, paint-spattered apron. */
  artist: { build: 'adult', skin: SKIN.deep, hair: 0x2a1d18, hairStyle: 'bun', glasses: true, top: 0x5aa0d6, topStyle: 'shirt', bottom: 0x4a4a5a, bottomStyle: 'pants', shoes: 0x3a2a20, apron: 0xe9d8b8 },
  /** Grandpa: white beard, glasses, brown cardigan. */
  grandpa: { build: 'adult', skin: SKIN.fair, hair: 0xe9e6dc, hairStyle: 'bald', beard: 0xf2efe6, glasses: true, top: 0x8a6a4a, topStyle: 'jacket', inner: 0xf0e4c4, bottom: 0x4c5a74, bottomStyle: 'pants', shoes: 0x3a2a20 },
  /** Kids playing in the garden. */
  kidRed: { build: 'kid', skin: SKIN.fair, hair: 0x6e3a1e, hairStyle: 'messy', top: 0xd64a3a, topStyle: 'shirt', bottom: 0x3f5f8a, bottomStyle: 'shorts', shoes: 0x3a2a20, blush: true },
  kidBlue: { build: 'kid', skin: SKIN.brown, hair: 0x1d1a1e, hairStyle: 'ponytail', top: 0x4a8ad6, topStyle: 'dress', bottom: 0x2f4f86, bottomStyle: 'pants', shoes: 0xf0ece2, blush: true },
  kidGreen: { build: 'kid', skin: SKIN.light, hair: 0xe6c060, hairStyle: 'short', top: 0x6cb04a, topStyle: 'shirt', bottom: 0x8a5a36, bottomStyle: 'shorts', shoes: 0x4a2d1c, hat: { style: 'cap', color: 0xe8743a }, blush: true },
  kidPink: { build: 'kid', skin: SKIN.tan, hair: 0xc98a3a, hairStyle: 'ponytail', top: 0xe88aa8, topStyle: 'dress', bottom: 0x8a4a6a, bottomStyle: 'pants', shoes: 0xf0ece2, blush: true },
  kidYellow: { build: 'kid', skin: SKIN.brown, hair: 0x3a2417, hairStyle: 'messy', top: 0xf0c23a, topStyle: 'shirt', bottom: 0x3f5f8a, bottomStyle: 'shorts', shoes: 0x4a2d1c, blush: true },
  kidPurple: { build: 'kid', skin: SKIN.light, hair: 0x1d1a1e, hairStyle: 'short', top: 0x8a6ad6, topStyle: 'shirt', bottom: 0x4a4a5a, bottomStyle: 'shorts', shoes: 0x241c1a, hat: { style: 'cap', color: 0x3fb0a0 }, blush: true },
  kidOrange: { build: 'kid', skin: SKIN.fair, hair: 0xe6c060, hairStyle: 'short', top: 0xec8a2e, topStyle: 'shirt', bottom: 0x2f6f73, bottomStyle: 'shorts', shoes: 0x7a3a2a, blush: true },
  kidTeal: { build: 'kid', skin: SKIN.deep, hair: 0x5a3320, hairStyle: 'long', top: 0x2f8f8a, topStyle: 'dress', bottom: 0x2f4f86, bottomStyle: 'pants', shoes: 0xf0ece2, blush: true },
  /** Golu: always snacking. Green tee, blue cap, purple shorts; leaves banana peels everywhere. */
  bananaLover: { build: 'adult', skin: SKIN.brown, hair: 0x241c1a, hairStyle: 'short', top: 0x4fae6a, topStyle: 'shirt', bottom: 0x6a4a9a, bottomStyle: 'shorts', shoes: 0xf0ece2, hat: { style: 'cap', color: 0x3f8ad0 }, blush: true },
  /** Night watchman: dark green greatcoat, peaked cap, grey moustache-beard; carries a lantern. */
  watchman: { build: 'adult', skin: SKIN.tan, hair: 0x6a6660, hairStyle: 'short', beard: 0x8f8a84, top: 0x2f5a46, topStyle: 'jacket', inner: 0xc9a24a, bottom: 0x2b3550, bottomStyle: 'pants', shoes: 0x241c1a, hat: { style: 'cap', color: 0x1f3a2e } },
  /** Stargazer: long silver hair, midnight-blue robe, star-yellow scarf. */
  stargazer: { build: 'adult', skin: SKIN.brown, hair: 0xc9c6d6, hairStyle: 'long', top: 0x3a3f7a, topStyle: 'robe', bottom: 0x2a2d55, bottomStyle: 'pants', shoes: 0x241c1a, scarf: 0xf0c23a, glasses: true },
} as const satisfies Record<string, VillagerLook>;

export type VillagerLookId = keyof typeof VILLAGER_LOOKS;

/** Painter per villager texture key (named and ambient villagers). */
export const VILLAGER_PAINTERS = {
  [TEXTURE_KEYS.npcGuide]: villagerPainter(VILLAGER_LOOKS.guide),
  [TEXTURE_KEYS.npcWorkshopKeeper]: villagerPainter(VILLAGER_LOOKS.workshopKeeper),
  [TEXTURE_KEYS.npcQaEngineer]: villagerPainter(VILLAGER_LOOKS.qaEngineer),
  [TEXTURE_KEYS.npcLibrarian]: villagerPainter(VILLAGER_LOOKS.librarian),
  [TEXTURE_KEYS.npcVideoCreator]: villagerPainter(VILLAGER_LOOKS.videoCreator),
  [TEXTURE_KEYS.npcFarmer]: villagerPainter(VILLAGER_LOOKS.farmer),
  [TEXTURE_KEYS.npcTraveller]: villagerPainter(VILLAGER_LOOKS.traveller),
  [TEXTURE_KEYS.npcGrandma]: villagerPainter(VILLAGER_LOOKS.grandma),
  [TEXTURE_KEYS.npcPostman]: villagerPainter(VILLAGER_LOOKS.postman),
  [TEXTURE_KEYS.npcFisher]: villagerPainter(VILLAGER_LOOKS.fisher),
  [TEXTURE_KEYS.npcFisherKid]: villagerPainter(VILLAGER_LOOKS.fisherKid),
  [TEXTURE_KEYS.npcPondFisher]: villagerPainter(VILLAGER_LOOKS.pondFisher),
  [TEXTURE_KEYS.npcKidRed]: villagerPainter(VILLAGER_LOOKS.kidRed),
  [TEXTURE_KEYS.npcKidBlue]: villagerPainter(VILLAGER_LOOKS.kidBlue),
  [TEXTURE_KEYS.npcKidGreen]: villagerPainter(VILLAGER_LOOKS.kidGreen),
  [TEXTURE_KEYS.npcMayank]: villagerPainter(VILLAGER_LOOKS.mayank),
  [TEXTURE_KEYS.npcBaker]: villagerPainter(VILLAGER_LOOKS.baker),
  [TEXTURE_KEYS.npcSmith]: villagerPainter(VILLAGER_LOOKS.smith),
  [TEXTURE_KEYS.npcMusician]: villagerPainter(VILLAGER_LOOKS.musician),
  [TEXTURE_KEYS.npcJogger]: villagerPainter(VILLAGER_LOOKS.jogger),
  [TEXTURE_KEYS.npcArtist]: villagerPainter(VILLAGER_LOOKS.artist),
  [TEXTURE_KEYS.npcGrandpa]: villagerPainter(VILLAGER_LOOKS.grandpa),
  [TEXTURE_KEYS.npcKidPink]: villagerPainter(VILLAGER_LOOKS.kidPink),
  [TEXTURE_KEYS.npcKidYellow]: villagerPainter(VILLAGER_LOOKS.kidYellow),
  [TEXTURE_KEYS.npcKidPurple]: villagerPainter(VILLAGER_LOOKS.kidPurple),
  [TEXTURE_KEYS.npcKidOrange]: villagerPainter(VILLAGER_LOOKS.kidOrange),
  [TEXTURE_KEYS.npcKidTeal]: villagerPainter(VILLAGER_LOOKS.kidTeal),
  [TEXTURE_KEYS.npcBanana]: villagerPainter(VILLAGER_LOOKS.bananaLover),
  [TEXTURE_KEYS.npcWatchman]: villagerPainter(VILLAGER_LOOKS.watchman),
  [TEXTURE_KEYS.npcStargazer]: villagerPainter(VILLAGER_LOOKS.stargazer),
} as const satisfies Record<string, Painter>;
