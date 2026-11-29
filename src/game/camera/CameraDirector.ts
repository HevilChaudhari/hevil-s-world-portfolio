import Phaser from 'phaser';
import { EventBus } from '../systems/EventBus';
import { isGameplayMode, type CameraMode } from './cameraMode';
import { REGISTRY_KEYS } from '../config/constants';
import {
  DEFAULT_DISPLAY,
  computeZoomLevels,
  minVisibleWidthFor,
  uiScaleFor,
  type DisplayInfo,
  easeInOutCubic,
  easeInQuad,
  easeOutCubic,
  scrollForAnchor,
  snapZoom,
  stepZoom,
  type ZoomLevels,
} from './cameraZoom';
import { RevealOverlay } from './RevealOverlay';

/** Opening reveal length (circle grows past the screen edges while zooming out). */
const REVEAL_MS = 2600;
const WHEEL_ZOOM_MS = 180;
/** Pointer travel (CSS px) before a press counts as a camera drag; fingers wobble more than mice. */
const DRAG_THRESHOLD = 6;
const TOUCH_DRAG_THRESHOLD = 12;
/** A drag that ends this close (CSS px) to the follow position just resumes following. */
const RESUME_FOLLOW_DISTANCE = 24;
/** Player travel (world px) while the camera is panned on a touch screen before it glides back to follow. */
const TOUCH_REFOCUS_DISTANCE = 6;
/** Mouse wheels report ~100 per notch; trackpads report many small deltas. */
const WHEEL_STEP = 80;
/** Follow smoothing per 60 Hz frame; scaled by the real frame time so slow or uneven frames don't make the camera lag or surge. */
const FOLLOW_LERP = 0.12;
const FRAME_60_MS = 1000 / 60;
/** Deadzone (world px): small steps don't move the camera, so it never jitters. */
const DEADZONE = { width: 24, height: 16 };

interface Target {
  x: number;
  y: number;
}

interface Options {
  worldWidth: number;
  worldHeight: number;
  intro: boolean;
  reducedMotion: () => boolean;
}

interface Drag {
  id: number;
  startX: number;
  startY: number;
  scrollX: number;
  scrollY: number;
  moved: boolean;
}

interface Pinch {
  startDistance: number;
  startZoom: number;
  zoom: number;
  /** Last midpoint: canvas px and the world point under it at pinch start. */
  screen: Target;
  world: Target;
}

interface ZoomTween {
  from: number;
  to: number;
  elapsed: number;
  /** Keep this world point under this screen point (panned mode); otherwise zoom about the centre. */
  anchor?: { world: Target; screen: Target };
}

/**
 * Owns the main camera: the opening darkness and reveal, player follow, and
 * free exploration (mouse drag / wheel, touch drag / pinch) with a smooth
 * "focus on player". One state value (`CameraMode`) drives everything and is
 * mirrored to React over the EventBus.
 */
