import { TEXTURE_KEYS, type TextureKey } from '../config/assetKeys';
import type { Point, Rect } from '../entities/ambientMotion';

/**
 * Ambient villagers and animals: they bring the village to life. Nobody
 * follows a fixed route: villagers roam (around their home, or anywhere),
 * linger at places of interest, sit on benches and come over to chat when the
 * player stands idle (see entities/AmbientVillagers.ts). Coordinates are feet
 * positions in world px (the map is 72x58 tiles of 16 px);
 * ambientVillagers.test.ts checks they are walkable (or water, for ducks).
 */
export interface AmbientRoamer {
  id: string;
  /** Shown above the head (pixel font: A-Z, space and ' & . , ! ? -). */
  name: string;
  texture: TextureKey;
  kid?: boolean;
  /** Where they start and stay near. */
  home: Point;
  /** How far from home they roam (px); Infinity = anywhere in the village. */
  roam: number;
  /** px/s (the player walks at 84); above 45 they run. */
  speed: number;
  /** Chance of heading for a bench when picking what to do next (0-1). */
  sitChance: number;
  /** How likely they come over for a chat when the player stands idle (relative weight; 0 = never). */
  chattiness: number;
  /** What they say (one at random). Keep personal facts out. */
  lines: readonly string[];
  /** Carries a lit lantern (glows at night). */
  lantern?: boolean;
}

export interface AmbientFisher {
  id: string;
  name: string;
  chattiness: number;
  lines: readonly string[];
  texture: TextureKey;
  x: number;
  y: number;
  /** The water is on this side. */
  facing: 'down' | 'up';
  kid?: boolean;
}

export interface AmbientPlayGroup {
  id: string;
  /** Every point inside must be walkable: the kids run anywhere in it. */
  area: Rect;
  kids: readonly { name: string; texture: TextureKey; start: Point; chattiness: number; lines: readonly string[] }[];
  /** Where the kids' ball lies. */
  ball: Point;
}

const ANYWHERE = Number.POSITIVE_INFINITY;

