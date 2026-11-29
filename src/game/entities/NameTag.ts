import Phaser from 'phaser';
import { DEPTH } from '../config/constants';
import { paintTexture } from '../assets/placeholders';
import { nameTagPainter, speechBubblePainter } from '../assets/placeholders/nameTag';
import { stackTags, type TagBox } from './tagLayout';

/** Name tags and speech bubbles float above the world, below the interaction prompt. */
const TAG_DEPTH = DEPTH.prompt - 20;
const BUBBLE_DEPTH = DEPTH.prompt - 10;

/** Anything the tag layer positions: name tags and speech bubbles. */
interface Placeable {
  box(): TagBox | null;
  apply(lift: number): void;
}

/** One per scene: after everything has moved, lifts tags of characters further back so no two overlap. */
class TagLayer {
  readonly tags: Placeable[] = [];

  constructor(scene: Phaser.Scene) {
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.layout, this);
    const off = () => scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.layout, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
    scene.events.once(Phaser.Scenes.Events.DESTROY, off);
  }

  private layout(): void {
    const active = this.tags.map((t) => ({ t, box: t.box() })).filter((e): e is { t: Placeable; box: TagBox } => e.box !== null);
    const lifted = stackTags(active.map((e) => e.box));
    active.forEach((e, i) => e.t.apply(lifted[i]));
  }
}

const layers = new WeakMap<Phaser.Scene, TagLayer>();
function layerFor(scene: Phaser.Scene): TagLayer {
  let layer = layers.get(scene);
  if (!layer) {
    layer = new TagLayer(scene);
    layers.set(scene, layer);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => layers.delete(scene));
  }
  return layer;
}

/** A character's name above its head (pixel font; texture generated once per name). */
export class NameTag {
  private readonly image: Phaser.GameObjects.Image;
  private x = 0;
  private y = 0;

  constructor(scene: Phaser.Scene, name: string, player = false) {
    const key = `name-tag-${player ? 'player-' : ''}${name}`;
    paintTexture(scene, key, nameTagPainter(name.toUpperCase(), player));
    this.image = scene.add.image(0, 0, key).setOrigin(0.5, 1).setDepth(TAG_DEPTH);
    layerFor(scene).tags.push(this);
  }

  /** (x, y) = bottom centre of the tag, right above the head. */
  place(x: number, y: number): void {
    this.x = Math.round(x);
    this.y = Math.round(y);
  }

  setVisible(visible: boolean): void {
    this.image.setVisible(visible);
  }

  /** Top edge of the tag before the tag layer lifts it (a TagMark placed here is stacked right above it). */
  get baseTop(): number {
    return this.y - this.image.height;
  }

  box(): TagBox | null {
    if (!this.image.visible) return null;
    return { x: this.x - this.image.width / 2, y: this.y - this.image.height, w: this.image.width, h: this.image.height };
  }

  /** Final position: lifted by `lift` px; characters in front draw their tag on top. */
  apply(lift: number): void {
    this.image.setPosition(this.x, this.y - lift).setDepth(TAG_DEPTH + this.y / 10000);
  }
}

/**
 * A small icon floating above a name tag (the "!" over villagers who give
 * directions). Part of the tag layer, so it stays clear of other tags and
 * speech bubbles rise above it. `bob` only moves the picture, not its box.
 */
export class TagMark {
  private readonly image: Phaser.GameObjects.Image;
  private x = 0;
  private y = 0;
  private bob = 0;

  constructor(scene: Phaser.Scene, texture: string) {
    this.image = scene.add.image(0, 0, texture).setOrigin(0.5, 1).setDepth(TAG_DEPTH + 1);
    layerFor(scene).tags.push(this);
  }

  /** (x, y) = bottom centre, i.e. the top of the tag it belongs to. */
  place(x: number, y: number, bob = 0): void {
    this.x = Math.round(x);
    this.y = Math.round(y);
    this.bob = Math.round(bob);
  }

  setVisible(visible: boolean): void {
    this.image.setVisible(visible);
  }

  get visible(): boolean {
    return this.image.visible;
  }

  box(): TagBox | null {
    if (!this.image.visible) return null;
    return { x: this.x - this.image.width / 2, y: this.y - this.image.height - 1, w: this.image.width, h: this.image.height };
  }

  apply(lift: number): void {
    this.image.setPosition(this.x, this.y - 1 - lift + this.bob);
  }
}

/** A speech bubble that can show one line at a time; it rises above any name tags it would cover. */
export class SpeechBubble {
  private image: Phaser.GameObjects.Image | null = null;
  private x = 0;
  private y = 0;

  constructor(private readonly scene: Phaser.Scene) {
    layerFor(scene).tags.push(this);
  }

  say(text: string): void {
    const key = `speech-${text}`;
    paintTexture(this.scene, key, speechBubblePainter(text));
    if (this.image) this.image.setTexture(key).setVisible(true);
    else this.image = this.scene.add.image(0, 0, key).setOrigin(0.5, 1).setDepth(BUBBLE_DEPTH);
  }

  hide(): void {
    this.image?.setVisible(false);
  }

  /** (x, y) = tip of the tail. */
  place(x: number, y: number): void {
    this.x = Math.round(x);
    this.y = Math.round(y);
  }

  box(): TagBox | null {
    if (!this.image?.visible) return null;
    return { x: this.x - this.image.width / 2, y: this.y - this.image.height, w: this.image.width, h: this.image.height, last: true };
  }

  apply(lift: number): void {
    this.image?.setPosition(this.x, this.y - lift);
  }
}