export class CameraDirector {
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private readonly overlay: RevealOverlay;
  private readonly unsubscribers: (() => void)[] = [];
  private mode: CameraMode;
  private levels!: ZoomLevels;
  /** Whole zoom steps the visitor chose relative to the gameplay zoom (kept across resizes). */
  private zoomOffset = 0;
  private revealElapsed = 0;
  private introRadius = 0;
  private lastAnchor = { x: -1, y: -1, radius: -1, viewHeight: -1 };
  private focusGlide: { from: Target; elapsed: number; duration: number } | null = null;
  private zoomTween: ZoomTween | null = null;
  private drag: Drag | null = null;
  private pinch: Pinch | null = null;
  private wheelAccumulator = 0;
  private readonly touches = new Map<number, Target>();
  /** Player position when the camera last left follow (touch: walking away glides it back). */
  private panStart: Target | null = null;
  /** Canvas width at the last viewport update: height-only resizes keep the zoom. */
  private viewWidth = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly target: Phaser.GameObjects.Sprite,
    private readonly options: Options,
  ) {
    this.camera = scene.cameras.main;
    this.camera.roundPixels = true;
    this.overlay = new RevealOverlay(scene);
    this.mode = options.intro ? 'intro' : 'gameplay';
    this.applyViewport();
    this.viewWidth = this.camera.width;

    if (this.mode === 'intro') {
      this.camera.setZoom(this.levels.intro);
      this.centerOnTarget();
    } else {
      this.overlay.setVisible(false);
      this.camera.setZoom(this.levels.gameplay);
      this.follow();
    }
    this.scene.input.setDefaultCursor(this.mode === 'intro' ? 'default' : 'grab');

    this.listen();
    EventBus.emit('camera-mode', this.mode);
  }

  /** Player input is ignored during the intro and the reveal. */
  get allowsGameplay(): boolean {
    return isGameplayMode(this.mode);
  }

  /** Canvas px per CSS px for screen-space UI (insets, thresholds); see uiScaleFor. */
  get uiScale(): number {
    return uiScaleFor(this.display);
  }

  private get display(): DisplayInfo {
    return (this.scene.registry.get(REGISTRY_KEYS.display) as DisplayInfo | undefined) ?? DEFAULT_DISPLAY;
  }

  /** Call once per frame after the player moved. */
  update(time: number, delta: number): void {
    const animate = !this.options.reducedMotion();
    if (this.zoomTween) this.stepZoomTween(delta);
    const lerp = 1 - (1 - FOLLOW_LERP) ** (Math.min(delta, 100) / FRAME_60_MS);
    this.camera.setLerp(lerp, lerp);
    this.refocusIfWalkingAway();

    switch (this.mode) {
      case 'intro':
        this.camera.setZoom(this.levels.intro);
        this.centerOnTarget();
        this.drawOverlay(this.introRadius, time, animate, true);
        this.emitAnchor();
        break;
      case 'revealing':
        this.stepReveal(time, delta, animate);
        break;
      case 'focusing':
        this.stepFocus(delta);
        break;
      default:
        break;
    }
  }

  /** Fast travel / teleport: skip any intro and look at the player straight away. */
  snapToPlayer(): void {
    this.zoomTween = null;
    this.focusGlide = null;
    this.endDrag();
    if (!this.allowsGameplay) {
      this.finishReveal();
      return;
    }
    this.follow();
    this.setMode('gameplay');
  }

  /**
   * Touch: a stray finger on the village pans the camera and stops it following,
   * and with the d-pad there is no mouse handy to press "Focus". Once the player
   * walks a few steps, glide back and follow again.
   */
  private refocusIfWalkingAway(): void {
    if (this.mode !== 'panned' || !this.display.touch || this.drag?.moved || this.pinch || this.zoomTween) return;
    if (!this.panStart) {
      this.panStart = { x: this.target.x, y: this.target.y };
      return;
    }
    if (Math.hypot(this.target.x - this.panStart.x, this.target.y - this.panStart.y) >= TOUCH_REFOCUS_DISTANCE) this.startFocus();
  }

  // ---- intro & reveal ----------------------------------------------------

  private startReveal(): void {
    if (this.mode !== 'intro') return;
    if (this.options.reducedMotion()) {
      this.finishReveal();
      return;
    }
    this.revealElapsed = 0;
    this.setMode('revealing');
  }

  private stepReveal(time: number, delta: number, animate: boolean): void {
    this.revealElapsed += delta;
    const p = Math.min(1, this.revealElapsed / REVEAL_MS);
    const zoom = this.levels.intro + (this.levels.gameplay - this.levels.intro) * easeInOutCubic(p);
    this.camera.setZoom(zoom);
    this.centerOnTarget();
    if (p >= 1) {
      this.finishReveal();
      return;
    }
    const centre = this.targetOnScreen();
    const far = this.farthestCorner(centre.x, centre.y) + 48;
    const radius = this.introRadius + (far - this.introRadius) * easeInQuad(p);
    this.drawOverlay(radius, time, animate, p < 0.5);
  }

  private finishReveal(): void {
    this.overlay.setVisible(false);
    this.zoomOffset = 0;
    this.camera.setZoom(this.levels.gameplay);
    this.follow();
    this.scene.input.setDefaultCursor('grab');
    this.setMode('gameplay');
  }

  private drawOverlay(radius: number, time: number, animate: boolean, motes: boolean): void {
    const centre = this.targetOnScreen();
    this.overlay.draw(this.camera, centre.x, centre.y, radius, time, animate, motes);
  }

  private emitAnchor(): void {
    const { x, y } = this.targetOnScreen();
    const radius = this.introRadius;
    const viewHeight = this.camera.height;
    const last = this.lastAnchor;
    const same = Math.abs(last.x - x) < 0.5 && Math.abs(last.y - y) < 0.5 && last.radius === radius && last.viewHeight === viewHeight;
    if (same) return;
    this.lastAnchor = { x, y, radius, viewHeight };
    EventBus.emit('intro-anchor', this.lastAnchor);
  }

  // ---- follow & focus ----------------------------------------------------

  private follow(): void {
    this.camera.startFollow(this.target, true, FOLLOW_LERP, FOLLOW_LERP);
    this.camera.setDeadzone(DEADZONE.width, DEADZONE.height);
  }

  private startFocus(): void {
    if (this.mode !== 'panned') return;
    this.endDrag();
    const from = { x: this.camera.scrollX, y: this.camera.scrollY };
    const distance = Math.hypot(from.x - this.followScrollX(), from.y - this.followScrollY()) * this.camera.zoom;
    if (this.options.reducedMotion() || distance < 1) {
      this.follow();
      this.setMode('gameplay');
      return;
    }
    this.focusGlide = { from, elapsed: 0, duration: Phaser.Math.Clamp(350 + distance * 0.35, 450, 1000) };
    this.setMode('focusing');
  }

  private stepFocus(delta: number): void {
    const glide = this.focusGlide;
    if (!glide) return;
    glide.elapsed += delta;
    const t = easeInOutCubic(Math.min(1, glide.elapsed / glide.duration));
    // The target is re-read every frame, so a player who keeps walking is still met.
    this.camera.scrollX = glide.from.x + (this.followScrollX() - glide.from.x) * t;
    this.camera.scrollY = glide.from.y + (this.followScrollY() - glide.from.y) * t;
    if (t >= 1) {
      this.focusGlide = null;
      this.follow();
      this.setMode('gameplay');
    }
  }

  /** Clamped scroll that centres the player (what follow converges to). */
  private followScrollX(): number {
    return this.camera.clampX(this.target.x - this.camera.width / 2);
  }

  private followScrollY(): number {
    return this.camera.clampY(this.target.y - this.camera.height / 2);
  }

  private centerOnTarget(): void {
    this.camera.stopFollow();
    this.camera.scrollX = this.followScrollX();
    this.camera.scrollY = this.followScrollY();
  }

  private enterPanned(): void {
    if (this.mode === 'panned') return;
    this.panStart = { x: this.target.x, y: this.target.y };
    this.focusGlide = null;
    this.camera.stopFollow();
    this.setMode('panned');
  }

  // ---- pointer: drag, pinch, wheel ----------------------------------------

  private onPointerDown = (pointer: Phaser.Input.Pointer): void => {
    if (!this.allowsGameplay) return;
    if (pointer.wasTouch) {
      this.touches.set(pointer.id, { x: pointer.x, y: pointer.y });
      if (this.touches.size === 2) {
        this.startPinch();
        return;
      }
      if (this.touches.size > 2) return;
    } else if (pointer.button !== 0) {
      return;
    }
    this.drag = { id: pointer.id, startX: pointer.x, startY: pointer.y, scrollX: this.camera.scrollX, scrollY: this.camera.scrollY, moved: false };
  };

  private onPointerMove = (pointer: Phaser.Input.Pointer): void => {
    if (pointer.wasTouch && this.touches.has(pointer.id)) this.touches.set(pointer.id, { x: pointer.x, y: pointer.y });
    if (this.pinch) {
      this.movePinch();
      return;
    }
    const drag = this.drag;
    if (!drag || drag.id !== pointer.id || !pointer.isDown) return;
    const dx = pointer.x - drag.startX;
    const dy = pointer.y - drag.startY;
    if (!drag.moved) {
      const threshold = (pointer.wasTouch ? TOUCH_DRAG_THRESHOLD : DRAG_THRESHOLD) * this.uiScale;
      if (Math.hypot(dx, dy) < threshold) return;
      drag.moved = true;
      // Start from where the camera is now (follow may have moved it since the press).
      drag.scrollX = this.camera.scrollX + dx / this.camera.zoom;
      drag.scrollY = this.camera.scrollY + dy / this.camera.zoom;
      this.enterPanned();
      this.scene.input.setDefaultCursor('grabbing');
    }
    this.camera.scrollX = this.camera.clampX(drag.scrollX - dx / this.camera.zoom);
    this.camera.scrollY = this.camera.clampY(drag.scrollY - dy / this.camera.zoom);
  };

  private onPointerUp = (pointer: Phaser.Input.Pointer): void => {
    if (pointer.wasTouch) this.touches.delete(pointer.id);
    if (this.pinch) {
      this.endPinch();
      return;
    }
    if (this.drag?.id !== pointer.id) return;
    // Measure "walking away" from where the player is when the finger lifts.
    if (this.panStart) this.panStart = { x: this.target.x, y: this.target.y };
    const moved = this.drag.moved;
    this.endDrag();
    // A tiny nudge that left the camera where follow would put it: keep following.
    if (moved && this.mode === 'panned' && this.distanceFromFollow() < RESUME_FOLLOW_DISTANCE * this.uiScale) {
      this.follow();
      this.setMode('gameplay');
    }
  };

  private endDrag(): void {
    this.drag = null;
    if (this.allowsGameplay) this.scene.input.setDefaultCursor('grab');
  }

  private startPinch(): void {
    this.drag = null;
    const [a, b] = [...this.touches.values()];
    const screen = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    this.zoomTween = null;
    this.pinch = {
      startDistance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      startZoom: this.camera.zoom,
      zoom: this.camera.zoom,
      screen,
      world: this.screenToWorld(screen),
    };
  }

  private movePinch(): void {
    const pinch = this.pinch;
    if (!pinch || this.touches.size < 2) return;
    const [a, b] = [...this.touches.values()];
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    pinch.screen = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    pinch.zoom = Phaser.Math.Clamp((pinch.startZoom * distance) / pinch.startDistance, this.levels.min - 0.4, this.levels.max + 0.4);
    if (Math.abs(pinch.zoom - pinch.startZoom) > 0.05 || this.mode === 'panned') this.enterPanned();
    if (this.mode !== 'panned') return;
    this.camera.setZoom(pinch.zoom);
    this.anchorAt(pinch.world, pinch.screen, pinch.zoom);
  }

  private endPinch(): void {
    const pinch = this.pinch;
    this.pinch = null;
    this.touches.clear();
    if (!pinch || this.mode !== 'panned') return;
    const to = snapZoom(pinch.zoom, this.levels);
    this.zoomOffset = to - this.levels.gameplay;
    this.zoomTween = { from: pinch.zoom, to, elapsed: 0, anchor: { world: this.screenToWorld(pinch.screen), screen: pinch.screen } };
  }

  private onWheel = (pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number): void => {
    if (!this.allowsGameplay || this.pinch) return;
    this.wheelAccumulator += dy;
    if (Math.abs(this.wheelAccumulator) < WHEEL_STEP) return;
    const direction = this.wheelAccumulator < 0 ? 1 : -1;
    this.wheelAccumulator = 0;
    const from = this.camera.zoom;
    const to = stepZoom(this.zoomTween?.to ?? from, direction, this.levels);
    if (to === (this.zoomTween?.to ?? from)) return;
    this.zoomOffset = to - this.levels.gameplay;
    // While exploring, zoom about the pointer; while following, the player stays centred.
    const screen = { x: pointer.x, y: pointer.y };
    const anchor = this.mode === 'panned' ? { world: this.screenToWorld(screen), screen } : undefined;
    this.zoomTween = { from, to, elapsed: 0, anchor };
  };

  private stepZoomTween(delta: number): void {
    const tween = this.zoomTween;
    if (!tween) return;
    tween.elapsed += delta;
    const t = this.options.reducedMotion() ? 1 : easeOutCubic(Math.min(1, tween.elapsed / WHEEL_ZOOM_MS));
    const zoom = tween.from + (tween.to - tween.from) * t;
    this.camera.setZoom(zoom);
    if (tween.anchor && this.mode === 'panned') this.anchorAt(tween.anchor.world, tween.anchor.screen, zoom);
    if (t >= 1) this.zoomTween = null;
  }

  // ---- geometry ------------------------------------------------------------

  /** Recomputes zoom levels and bounds for the current canvas size. */
  private applyViewport(): void {
    const { width, height } = this.camera;
    const { worldWidth, worldHeight } = this.options;
    this.levels = computeZoomLevels(width, height, worldWidth, worldHeight, minVisibleWidthFor(this.display));
    this.camera.setBounds(0, 0, worldWidth, worldHeight);
    const ui = this.uiScale;
    this.introRadius = Phaser.Math.Clamp(Math.min(width, height) * 0.24, 70 * ui, 240 * ui);
  }

  private onResize = (gameSize: Phaser.Structs.Size): void => {
    const previousZoom = this.zoomTween?.to ?? this.camera.zoom;
    const heightOnly = gameSize.width === this.viewWidth;
    this.camera.setSize(gameSize.width, gameSize.height);
    this.applyViewport();
    this.viewWidth = gameSize.width;
    this.zoomTween = null;
    // Mobile browser bars and on-screen keyboards change only the height: keep the view as it is.
    if (heightOnly && this.mode !== 'intro' && this.mode !== 'revealing' && Number.isInteger(previousZoom) && previousZoom >= this.levels.min && previousZoom <= this.levels.max) {
      this.zoomOffset = previousZoom - this.levels.gameplay;
      this.camera.setZoom(previousZoom);
      if (this.mode === 'panned') {
        this.camera.scrollX = this.camera.clampX(this.camera.scrollX);
        this.camera.scrollY = this.camera.clampY(this.camera.scrollY);
      }
      return;
    }
    if (this.mode === 'intro') {
      this.camera.setZoom(this.levels.intro);
      this.centerOnTarget();
    } else if (this.mode !== 'revealing') {
      const zoom = Phaser.Math.Clamp(this.levels.gameplay + this.zoomOffset, this.levels.min, this.levels.max);
      this.zoomOffset = zoom - this.levels.gameplay;
      this.camera.setZoom(zoom);
      if (this.mode === 'panned') {
        this.camera.scrollX = this.camera.clampX(this.camera.scrollX);
        this.camera.scrollY = this.camera.clampY(this.camera.scrollY);
      }
    }
  };

  private worldViewX(zoom = this.camera.zoom): number {
    return this.camera.scrollX + this.camera.width / 2 - this.camera.width / (2 * zoom);
  }

  private worldViewY(zoom = this.camera.zoom): number {
    return this.camera.scrollY + this.camera.height / 2 - this.camera.height / (2 * zoom);
  }

  private targetOnScreen(): Target {
    const zoom = this.camera.zoom;
    return { x: (this.target.x - this.worldViewX()) * zoom, y: (this.target.y - this.worldViewY()) * zoom };
  }

  private screenToWorld(screen: Target): Target {
    const zoom = this.camera.zoom;
    return { x: this.worldViewX() + screen.x / zoom, y: this.worldViewY() + screen.y / zoom };
  }

  private anchorAt(world: Target, screen: Target, zoom: number): void {
    this.camera.scrollX = this.camera.clampX(scrollForAnchor(world.x, screen.x, zoom, this.camera.width));
    this.camera.scrollY = this.camera.clampY(scrollForAnchor(world.y, screen.y, zoom, this.camera.height));
  }

  private distanceFromFollow(): number {
    const zoom = this.camera.zoom;
    return Math.hypot(this.camera.scrollX - this.followScrollX(), this.camera.scrollY - this.followScrollY()) * zoom;
  }

  private farthestCorner(x: number, y: number): number {
    const { width: w, height: h } = this.camera;
    return Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y));
  }

  // ---- wiring --------------------------------------------------------------

  private setMode(mode: CameraMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    EventBus.emit('camera-mode', mode);
  }

  private listen(): void {
    const input = this.scene.input;
    input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown);
    input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove);
    input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp);
    input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp);
    input.on(Phaser.Input.Events.POINTER_WHEEL, this.onWheel);
    this.scene.scale.on(Phaser.Scale.Events.RESIZE, this.onResize);
    this.unsubscribers.push(
      EventBus.on('ui-intro-start', () => this.startReveal()),
      EventBus.on('ui-camera-focus', () => this.startFocus()),
    );

    const cleanup = () => {
      input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown);
      input.off(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove);
      input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp);
      input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp);
      input.off(Phaser.Input.Events.POINTER_WHEEL, this.onWheel);
      this.scene.scale.off(Phaser.Scale.Events.RESIZE, this.onResize);
      this.unsubscribers.splice(0).forEach((off) => off());
    };
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.scene.events.once(Phaser.Scenes.Events.DESTROY, cleanup);
  }
}
