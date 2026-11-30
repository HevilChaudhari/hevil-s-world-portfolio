import Phaser from 'phaser';
import type { BuildingId } from '@/data/buildings';
import { DEPTH } from '../config/constants';
import { paintTexture } from '../assets/placeholders';
import { badgePointerPainter, nameTagPainter } from '../assets/placeholders/nameTag';
import { BUILDING_ART } from '../world/worldArt';
import { BADGE_PX, ensureBuildingBadge } from './buildingBadge';
import { edgePoint, spreadColumns } from './edgePoint';

/** On-screen size of one art pixel for the indicators, and the gap to the screen edge (screen px). */
const UI_SCALE = 2;
const EDGE_MARGIN = 12;
/** Extra room kept free at the bottom for the React controls bar / touch controls (screen px). */
const BOTTOM_INSET = 48;
/** ...and at the top for the title and Where to? button. */
const TOP_INSET = 44;
/** Badge radius, pointer scale and pointer distance from the badge centre (screen px). */
const BADGE_RADIUS = BADGE_PX / 2;
const POINTER_SCALE = 3;
const POINTER_DISTANCE = BADGE_RADIUS + 3 * POINTER_SCALE;

/** A badge that comes into view grows briefly (ms); the guided-to badge keeps breathing. */
const APPEAR_PULSE_MS = 700;
const APPEAR_PULSE = 0.3;
const TARGET_PULSE = 0.12;

interface Indicator {
  target: Target;
  /** Time left of the pulse played when the badge comes into view. */
  appearMs: number;
  shown: boolean;
  badge: Phaser.GameObjects.Image;
  pointer: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Image;
}

interface Target {
  building: BuildingId;
  name: string;
  /** World point the badge points at (the building's middle). */
  x: number;
  y: number;
}

/**
 * A round badge with a small picture of the building at the screen edge for
 * every portfolio building that is off screen, with a small pointer on its rim turned towards the building.
 * The building's name sits under the badge; clicking travels there. Drawn in screen
 * space: the objects ignore scrolling and undo the camera zoom (same idea as
 * the reveal overlay), so they stay crisp at UI_SCALE at any zoom.
 */
export class OffscreenIndicators {
  private readonly items: Indicator[];
  private clock = 0;