export const ALL_AMBIENT_ROAMERS: readonly AmbientRoamer[] = [
  { id: 'postman', name: 'Ravi', texture: TEXTURE_KEYS.npcPostman, home: { x: 580, y: 332 }, roam: ANYWHERE, speed: 36, sitChance: 0.1, chattiness: 2, lines: ['No letters for you today!', 'Lost? Press Esc to open the menu.', 'The castle has the resume and contact details.'] },
  { id: 'traveller', name: 'Kabir', texture: TEXTURE_KEYS.npcTraveller, home: { x: 344, y: 600 }, roam: ANYWHERE, speed: 32, sitChance: 0.15, chattiness: 2, lines: ['I walk every road here. Have you seen the Workshop?', 'Standing still? The Testing Lab is just over the bridge.', "Nice view from the bridges, isn't it?"] },
  { id: 'grandma', name: 'Granny Asha', texture: TEXTURE_KEYS.npcGrandma, home: { x: 584, y: 400 }, roam: 260, speed: 16, sitChance: 0.5, chattiness: 5, lines: ['Oh, a visitor! You look a little lost, dear.', 'Have you been to the Library? Lovely books.', 'Sit on a bench a while. Then go exploring!'] },
  { id: 'farmer', name: 'Meera', texture: TEXTURE_KEYS.npcFarmer, home: { x: 130, y: 800 }, roam: 150, speed: 16, sitChance: 0.1, chattiness: 1, lines: ['The carrots are nearly ready!', "Fresh air, isn't it? Walk with W A S D."] },
  {
    id: 'mayank',
    name: 'Mayank',
    texture: TEXTURE_KEYS.npcMayank,
    home: { x: 810, y: 412 },
    roam: ANYWHERE,
    speed: 40,
    sitChance: 0.15,
    chattiness: 7,
    lines: ['Hevil! Ignoring me for your code AGAIN?', 'One more commit and I start crying. Look, real tears!', 'Leg day can wait, bro. Hang out with me!', 'Another bug? Let me lift it. I lift everything.', 'Fine, keep coding. I will just flex here. Alone.'],
  },
  { id: 'baker', name: 'Lila', texture: TEXTURE_KEYS.npcBaker, home: { x: 740, y: 500 }, roam: 300, speed: 26, sitChance: 0.25, chattiness: 2, lines: ['Fresh bread! Well... almost fresh.', 'The market smells lovely today.'] },
  { id: 'smith', name: 'Bhim', texture: TEXTURE_KEYS.npcSmith, home: { x: 300, y: 500 }, roam: 240, speed: 24, sitChance: 0.2, chattiness: 1, lines: ["The Developer's Forge is where systems get hammered out.", 'Mind the sparks!'] },
  { id: 'musician', name: 'Aarav', texture: TEXTURE_KEYS.npcMusician, home: { x: 584, y: 300 }, roam: ANYWHERE, speed: 24, sitChance: 0.35, chattiness: 2, lines: ['La la la... oh, hello!', 'This village needs a theme song.'] },
  { id: 'jogger', name: 'Sana', texture: TEXTURE_KEYS.npcJogger, home: { x: 900, y: 700 }, roam: ANYWHERE, speed: 62, sitChance: 0.05, chattiness: 1, lines: ['Can not stop, on my tenth lap!', 'Race you to the castle!'] },
  // Ira and Grandpa Dev keep the southern woods company (small ranges so they stay down there).
  { id: 'artist', name: 'Ira', texture: TEXTURE_KEYS.npcArtist, home: { x: 760, y: 790 }, roam: 150, speed: 22, sitChance: 0.4, chattiness: 2, lines: ['Hold still, I am painting the old oaks.', 'The light through these trees is perfect today.'] },
  { id: 'grandpa', name: 'Grandpa Dev', texture: TEXTURE_KEYS.npcGrandpa, home: { x: 520, y: 790 }, roam: 150, speed: 14, sitChance: 0.6, chattiness: 3, lines: ['In my day, villages had no websites.', 'Take a seat, young one. My knees insist.'] },
  // Always snacking: eats bananas and drops the peels wherever he stands (the player can slip on them).
  { id: 'banana', name: 'Golu', texture: TEXTURE_KEYS.npcBanana, home: { x: 660, y: 344 }, roam: 420, speed: 26, sitChance: 0.15, chattiness: 3, lines: ['Want a banana? Oh. I ate them all.', 'Mind the peels! Or do not. Ha!', 'Bananas are brain food. Probably.'] },
  // Kids running around the whole village.
  { id: 'kid-orange', name: 'Kiaan', texture: TEXTURE_KEYS.npcKidOrange, kid: true, home: { x: 560, y: 700 }, roam: ANYWHERE, speed: 56, sitChance: 0.05, chattiness: 2, lines: ['Have you seen the ducks?', 'I know a shortcut! I think.'] },
  // Night owls (out only late, see world/villageSchedule.ts): the night watch with his lantern, and a stargazer on the benches.
  { id: 'watchman', name: 'Gopal', texture: TEXTURE_KEYS.npcWatchman, home: { x: 550, y: 352 }, roam: ANYWHERE, speed: 24, sitChance: 0.05, chattiness: 3, lantern: true, lines: ['Evening rounds. All is well.', 'Lost? The lamps lead to the square.'] },
  { id: 'stargazer', name: 'Nila', texture: TEXTURE_KEYS.npcStargazer, home: { x: 618, y: 352 }, roam: 420, speed: 18, sitChance: 0.85, chattiness: 3, lines: ['Have you ever counted the stars?', 'Every building here glows at night. Pretty, no?'] },
  { id: 'kid-teal', name: 'Mira', texture: TEXTURE_KEYS.npcKidTeal, kid: true, home: { x: 680, y: 332 }, roam: ANYWHERE, speed: 52, sitChance: 0.05, chattiness: 2, lines: ['The dog likes you!', 'I am exploring. Like you!'] },
];

export const ALL_AMBIENT_FISHERS: readonly AmbientFisher[] = [
  // On the north riverbank, west of the bridge.
  { id: 'fisher', name: 'Old Ramu', chattiness: 2, lines: ['Shh! You will scare the fish.', 'Patience. The big one is out there.'], texture: TEXTURE_KEYS.npcFisher, x: 232, y: 524, facing: 'down' },
  // At the end of the pond's jetty.
  { id: 'pond-fisher', name: 'Hari', chattiness: 2, lines: ['The pond fish are clever. Like me.', 'Quiet water, quiet mind.', 'Nothing yet. Any minute now!'], texture: TEXTURE_KEYS.npcPondFisher, x: 184, y: 170, facing: 'up' },
  // Same jetty spot as Hari: activate only one of them (tested).
  { id: 'fisher-kid', name: 'Tara', chattiness: 2, lines: ['I caught a boot yesterday!', 'Wanna try fishing? It is fun!'], texture: TEXTURE_KEYS.npcFisherKid, x: 184, y: 170, facing: 'up', kid: true },
];

