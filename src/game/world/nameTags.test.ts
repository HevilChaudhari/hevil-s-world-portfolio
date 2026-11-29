import { describe, expect, it } from 'vitest';
import { BUILDINGS, type BuildingId } from '@/data/buildings';
import { NPCS } from '@/data/npcs';
import { measureText } from '../assets/pixelFont';
import { BUBBLE_MAX_TEXT_WIDTH, wrapText } from '../assets/placeholders/nameTag';
import { weightedPick } from '../entities/ambientMotion';
import { ALL_AMBIENT_FISHERS as AMBIENT_FISHERS, ALL_AMBIENT_PLAY_GROUPS as AMBIENT_PLAY_GROUPS, ALL_AMBIENT_ROAMERS as AMBIENT_ROAMERS, VILLAGE_DOG } from './ambientVillagers';
import { NPC_CHATTER, locationHints, nearestBuilding, proximity } from './idleChatter';
import { PHASE_GREETINGS, PHASE_LINES } from './villageSchedule';

const names = [VILLAGE_DOG.name, 'You', ...Object.values(NPCS).map((n) => n.name), ...AMBIENT_ROAMERS.map((w) => w.name), ...AMBIENT_FISHERS.map((f) => f.name), ...AMBIENT_PLAY_GROUPS.flatMap((g) => g.kids.map((k) => k.name))];

/** Everything a villager can say in a bubble (the prank lines live in AmbientVillagers.ts and are repeated here). */
const lines = [
  ...AMBIENT_ROAMERS.flatMap((w) => w.lines),
  ...AMBIENT_FISHERS.flatMap((f) => f.lines),
  ...AMBIENT_PLAY_GROUPS.flatMap((g) => g.kids.flatMap((k) => k.lines)),
  ...Object.values(NPC_CHATTER).flatMap((c) => c.lines),
  ...(Object.keys(BUILDINGS) as BuildingId[]).flatMap(locationHints),
  // Time of day (world/villageSchedule.ts) and going home (AmbientVillagers.ts).
  ...Object.values(PHASE_LINES).flatMap((byPhase) => Object.values(byPhase).flat()),
  ...Object.values(PHASE_GREETINGS).flat(),
  'Time to head home!',
  'See you tomorrow!',
  'Off home I go.',
  'Bye!',
  'Home time!',
  'Excuse me!',
  'Mine now! Ha ha!',
  'Nice ball. My ball now!',
  'Who wants it? Come get it!',
  'Hey! Give it back, Mayank!',
  'Mayank, no fair!',
  'Not again!',
  'Kidding, kidding! Catch!',
  // Mayank's slapstick and the player on a bench (AmbientVillagers.ts / VillageScene.ts).
  'I meant to do that!',
  'Ow! My gains!',
  'The floor attacked me!',
  'Who put that there?!',
  'Watch this backflip!',
  "HELP! I can't swim!",
  "...oh. It's shallow.",
  'Nobody saw that. NOBODY.',
  'Ahh, this is nice.',
  'No room here.',
];

describe('name tags and speech bubbles', () => {
  it('every name can be drawn with the pixel font', () => {
    for (const name of names) expect(() => measureText(name), name).not.toThrow();
  });

  it('every line can be drawn and wraps to at most three lines', () => {
    for (const line of lines) {
      expect(() => measureText(line), line).not.toThrow();
      const wrapped = wrapText(line.toUpperCase(), BUBBLE_MAX_TEXT_WIDTH);
      expect(wrapped.length, line).toBeLessThanOrEqual(3);
      for (const l of wrapped) expect(measureText(l), l).toBeLessThanOrEqual(BUBBLE_MAX_TEXT_WIDTH);
    }
  });

  it('every chatty villager has something to say', () => {
    for (const w of AMBIENT_ROAMERS) if (w.chattiness > 0) expect(w.lines.length, w.id).toBeGreaterThan(0);
    for (const c of Object.values(NPC_CHATTER)) if (c.chattiness > 0) expect(c.lines.length).toBeGreaterThan(0);
  });
});

describe('who talks depends on where the player is', () => {
  it('closer villagers weigh much more', () => {
    expect(proximity(0)).toBe(1);
    expect(proximity(120)).toBeCloseTo(0.5);
    expect(proximity(40)).toBeGreaterThan(5 * proximity(400));
  });

  it('points out the nearest building only when it is close', () => {
    const doors = [
      { x: 100, y: 100, building: 'my-home' as const },
      { x: 600, y: 100, building: 'castle' as const },
    ];
    expect(nearestBuilding(doors, { x: 130, y: 120 })).toBe('my-home');
    expect(nearestBuilding(doors, { x: 560, y: 160 })).toBe('castle');
    expect(nearestBuilding(doors, { x: 350, y: 400 })).toBeNull();
  });

  it('weightedPick follows the weights', () => {
    expect(weightedPick([0, 0], () => 0.5)).toBeNull();
    expect(weightedPick([1, 0, 3], () => 0)).toBe(0);
    expect(weightedPick([1, 0, 3], () => 0.5)).toBe(2);
    expect(weightedPick([1, 0, 3], () => 0.2)).toBe(0);
  });
});
