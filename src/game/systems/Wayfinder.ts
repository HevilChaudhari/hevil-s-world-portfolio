import type Phaser from 'phaser';
import type { BuildingId } from '@/data/buildings';
import { DEPTH } from '../config/constants';
import { paintTexture } from '../assets/placeholders';
import { guideArrowPainter, trailDotPainter } from '../assets/placeholders/wayfinding';
import { findPath, type WalkGrid } from '../maps/topdown/walkGrid';
import { WAYFINDING, smoothPath, trailPoints, type Point } from '../world/wayfinding';

const DOT_KEY = 'fx-trail-dot';
const ARROW_KEY = 'fx-guide-arrow';
/** UI like the prompts: above the time-of-day lighting so the trail stays bright at night (below name tags). */
const DOT_DEPTH = DEPTH.lighting + 1;
/** The arrow over the door stays bright at night, like name tags. */
const ARROW_DEPTH = DEPTH.prompt - 30;

export interface WayfinderDoor {
  building: BuildingId;
  /** Door bottom-centre. */
  x: number;
  y: number;
  /** Where the player should end up (in front of the door). */
  approach: Point;
  /** Height of the painted door, for placing the arrow above it. */
  doorHeight: number;
}

/**
 * "Show the way": a dotted trail on the ground from the player to the chosen
 * building's door (A* on the walk grid, string-pulled), re-planned as the player
 * walks, plus a bobbing arrow over that door. Clears itself on arrival.
 */
export class Wayfinder {
  private target: WayfinderDoor | null = null;
  private readonly dots: Phaser.GameObjects.Image[] = [];
  private readonly arrow: Phaser.GameObjects.Image;
  private path: Point[] = [];
  private planned: Point | null = null;
  private sincePlan = 0;
  private clock = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly grid: WalkGrid,
    private readonly doors: readonly WayfinderDoor[],
    /** Called when the target changes; `arrived` = cleared because the player reached the door. */
    private readonly onChange: (building: BuildingId | null, arrived: boolean) => void,
  ) {
    paintTexture(scene, DOT_KEY, trailDotPainter());
    paintTexture(scene, ARROW_KEY, guideArrowPainter());
    this.arrow = scene.add.image(0, 0, ARROW_KEY).setOrigin(0.5, 1).setDepth(ARROW_DEPTH).setVisible(false);
  }

  get building(): BuildingId | null {
    return this.target?.building ?? null;
  }

  /** Start guiding to `building` (null stops). */
  setTarget(building: BuildingId | null): void {
    const next = building ? (this.doors.find((d) => d.building === building) ?? null) : null;
    if (next === this.target) return;
    this.target = next;
    this.path = [];
    this.planned = null;
    this.sincePlan = Number.POSITIVE_INFINITY;
    if (!next) this.hide();
    this.onChange(next?.building ?? null, false);
  }

  /** `show` = false hides the trail (cutscenes, panels) without forgetting the target. */
  update(delta: number, player: Point, show: boolean, animate: boolean): void {
    const target = this.target;
    if (!target) return;
    if (Math.hypot(player.x - target.approach.x, player.y - target.approach.y) <= WAYFINDING.arriveRadius) {
      this.target = null;
      this.hide();
      this.onChange(null, true);
      return;
    }
    this.clock += delta;
    this.sincePlan += delta;
    const moved = !this.planned || Math.hypot(player.x - this.planned.x, player.y - this.planned.y) >= WAYFINDING.replanPx;
    if (moved && this.sincePlan >= WAYFINDING.replanMs) {
      const raw = findPath(this.grid, player, target.approach);
      // Start the trail at the player's real feet, not the lattice point next to them.
      this.path = raw ? smoothPath(this.grid, [player, ...raw.slice(1)]) : [];
      this.planned = { ...player };
      this.sincePlan = 0;
    }
    if (!show) return this.hide();

    const points = trailPoints(this.path);
    while (this.dots.length < points.length) this.dots.push(this.scene.add.image(0, 0, DOT_KEY).setDepth(DOT_DEPTH));
    this.dots.forEach((dot, i) => {
      const p = points[i];
      if (!p) return dot.setVisible(false);
      // A soft wave running towards the destination.
      const wave = animate ? 0.5 + 0.5 * Math.sin(this.clock * 0.006 - i * 0.55) : 1;
      dot.setPosition(p.x, p.y).setAlpha(0.55 + 0.45 * wave).setVisible(true);
    });
    // Close by, the door's own glow and "E" prompt take over from the arrow.
    const near = Math.hypot(player.x - target.x, player.y - target.y) < WAYFINDING.glowFar;
    const bob = animate ? Math.round(Math.sin(this.clock * 0.005) * 2) : 0;
    this.arrow.setPosition(target.x, target.y - target.doorHeight - 6 + bob).setVisible(!near);
  }

  private hide(): void {
    for (const dot of this.dots) dot.setVisible(false);
    this.arrow.setVisible(false);
  }
}