export const ALL_AMBIENT_PLAY_GROUPS: readonly AmbientPlayGroup[] = [
  // Tag in the garden beside My Home (Mayank "borrows" this ball).
  {
    id: 'home-garden',
    area: { x: 104, y: 624, w: 62, h: 58 },
    kids: [
      { name: 'Arjun', texture: TEXTURE_KEYS.npcKidRed, start: { x: 112, y: 640 }, chattiness: 3, lines: ['Tag! You are it!', 'Race you to the bridge!'] },
      { name: 'Zoya', texture: TEXTURE_KEYS.npcKidBlue, start: { x: 160, y: 650 }, chattiness: 3, lines: ['Want to play with us?', 'Watch out for Mayank, he steals our ball!'] },
      { name: 'Neel', texture: TEXTURE_KEYS.npcKidGreen, start: { x: 130, y: 676 }, chattiness: 2, lines: ['Bet you cannot catch me!', 'Are you a grown-up? You look busy.'] },
    ],
    ball: { x: 136, y: 664 },
  },
  // Tag in the meadow east of the castle.
  {
    id: 'castle-meadow',
    area: { x: 732, y: 148, w: 88, h: 72 },
    kids: [
      { name: 'Pia', texture: TEXTURE_KEYS.npcKidPink, start: { x: 744, y: 160 }, chattiness: 3, lines: ['The castle is SO big!', 'Can you jump? I can jump.'] },
      { name: 'Kiran', texture: TEXTURE_KEYS.npcKidYellow, start: { x: 800, y: 170 }, chattiness: 2, lines: ['You are it! No take-backs!', 'I found a ladybug!'] },
      { name: 'Rohan', texture: TEXTURE_KEYS.npcKidPurple, start: { x: 770, y: 210 }, chattiness: 2, lines: ['My cap is the coolest.', 'Are you the website guy?'] },
    ],
    ball: { x: 776, y: 196 },
  },
];

/**
 * Who is actually out in the village (roamer, angler and play-group ids).
 * Everyone above stays defined (art, lines, schedule, tests) so a villager
 * comes back by adding their id here. Kept small on purpose: a crowd of name
 * tags and chatter made the buildings and the guide villagers hard to find.
 * Mayank's ball prank needs the `home-garden` kids.
 */
export const ACTIVE_VILLAGERS: ReadonlySet<string> = new Set([
  'mayank',
  'banana',
  'grandma',
  'traveller',
  'musician',
  'watchman',
  'fisher',
  'pond-fisher',
  'farmer',
  'grandpa',
  'artist',
  'home-garden',
]);

const active = <T extends { id: string }>(list: readonly T[]): readonly T[] => list.filter((v) => ACTIVE_VILLAGERS.has(v.id));

export const AMBIENT_ROAMERS = active(ALL_AMBIENT_ROAMERS);
export const AMBIENT_FISHERS = active(ALL_AMBIENT_FISHERS);
export const AMBIENT_PLAY_GROUPS = active(ALL_AMBIENT_PLAY_GROUPS);

/** Places roamers like to walk to and linger at (besides doors and benches). */
export const POINTS_OF_INTEREST: readonly Point[] = [
  // Around the fountain.
  { x: 584, y: 330 },
  { x: 584, y: 384 },
  { x: 550, y: 352 },
  { x: 618, y: 352 },
  // The bridges.
  { x: 344, y: 580 },
  { x: 792, y: 580 },
  // Market stalls and the riverbanks.
  { x: 720, y: 492 },
  { x: 424, y: 522 },
  { x: 600, y: 522 },
];

/** Where Mayank tries his "backflip" into the river: the bank he jumps from and where he lands. */
export const RIVER_FALL_SPOTS: readonly { bank: Point; water: Point }[] = [
  { bank: { x: 424, y: 522 }, water: { x: 424, y: 548 } },
  { bank: { x: 600, y: 552 }, water: { x: 600, y: 574 } },
];

export type AnimalKindId = 'chicken' | 'duck' | 'dog' | 'cat' | 'sheep';

export interface AmbientAnimalGroup {
  kind: AnimalKindId;
  /** Where they wander (land for most; water for ducks). Every point inside must be walkable / water. */
  area: Rect;
  count: number;
}

export const AMBIENT_ANIMALS: readonly AmbientAnimalGroup[] = [
  { kind: 'chicken', area: { x: 76, y: 764, w: 100, h: 72 }, count: 5 },
  { kind: 'duck', area: { x: 140, y: 114, w: 32, h: 26 }, count: 2 },
  { kind: 'duck', area: { x: 196, y: 114, w: 30, h: 26 }, count: 1 },
  { kind: 'duck', area: { x: 420, y: 562, w: 94, h: 22 }, count: 2 },
  { kind: 'duck', area: { x: 880, y: 562, w: 140, h: 22 }, count: 2 },
  { kind: 'sheep', area: { x: 300, y: 100, w: 72, h: 72 }, count: 3 },
  { kind: 'cat', area: { x: 236, y: 694, w: 40, h: 12 }, count: 1 },
  { kind: 'cat', area: { x: 860, y: 372, w: 40, h: 12 }, count: 1 },
];

/** The village dog: roams everywhere and likes to tag along behind the player. */
export const VILLAGE_DOG = { name: 'Biscuit', home: { x: 260, y: 720 } } as const;