  constructor(scene: Phaser.Scene, targets: readonly Target[], onPick: (building: BuildingId) => void) {
    paintTexture(scene, 'ui-indicator-pointer', badgePointerPainter());
    const image = (key: string) => scene.add.image(0, 0, key).setScrollFactor(0).setDepth(DEPTH.prompt + 10).setVisible(false);
    this.items = targets.map((target) => {
      const labelKey = `ui-indicator-${target.building}`;
      paintTexture(scene, labelKey, nameTagPainter(target.name.toUpperCase()));
      const badgeKey = `ui-indicator-badge-${target.building}`;
      ensureBuildingBadge(scene, badgeKey, BUILDING_ART[target.building].texture);
      const item: Indicator = { target, appearMs: 0, shown: false, badge: image(badgeKey), pointer: image('ui-indicator-pointer'), label: image(labelKey).setDepth(DEPTH.prompt + 11) };
      item.badge
        .setInteractive({ useHandCursor: true })
        // Hovered: in front of its neighbours.
        .on('pointerover', () => [item.badge, item.pointer, item.label].forEach((o) => o.setDepth(o.depth + 20)))
        .on('pointerout', () => [item.badge, item.pointer, item.label].forEach((o) => o.setDepth(o.depth - 20)))
        .on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
          event.stopPropagation();
          onPick(target.building);
        });
      return item;
    });
  }

  /**
   * `ui` = canvas px per CSS px (uiScaleFor): the insets clear React's bars, which are sized in CSS px.
   * `guided` = the building the player is being shown the way to (its badge breathes).
   * `extraTop` = more room to leave at the top (CSS px), e.g. for React's "Heading to" chip.
   */
  update(camera: Phaser.Cameras.Scene2D.Camera, show: boolean, ui = 1, delta = 0, animate = true, guided: BuildingId | null = null, extraTop = 0): void {
    this.clock += delta;
    const topInset = (TOP_INSET + extraTop) * ui;
    const bottomInset = BOTTOM_INSET * ui;
    const margin = EDGE_MARGIN * ui;
    const z = camera.zoom;
    const w = camera.width;
    const h = camera.height;
    const cx = w / 2;
    const cy = h / 2;
    // Screen px -> position for a scrollFactor-0 object under this zoom.
    const toObject = (sx: number, sy: number) => ({ x: cx + (sx - cx) / z, y: cy + (sy - cy) / z });

    const placed: { item: Indicator; x: number; y: number; angle: number }[] = [];
    for (const item of this.items) {
      const sx = (item.target.x - camera.worldView.x) * z;
      const sy = (item.target.y - camera.worldView.y) * z;
      // On screen means on the whole canvas; badges themselves stay above the bottom bar.
      const onScreen = sx >= 0 && sx <= w && sy >= 0 && sy <= h;
      const inner = show && !onScreen ? edgePoint(w, h - topInset - bottomInset, sx, sy - topInset, margin + POINTER_DISTANCE) : null;
      const edge = inner && { ...inner, y: inner.y + topInset };
      if (!edge) {
        // Only coming back from on screen re-plays the pulse, not every panel closing.
        if (show) item.shown = false;
        item.badge.setVisible(false);
        item.pointer.setVisible(false);
        item.label.setVisible(false);
        continue;
      }
      placed.push({ item, ...edge });
    }
    // Each badge has its name under it (above it in the lower half of the screen, clear of the
    // controls bar).
    const LABEL_GAP = 3;
    const layout = placed.map((p) => {
      const lw = p.item.label.width * UI_SCALE;
      const lh = p.item.label.height * UI_SCALE;
      const upper = p.y < (h + topInset - bottomInset) / 2;
      const lx = Phaser.Math.Clamp(p.x, margin + lw / 2, w - margin - lw / 2);
      const left = Math.min(p.x - BADGE_RADIUS, lx - lw / 2);
      const right = Math.max(p.x + BADGE_RADIUS, lx + lw / 2);
      const top = upper ? p.y - BADGE_RADIUS : p.y - BADGE_RADIUS - LABEL_GAP - lh;
      const bottom = upper ? p.y + BADGE_RADIUS + LABEL_GAP + lh : p.y + BADGE_RADIUS;
      return { p, lw, lh, lx, upper, box: { x: left - 2, y: top - 2, w: right - left + 4, h: bottom - top + 4 } };
    });
    // Badges spread out instead of covering each other, inside the free area: those on the left and
    // right edges along their edge (vertically), those on the top and bottom edges sideways.
    const inset = margin + POINTER_DISTANCE + 1;
    const side = layout.map((l) => l.p.x <= inset || l.p.x >= w - inset);
    const spread = new Array<number>(layout.length).fill(0);
    const sideIdx = layout.flatMap((_, i) => (side[i] ? [i] : []));
    const rowIdx = layout.flatMap((_, i) => (side[i] ? [] : [i]));
    spreadColumns(
      sideIdx.map((i) => layout[i].box),
      topInset,
      h - bottomInset,
    ).forEach((d, k) => (spread[sideIdx[k]] = d));
    // Rows: the same layout with x and y swapped.
    const rowShift = spreadColumns(
      rowIdx.map((i) => ({ x: layout[i].box.y, y: layout[i].box.x, w: layout[i].box.h, h: layout[i].box.w })),
      margin,
      w - margin,
    );
    const offset = new Map(layout.map((l, i) => [l, spread[i]]));
    const shift = new Map(rowIdx.map((i, k) => [layout[i], rowShift[k]]));
    const scale = UI_SCALE / z;
    for (const l of layout) {
      const { p } = l;
      const dx = shift.get(l) ?? 0;
      const bx = p.x + dx;
      const by = p.y + (offset.get(l) ?? 0);
      const b = toObject(bx, by);
      const item = p.item;
      if (!item.shown) item.appearMs = animate ? APPEAR_PULSE_MS : 0;
      item.shown = true;
      item.appearMs = Math.max(0, item.appearMs - delta);
      const appear = item.appearMs > 0 ? APPEAR_PULSE * Math.sin(Math.PI * (1 - item.appearMs / APPEAR_PULSE_MS)) : 0;
      const guidedHere = item.target.building === guided;
      const breathe = guidedHere ? (animate ? TARGET_PULSE * (0.5 + 0.5 * Math.sin(this.clock * 0.006)) : TARGET_PULSE) : 0;
      item.badge.setPosition(b.x, b.y).setScale((1 + Math.max(appear, breathe)) / z).setVisible(true);
      const tip = toObject(bx + Math.cos(p.angle) * POINTER_DISTANCE, by + Math.sin(p.angle) * POINTER_DISTANCE);
      p.item.pointer.setPosition(tip.x, tip.y).setRotation(p.angle).setScale(POINTER_SCALE / z).setVisible(true);
      const ly = l.upper ? by + BADGE_RADIUS + LABEL_GAP + l.lh : by - BADGE_RADIUS - LABEL_GAP;
      const at = toObject(l.lx + dx, ly);
      p.item.label.setPosition(at.x, at.y).setScale(scale).setOrigin(0.5, 1).setVisible(true);
    }
  }
}
