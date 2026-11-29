import type { Point } from '../entities/ambientMotion';
import type { DayPhase } from './timeOfDay';

/**
 * Who is out and about at each time of day, and what they say (pure data;
 * checked in villageSchedule.test.ts against world/ambientVillagers.ts).
 *
 * Villagers not out walk home (the door nearest their home spot) and go in;
 * when their time comes they step out again (entities/AmbientVillagers.ts).
 * The named villagers with dialogue are always there: they are how the
 * portfolio is navigated. Keep personal facts out of the lines; lines use the
 * pixel font (A-Z, space and ' & . , ! ? -).
 */

const ALL: readonly DayPhase[] = ['morning', 'afternoon', 'evening', 'night'];
const DAYTIME: readonly DayPhase[] = ['morning', 'afternoon', 'evening'];

/** Phases each roamer (by id) is out. */
export const ROAMER_SCHEDULE: Readonly<Record<string, readonly DayPhase[]>> = {
  postman: DAYTIME,
  traveller: DAYTIME,
  grandma: DAYTIME,
  // Up with the sun, in before supper.
  farmer: ['morning', 'afternoon'],
  baker: ['morning', 'afternoon'],
  jogger: ['morning', 'afternoon'],
  'kid-orange': ['morning', 'afternoon'],
  'kid-teal': ['afternoon', 'evening'],
  mayank: DAYTIME,
  smith: DAYTIME,
  artist: DAYTIME,
  grandpa: DAYTIME,
  // Sleeps in, snacks late.
  banana: ['afternoon', 'evening'],
  // Plays by the fountain into the night.
  musician: ['afternoon', 'evening', 'night'],
  // Night owls.
  watchman: ['evening', 'night'],
  stargazer: ['night'],
};

/** Phases each angler (by id) is at the water. The best fishing is at dawn. */
export const FISHER_SCHEDULE: Readonly<Record<string, readonly DayPhase[]>> = {
  fisher: DAYTIME,
  'fisher-kid': ['afternoon'],
};

/** Phases each group of kids (by id) plays tag. Kids are home by evening. */
export const PLAY_GROUP_SCHEDULE: Readonly<Record<string, readonly DayPhase[]>> = {
  'home-garden': ['morning', 'afternoon'],
  'castle-meadow': ['afternoon'],
};

export const isOut = (schedule: readonly DayPhase[] | undefined, phase: DayPhase): boolean => (schedule ?? ALL).includes(phase);

/** Where a roamer stays (instead of its usual home and range) in a phase. */
export interface PhaseHaunt {
  home: Point;
  roam: number;
}

/** Around the fountain: where the village gathers at sunset. */
const FOUNTAIN: Point = { x: 584, y: 330 };

export const ROAMER_HAUNTS: Readonly<Record<string, Partial<Record<DayPhase, PhaseHaunt>>>> = {
  // Sunset tunes for whoever gathers at the fountain, and a quiet night song.
  musician: { evening: { home: FOUNTAIN, roam: 110 }, night: { home: FOUNTAIN, roam: 70 } },
  grandma: { evening: { home: FOUNTAIN, roam: 160 } },
  grandpa: { evening: { home: FOUNTAIN, roam: 200 } },
};

/**
 * How everyone's roaming changes with the phase: `sitFactor` multiplies the
 * chance of heading for a bench (evenings are for sitting and chatting);
 * `speedFactor` scales walking speed (the night watch strolls).
 */
export const PHASE_ROAMING: Readonly<Record<DayPhase, { sitFactor: number; speedFactor: number }>> = {
  morning: { sitFactor: 0.7, speedFactor: 1.1 },
  afternoon: { sitFactor: 1, speedFactor: 1 },
  evening: { sitFactor: 2.2, speedFactor: 0.85 },
  night: { sitFactor: 1.5, speedFactor: 0.8 },
};

/** Greetings anyone may use in a phase (mixed in with their own lines). */
export const PHASE_GREETINGS: Readonly<Record<DayPhase, readonly string[]>> = {
  morning: ['Good morning!', 'Early start today?', 'Lovely fresh morning, is it not?'],
  afternoon: [],
  evening: ['Good evening!', 'What a lovely sunset.', 'The lamps are coming on.'],
  night: ["Can't sleep either?", "Quiet night, isn't it?", 'Look at all those stars!'],
};

/** Lines a villager (roamer / angler / named villager id) says only in some phases. */
export const PHASE_LINES: Readonly<Record<string, Partial<Record<DayPhase, readonly string[]>>>> = {
  postman: { morning: ['First round of the day!', 'Morning post, coming through!'] },
  farmer: { morning: ['Up with the rooster, as always.', 'The dew is still on the carrots.'] },
  baker: { morning: ['Bread is in the oven!', 'Smell that? Fresh loaves!'] },
  jogger: { morning: ['Morning run! Best part of the day.'] },
  mayank: { morning: ['Morning cardio, bro! Join me!'], evening: ['Sunset pump. Look at these arms!'] },
  artist: { morning: ['Painting the sunrise. Hold still!'], evening: ['This sunset! I need more orange.'] },
  grandma: { evening: ['Come sit by the fountain, dear.'] },
  grandpa: { evening: ['Best bench, best sunset.'] },
  banana: { evening: ['Midnight snack? It is only evening. Still yes.'] },
  musician: { evening: ['A song for the sunset!'], night: ['A soft tune for the stars.', 'Shh... the village is sleeping.'] },
  fisher: { morning: ['Dawn is when the fish bite.'], evening: ['Last cast of the day.'] },
  smith: { evening: ['The forge glows brightest after dark.'] },
  watchman: { evening: ['Lighting the lamps. Evening, traveller!'], night: ['All quiet tonight.', 'Keep to the lit paths, friend.', 'Night watch! Nothing to fear.'] },
  stargazer: { night: ['See that bright one? I named it.', 'The stars look closer tonight.', 'Shh. Meteor season.'] },
  guide: { morning: ['Good morning! The village is waking up.'], night: ['Still exploring at this hour? Welcome!'] },
  librarian: { night: ['Reading by lamplight is the best kind.'] },
};

/** Chance that a phase line (own or a greeting) is used instead of a villager's usual lines. */
export const PHASE_LINE_CHANCE = 0.45;

/** Lines for `id` in `phase`: its own phase lines, then the phase greetings. */
export function phaseLines(id: string, phase: DayPhase): readonly string[] {
  return [...(PHASE_LINES[id]?.[phase] ?? []), ...PHASE_GREETINGS[phase]];
}

/** When a phase changes, villagers set off within this many ms (staggered, not all at once). */
export const SCHEDULE_STAGGER_MS = 14_000;
