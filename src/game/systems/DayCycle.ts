import Phaser from 'phaser';
import { DEPTH, REGISTRY_KEYS } from '../config/constants';
import { TEXTURE_KEYS } from '../config/assetKeys';
import { LIGHT_CELL, paintLightMap, type WorldLight } from '../world/lightMap';
import {
  PHASE_FADE_MS,
  PHASE_LEVELS,
  PHASE_LOOKS,
  blendLevels,
  blendLook,
  lookMultiplier,
  phaseAt,
  type DayPhase,
  type PhaseLevels,
  type PhaseLook,
} from '../world/timeOfDay';
import { EventBus } from './EventBus';

/** How often (ms) the clock is checked for a new phase. */
const CHECK_EVERY_MS = 1000;
/** While fading, the light map is redrawn at most this often (it changes slowly; each redraw is a texture upload). */
const REDRAW_EVERY_MS = 120;
/** Texture key of the light map (kept out of the shared atlas: it is redrawn). */
export const LIGHT_MAP_KEY = 'fx-lightmap';
/** Warm colour of lit window glass. */
const LIT_GLASS = 0xffc65a;
/** Lights with a pool at least this big (lamps, fires) also get a warm halo drawn over the lighting. */
const HALO_MIN_RADIUS = 16;

/** Warm glass drawn over a window pane at night, sorted with its building. */
export interface LitPane {
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number;
}

interface Options {
  worldWidth: number;
  worldHeight: number;
  /** Windows, lamps and fires (world px). */
  lights: readonly WorldLight[];
  panes: readonly LitPane[];
  /** Fixed phase (dev `?time=` / debug button); null follows the clock. */
  override: DayPhase | null;
  reducedMotion: () => boolean;
  /** Clock (injectable for checks). */
  now?: () => Date;
}

/**
 * Village lighting by time of day (world/timeOfDay.ts).
 *
 * A light map (world/lightMap.ts) covers the whole map in MULTIPLY blend at
 * DEPTH.lighting: everything below it (tiles, buildings, characters, leaves) is
 * tinted by the phase, except pools of warm light around windows, lamps and
 * fires at evening and night, which light whatever stands in them. Lit window
 * glass is drawn with each building (same depth), so people walking in front
 * still cover it. Name tags, prompts and badges sit above the lighting.
 *
 * The phase follows the visitor's clock (checked once a second, so a village
 * left paused behind a page catches up when shown) and fades in over
 * PHASE_FADE_MS (instantly under reduced motion). The phase is in the registry
 * (REGISTRY_KEYS.dayPhase) and announced as `day-phase`; `levels` tells the
 * other effects (systems/DayEffects.ts) how strong they are right now.
 */
