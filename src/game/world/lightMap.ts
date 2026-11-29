/**
 * The time-of-day light map (pure, no Phaser; tested in lightMap.test.ts).
 *
 * The village is multiplied by this map (systems/DayCycle.ts): everywhere the
 * phase's tint, except pools of warm light around windows, lamps and fires
 * whose strength follows the phase (`glow`, 0 by day, 1 at night). Pools fall
 * off in a few hard steps, like pixel-art light, not a smooth gradient.
 * Everything standing in a pool is lit by it, villagers walking past included.
 */

/** World px per light-map cell (the map is drawn scaled up, nearest-neighbour). */
export const LIGHT_CELL = 2;

/** A light in world px: the glowing rectangle and how far its pool reaches. */
export interface WorldLight {
  x: number;
  y: number;
  w: number;
  h: number;
  radius: number;
}

/** Multiplier inside a light (1 = full daytime brightness), warm: a little less blue. */
export const WARM_LIGHT: readonly [number, number, number] = [1, 0.84, 0.6];
/** Brightness steps of a pool from its edge outwards (inside the glowing rect itself it is 1). */
const POOL_STEPS = [0.7, 0.42, 0.18] as const;

/** Light (0..1) a cell at distance `d` (world px) outside a light's rect gets from it. */
export function poolStrength(d: number, radius: number): number {
  if (d <= 0) return 1;
  if (d >= radius) return 0;
  return POOL_STEPS[Math.min(POOL_STEPS.length - 1, Math.floor((d / radius) * POOL_STEPS.length))];
}

/**
 * Fills `out` (RGBA, cols x rows cells) with the light map: the `base`
 * multiplier (0..1 per channel) everywhere, brightened towards WARM_LIGHT by
 * every light in range, scaled by `glow`. Cells take the strongest light.
 */
export function paintLightMap(out: Uint8ClampedArray, cols: number, rows: number, base: readonly [number, number, number], glow: number, lights: readonly WorldLight[]): void {
  const [br, bg, bb] = base.map((c) => Math.round(c * 255));
  for (let i = 0; i < cols * rows; i++) {
    const o = i * 4;
    out[o] = br;
    out[o + 1] = bg;
    out[o + 2] = bb;
    out[o + 3] = 255;
  }
  if (glow <= 0) return;
  // Strongest light per cell, then one colour pass.
  const strength = new Float32Array(cols * rows);
  for (const light of lights) {
    const c0 = Math.max(0, Math.floor((light.x - light.radius) / LIGHT_CELL));
    const c1 = Math.min(cols - 1, Math.floor((light.x + light.w + light.radius) / LIGHT_CELL));
    const r0 = Math.max(0, Math.floor((light.y - light.radius) / LIGHT_CELL));
    const r1 = Math.min(rows - 1, Math.floor((light.y + light.h + light.radius) / LIGHT_CELL));
    for (let r = r0; r <= r1; r++) {
      const cy = (r + 0.5) * LIGHT_CELL;
      const dy = Math.max(light.y - cy, 0, cy - (light.y + light.h));
      for (let c = c0; c <= c1; c++) {
        const cx = (c + 0.5) * LIGHT_CELL;
        const dx = Math.max(light.x - cx, 0, cx - (light.x + light.w));
        const s = poolStrength(Math.hypot(dx, dy), light.radius);
        const i = r * cols + c;
        if (s > strength[i]) strength[i] = s;
      }
    }
  }
  const warm = WARM_LIGHT.map((c) => c * 255);
  for (let i = 0; i < cols * rows; i++) {
    const s = strength[i] * glow;
    if (s <= 0) continue;
    const o = i * 4;
    out[o] = br + (warm[0] - br) * s;
    out[o + 1] = bg + (warm[1] - bg) * s;
    out[o + 2] = bb + (warm[2] - bb) * s;
  }
}
