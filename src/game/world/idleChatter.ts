import { BUILDINGS, type BuildingId } from '@/data/buildings';
import type { NpcId } from '@/data/npcs';
import type { Point } from '../entities/ambientMotion';

/**
 * What villagers say when they come over to a player who has been standing
 * still (speech bubbles; pixel font: A-Z, space and ' & . , ! ? -).
 * Keep personal facts out: these are village chatter and hints only.
 */
export interface Chatter {
  /** Relative weight for being the one who talks (0 = never). */
  chattiness: number;
  lines: readonly string[];
}

/** The villagers you can also talk to (they call out from where they stand). */
export const NPC_CHATTER: Record<NpcId, Chatter> = {
  guide: { chattiness: 3, lines: ['Welcome! Every building here holds part of the portfolio.', 'Not sure where to start? Try the Projects Workshop.'] },
  'workshop-keeper': { chattiness: 2, lines: ['Fresh projects on the workbench. Come in!', 'Mind the sawdust, friend.'] },
  'qa-engineer': { chattiness: 2, lines: ['Everything here gets tested. Twice.', 'Found a bug? The lab wants to hear about it.'] },
  librarian: { chattiness: 2, lines: ['Shh... the Knowledge Library is open.', 'So many notes, so little time.'] },
  'video-creator': { chattiness: 3, lines: ['Rolling! Say hi to the camera!', 'New vlogs are up in the Vlog House.'] },
};

/** Within this distance (px) of a building's door, villagers may point it out. */
export const LOCATION_HINT_RADIUS = 170;

/** Hints about the building the player is standing near. */
export function locationHints(building: BuildingId): string[] {
  if (building === 'my-home') return ["That's Hevil's home. Peek inside!", 'My Home is right here. Walk up to the door.'];
  const { name } = BUILDINGS[building];
  return [`The ${name} is right there. Go take a look!`, `Walk up to the door of the ${name}.`];
}

/** The building whose door is nearest to p, if it is within LOCATION_HINT_RADIUS. */
export function nearestBuilding(doors: readonly (Point & { building: BuildingId })[], p: Point): BuildingId | null {
  let best: BuildingId | null = null;
  let bestD = LOCATION_HINT_RADIUS;
  for (const d of doors) {
    const dist = Math.hypot(d.x - p.x, d.y - p.y);
    if (dist <= bestD) {
      bestD = dist;
      best = d.building;
    }
  }
  return best;
}

/**
 * Location matters: someone right next to the player is far more likely to
 * talk than someone across the village (1 at 0 px, 0.5 at 120 px, 0.1 at 360 px).
 */
export const proximity = (distancePx: number) => 1 / (1 + (distancePx / 120) ** 2);