export class DayCycle {
  private readonly map: Phaser.GameObjects.Image;
  private readonly canvas: Phaser.Textures.CanvasTexture;
  private readonly pixels: ImageData;
  private readonly panes: Phaser.GameObjects.Image[];
  /** Additive warm halos over lamps and fires: the lighting can only darken, these add the warm light. */
  private readonly halos: Phaser.GameObjects.Image[];
  private readonly now: () => Date;
  private override: DayPhase | null;
  private phase: DayPhase;
  /** What is on screen now, and the fade towards the current phase. */
  private shown: { look: PhaseLook; levels: PhaseLevels };
  private fade: { from: { look: PhaseLook; levels: PhaseLevels }; elapsed: number } | null = null;
  private sinceCheck = 0;
  private sinceRedraw = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: Options,
  ) {
    this.now = options.now ?? (() => new Date());
    this.override = options.override;
    const cols = Math.ceil(options.worldWidth / LIGHT_CELL);
    const rows = Math.ceil(options.worldHeight / LIGHT_CELL);
    const canvas = scene.textures.exists(LIGHT_MAP_KEY) ? (scene.textures.get(LIGHT_MAP_KEY) as Phaser.Textures.CanvasTexture) : scene.textures.createCanvas(LIGHT_MAP_KEY, cols, rows);
    if (!canvas) throw new Error('DayCycle: could not create the light map');
    this.canvas = canvas;
    this.pixels = canvas.getContext().createImageData(cols, rows);
    this.map = scene.add.image(0, 0, LIGHT_MAP_KEY).setOrigin(0, 0).setScale(LIGHT_CELL).setDepth(DEPTH.lighting).setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.panes = options.panes.map((p) =>
      scene.add.image(p.x, p.y, TEXTURE_KEYS.fxPixel).setOrigin(0, 0).setDisplaySize(p.w, p.h).setTint(LIT_GLASS).setDepth(p.depth).setVisible(false),
    );

    this.halos = options.lights
      .filter((l) => l.radius >= HALO_MIN_RADIUS)
      .map((l) =>
        scene.add
          .image(Math.round(l.x + l.w / 2), Math.round(l.y + l.h / 2), TEXTURE_KEYS.fxGlow)
          .setDepth(DEPTH.lighting + 1)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setVisible(false),
      );

    this.phase = this.currentPhase();
    this.shown = { look: PHASE_LOOKS[this.phase], levels: PHASE_LEVELS[this.phase] };
    this.redraw();
    this.announce();

    // The debug time button exists only in dev builds.
    if (import.meta.env.DEV) {
      const off = EventBus.on('ui-debug-time', ({ phase }) => this.setOverride(phase));
      scene.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
      scene.events.once(Phaser.Scenes.Events.DESTROY, off);
    }
  }

  get current(): DayPhase {
    return this.phase;
  }

  /** How strong the lights, night life and mist are right now (faded with the tint). */
  get levels(): PhaseLevels {
    return this.shown.levels;
  }

  update(deltaMs: number): void {
    this.sinceCheck += deltaMs;
    if (this.sinceCheck >= CHECK_EVERY_MS) {
      this.sinceCheck = 0;
      this.checkPhase();
    }
    if (!this.fade) return;
    this.fade.elapsed += deltaMs;
    this.sinceRedraw += deltaMs;
    const t = this.options.reducedMotion() ? 1 : Math.min(1, this.fade.elapsed / PHASE_FADE_MS);
    const target = { look: PHASE_LOOKS[this.phase], levels: PHASE_LEVELS[this.phase] };
    this.shown = { look: blendLook(this.fade.from.look, target.look, t), levels: blendLevels(this.fade.from.levels, target.levels, t) };
    if (t >= 1) {
      this.fade = null;
      this.shown = target;
    }
    if (t >= 1 || this.sinceRedraw >= REDRAW_EVERY_MS) this.redraw();
  }

  /** Debugging: pin a phase (null = follow the clock again). */
  setOverride(phase: DayPhase | null): void {
    this.override = phase;
    this.checkPhase();
  }

  private checkPhase(): void {
    const next = this.currentPhase();
    if (next === this.phase) return;
    this.phase = next;
    this.fade = { from: this.shown, elapsed: 0 };
    this.announce();
  }

  private currentPhase(): DayPhase {
    return this.override ?? phaseAt(this.now());
  }

  private redraw(): void {
    this.sinceRedraw = 0;
    const base = lookMultiplier(this.shown.look);
    const { lights } = this.shown.levels;
    const plain = lights <= 0 && base.every((c) => c >= 0.999);
    this.map.setVisible(!plain);
    for (const glass of [...this.panes, ...this.halos]) glass.setVisible(lights > 0).setAlpha(lights);
    if (plain) return;
    const { width, height } = this.pixels;
    paintLightMap(this.pixels.data, width, height, base, lights, this.options.lights);
    this.canvas.getContext().putImageData(this.pixels, 0, 0);
    this.canvas.refresh();
  }

  private announce(): void {
    this.scene.registry.set(REGISTRY_KEYS.dayPhase, this.phase);
    EventBus.emit('day-phase', this.phase);
  }
}
