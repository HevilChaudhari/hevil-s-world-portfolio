/**
 * Time of day in the village (pure, no Phaser; tested in timeOfDay.test.ts).
 *
 * The phase follows the visitor's own clock. Each phase has a "look": a colour
 * the world is multiplied by (`tint`) and how strongly (`strength`, 0 = the
 * normal daytime colours). Name tags, prompts and the edge badges are drawn
 * above the lighting, so they stay readable at night.
 */

export const DAY_PHASES = ['morning', 'afternoon', 'evening', 'night'] as const;
export type DayPhase = (typeof DAY_PHASES)[number];

/** Hour (local time, 0-24) each phase starts. Night runs past midnight until morning. */
export const PHASE_START_HOURS: Readonly<Record<DayPhase, number>> = {
  morning: 5,
  afternoon: 11,
  evening: 17,
  night: 20,
};

export interface PhaseLook {
  /** Colour the world is multiplied with (0xRRGGBB). */
  tint: number;
  /** 0..1: how much of the tint applies (0 = unchanged colours). */
  strength: number;
}

/**
 * Moonlit and cosy rather than dark: at night colours drop to about 60-80%,
 * blues least, so everything stays readable.
 */
export const PHASE_LOOKS: Readonly<Record<DayPhase, PhaseLook>> = {
  morning: { tint: 0xffd29c, strength: 0.32 },
  afternoon: { tint: 0xffffff, strength: 0 },
  evening: { tint: 0xff8048, strength: 0.5 },
  night: { tint: 0x3a4a9c, strength: 0.58 },
};

/**
 * What else the phase turns on, each 0..1 and faded together with the tint:
 * `lights` = windows, lamps and fires glow (world/lightMap.ts); `nightLife` =
 * fireflies and stars on the water; `mist` = morning mist over the water.
 */
export interface PhaseLevels {
  lights: number;
  nightLife: number;
  mist: number;
}

export const PHASE_LEVELS: Readonly<Record<DayPhase, PhaseLevels>> = {
  morning: { lights: 0, nightLife: 0, mist: 1 },
  afternoon: { lights: 0, nightLife: 0, mist: 0 },
  evening: { lights: 0.75, nightLife: 0.35, mist: 0 },
  night: { lights: 1, nightLife: 1, mist: 0 },
};

export function blendLevels(from: PhaseLevels, to: PhaseLevels, t: number): PhaseLevels {
  const k = Math.min(1, Math.max(0, t));
  const mix = (a: number, b: number) => a + (b - a) * k;
  return { lights: mix(from.lights, to.lights), nightLife: mix(from.nightLife, to.nightLife), mist: mix(from.mist, to.mist) };
}

/** The look as a per-channel multiplier (0..1): what each pixel's colour is multiplied by. */
export function lookMultiplier(look: PhaseLook): [number, number, number] {
  const channel = (shift: number) => 1 - look.strength + look.strength * (((look.tint >> shift) & 0xff) / 255);
  return [channel(16), channel(8), channel(0)];
}

/** How long the village takes to fade into a new phase while someone is playing. */
export const PHASE_FADE_MS = 10_000;

const hourOf = (date: Date) => date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;

/** The phase at a given local time. */
export function phaseAt(date: Date): DayPhase {
  const h = hourOf(date);
  if (h >= PHASE_START_HOURS.night || h < PHASE_START_HOURS.morning) return 'night';
  if (h >= PHASE_START_HOURS.evening) return 'evening';
  if (h >= PHASE_START_HOURS.afternoon) return 'afternoon';
  return 'morning';
}

/** Milliseconds from `date` until the next phase starts. */
export function msUntilNextPhase(date: Date): number {
  const h = hourOf(date);
  const starts = DAY_PHASES.map((p) => PHASE_START_HOURS[p]).sort((a, b) => a - b);
  const next = starts.find((s) => s > h) ?? starts[0] + 24;
  return Math.max(1, Math.round((next - h) * 3_600_000));
}

/**
 * The look between two phases, `t` = 0 (from) .. 1 (to). Colours blend in
 * "effective multiplier" space (1 - strength + strength * channel), so fading
 * from the untinted afternoon doesn't flash white or grey halfway.
 */
export function blendLook(from: PhaseLook, to: PhaseLook, t: number): PhaseLook {
  const k = Math.min(1, Math.max(0, t));
  const effective = (look: PhaseLook, shift: number) => 1 - look.strength + look.strength * (((look.tint >> shift) & 0xff) / 255);
  const channels = [16, 8, 0].map((shift) => effective(from, shift) + (effective(to, shift) - effective(from, shift)) * k);
  // Express the result as a full-strength tint: same pixels, one parameter set.
  const tint = channels.reduce((acc, c) => (acc << 8) | Math.round(Math.min(1, Math.max(0, c)) * 255), 0);
  return { tint, strength: from.strength === 0 && to.strength === 0 ? 0 : 1 };
}

/**
 * Dev-only override from the page URL (`?time=night`), so every phase can be
 * checked at any hour. Returns null for anything else.
 */
export function parseTimeOverride(search: string): DayPhase | null {
  const value = new URLSearchParams(search).get('time');
  return DAY_PHASES.find((p) => p === value) ?? null;
}
