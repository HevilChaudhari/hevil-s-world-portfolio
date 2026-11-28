import type { BuildingId } from '@/data/buildings';

/**
 * Where the player should appear when the village (re)loads: the building whose
 * page the visitor is on, and optionally the exact spot in front of the
 * door/villager they used to get there. Stored per browser tab.
 */
export interface ReturnPoint {
  building: BuildingId;
  /** Exact world position of the player's feet. Both or neither; falls back to the building door. */
  x?: number;
  y?: number;
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

const KEY = 'hevils-world:village-return';

export function saveReturnPoint(point: ReturnPoint): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(point));
  } catch {
    // Storage can be unavailable (private mode, disabled); returning to spawn is fine.
  }
}

export function readReturnPoint(): ReturnPoint | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (value && typeof value === 'object' && 'building' in value && typeof value.building === 'string') {
      const x = 'x' in value ? value.x : undefined;
      const y = 'y' in value ? value.y : undefined;
      // A position only counts when both coordinates are valid (older saves had x only).
      return finite(x) && finite(y) ? { building: value.building as BuildingId, x, y } : { building: value.building as BuildingId };
    }
  } catch {
    // Corrupt value: ignore.
  }
  return null;
}
