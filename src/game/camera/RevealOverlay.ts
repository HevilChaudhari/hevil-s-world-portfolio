import Phaser from 'phaser';
import { DEPTH, PALETTE } from '../config/constants';

/** Darkness outside the circle. */
const DARK = 0x07090a;
/** Lantern-warm rim light. */
const GLOW = PALETTE.flowerYellow;
const GLOW_CORE = 0xfff3c4;
/** Screen px over which the darkness fades in outside the rim. */
const FEATHER = 28;
const FEATHER_BANDS = 7;
const MOTE_COUNT = 14;

interface Mote {
  /** Angle and distance from the centre as a fraction of the radius. */
  angle: number;
  dist: number;
  speed: number;
  phase: number;
}

/**
 * Full-screen darkness with a glowing circular window, drawn over the live
 * village (no copy of the world, no second scene). It lives in the main camera
 * with scrollFactor 0 and an inverse-zoom transform, so its local coordinates
 * are plain canvas pixels whatever the camera zoom is.
 *
 * The darkness is a ring of quads from the circle out past the farthest screen
 * corner, so it costs a few hundred triangles and is only drawn while visible.
 */
export class RevealOverlay {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly motes: Mote[];

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.overlay);
    this.motes = Array.from({ length: MOTE_COUNT }, (_, i) => ({
      angle: (i / MOTE_COUNT) * Math.PI * 2 + (i % 3) * 0.7,
      dist: 0.25 + ((i * 37) % 60) / 100,
      speed: 0.08 + ((i * 13) % 10) / 100,
      phase: i * 1.3,
    }));
  }

  setVisible(visible: boolean): void {
    this.graphics.setVisible(visible);
    if (!visible) this.graphics.clear();
  }

  /**
   * Redraws the overlay. (cx, cy, radius) are canvas pixels; `time` drives the
   * idle pulse and drifting motes (pass animate = false to keep it still).
   */
  draw(camera: Phaser.Cameras.Scene2D.Camera, cx: number, cy: number, radius: number, time: number, animate: boolean, motes: boolean): void {
    const g = this.graphics;
    const { width, height, zoom } = camera;
    // Undo the camera zoom (which scales about the view centre) so 1 local unit = 1 canvas px.
    g.setScale(1 / zoom).setPosition((width / 2) * (1 - 1 / zoom), (height / 2) * (1 - 1 / zoom));
    g.clear();

    const pulse = animate ? Math.sin(time / 650) : 0;
    const r = Math.max(0, radius + pulse * 2);
    const far = Math.max(Math.hypot(cx, cy), Math.hypot(width - cx, cy), Math.hypot(cx, height - cy), Math.hypot(width - cx, height - cy)) + FEATHER + 8;
    const segments = Phaser.Math.Clamp(Math.round(r / 4), 48, 180);

    // Soft inner light so the window reads as lit, not cut out.
    ring(g, cx, cy, r * 0.82, r, GLOW, 0.05 + 0.02 * pulse, segments);
    // Darkness: feathered bands, then solid out past the corners.
    if (r + FEATHER < far) {
      for (let i = 0; i < FEATHER_BANDS; i++) {
        const a = (i + 1) / (FEATHER_BANDS + 1);
        ring(g, cx, cy, r + (i * FEATHER) / FEATHER_BANDS, r + ((i + 1) * FEATHER) / FEATHER_BANDS, DARK, a * a * 0.7 + a * 0.3, segments);
      }
      ring(g, cx, cy, r + FEATHER, far, DARK, 1, segments);
    }
    // Glowing boundary: wide faint halo, then a bright thin rim.
    ring(g, cx, cy, r - 6, r + 14, GLOW, 0.1 + 0.03 * pulse, segments);
    ring(g, cx, cy, r - 2, r + 4, GLOW, 0.28, segments);
    ring(g, cx, cy, r - 1, r + 1.5, GLOW_CORE, 0.75, segments);

    if (motes && r > 20) this.drawMotes(cx, cy, r, time, animate);
  }

  /** A few drifting fireflies inside the circle. */
  private drawMotes(cx: number, cy: number, r: number, time: number, animate: boolean): void {
    const g = this.graphics;
    const t = animate ? time / 1000 : 0;
    const size = Math.max(2, Math.round(r / 70));
    for (const m of this.motes) {
      const a = m.angle + t * m.speed;
      const d = r * (m.dist + 0.08 * Math.sin(t * 0.9 + m.phase));
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d * 0.8 - ((t * 6 + m.phase * 20) % 30);
      const twinkle = 0.35 + 0.35 * (1 + Math.sin(t * 2.3 + m.phase)) * 0.5;
      g.fillStyle(GLOW_CORE, twinkle);
      g.fillRect(Math.round(x), Math.round(y), size, size);
    }
  }

  destroy(): void {
    this.graphics.destroy();
  }
}

/** Fills the annulus between two radii as quads (Phaser Graphics has no holes). */
function ring(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  color: number,
  alpha: number,
  segments: number,
): void {
  if (outer <= 0 || alpha <= 0) return;
  const r0 = Math.max(0, inner);
  // Outer vertices sit a little further out so straight edges still cover the circle.
  const r1 = outer / Math.cos(Math.PI / segments);
  g.fillStyle(color, Math.min(1, alpha));
  const step = (Math.PI * 2) / segments;
  let ca = 1;
  let sa = 0;
  for (let i = 1; i <= segments; i++) {
    const cb = Math.cos(i * step);
    const sb = Math.sin(i * step);
    const ax = cx + ca * r0;
    const ay = cy + sa * r0;
    const bx = cx + cb * r0;
    const by = cy + sb * r0;
    const ox = cx + ca * r1;
    const oy = cy + sa * r1;
    const px = cx + cb * r1;
    const py = cy + sb * r1;
    g.fillTriangle(ax, ay, ox, oy, px, py);
    if (r0 > 0) g.fillTriangle(ax, ay, px, py, bx, by);
    ca = cb;
    sa = sb;
  }
}
