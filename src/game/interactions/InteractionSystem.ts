import Phaser from 'phaser';
import type { DialogueId } from '@/data/dialogues';
import { DEPTH } from '../config/constants';
import { TEXTURE_KEYS } from '../config/assetKeys';
import { FACING_VECTOR, type Facing } from '../entities/facing';
import { EventBus } from '../systems/EventBus';
import type { InteractableKind, InteractionFocus } from './types';

/** An interactable resolved to world coordinates and behaviour. */
export interface PlacedInteractable {
  id: string;
  kind: InteractableKind;
  label: string;
  /** Dialogue to open; interactables with an `action` (benches) may have none. */
  dialogue?: DialogueId;
  /** Interaction point (door bottom, villager feet, sign base). */
  x: number;
  y: number;
  range: number;
  /** Where the prompt icon floats (bottom centre). */
  promptX: number;
  promptY: number;
  /** Where the player stands when they come back from a page opened here. */
  returnX: number;
  returnY: number;
  /** Sprite frame shown as the dialogue portrait (villagers). */
  portrait?: { texture: string; frame: number };
  /** When set, interacting runs this in the game instead of opening the dialogue (building entry, benches). */
  action?: () => void;
}

export interface InteractionFrameInput {
  /** Player centre x, feet y and facing. */
  playerX: number;
  playerFeetY: number;
  facing: Facing;
  interactPressed: boolean;
  /** A UI panel is open (or the intro is running); interactions are suspended. */
  locked: boolean;
  time: number;
  animate: boolean;
}

/** Ignore presses right after a panel closes, so the closing key doesn't re-open it. */
const REOPEN_COOLDOWN_MS = 250;
/** Things clearly behind the player (dot product below this) are ignored. */
const MIN_FACING_DOT = -0.35;
/** Things in front of the player win over slightly closer things behind them. */
const FACING_BONUS = 8;

/**
 * Finds the best interactable near the player (in range and not behind them),
 * shows a prompt above it, tells React about focus changes, and fires
 * 'interaction-triggered' on E / Space or when the visitor taps the prompt.
 */
export class InteractionSystem {
  private readonly prompt: Phaser.GameObjects.Image;
  private focus: PlacedInteractable | null = null;

  /** Whether the player is next to something they can use (a door, sign or villager). */
  get hasFocus(): boolean {
    return this.focus !== null;
  }
  private pendingRequest = false;
  private wasLocked = false;
  private unlockedAt = -Infinity;
  private readonly portraits = new Map<string, string>();
  private readonly unsubscribe: () => void;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly interactables: readonly PlacedInteractable[],
  ) {
    this.prompt = scene.add.image(0, 0, TEXTURE_KEYS.promptKey).setOrigin(0.5, 1).setDepth(DEPTH.prompt).setVisible(false);
    this.unsubscribe = EventBus.on('ui-interact-request', () => {
      this.pendingRequest = true;
    });
    const cleanup = () => this.destroy();
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    scene.events.once(Phaser.Scenes.Events.DESTROY, cleanup);
  }

  update(input: InteractionFrameInput): void {
    if (this.wasLocked && !input.locked) this.unlockedAt = input.time;
    this.wasLocked = input.locked;

    if (input.locked) {
      this.pendingRequest = false;
      this.prompt.setVisible(false);
      return;
    }

    this.setFocus(this.findBest(input));
    const focus = this.focus;
    const request = this.pendingRequest;
    this.pendingRequest = false;
    if (!focus) return;

    const bob = input.animate ? Math.round(Math.sin(input.time / 220)) : 0;
    this.prompt.setPosition(focus.promptX, focus.promptY + bob).setVisible(true);

    if (!(input.interactPressed || request) || input.time - this.unlockedAt < REOPEN_COOLDOWN_MS) return;
    if (focus.action) {
      focus.action();
      return;
    }
    if (!focus.dialogue) return;
    EventBus.emit('interaction-triggered', {
      id: focus.id,
      kind: focus.kind,
      dialogue: focus.dialogue,
      portrait: this.portraitFor(focus),
      x: focus.returnX,
      y: focus.returnY,
    });
  }

  private findBest({ playerX, playerFeetY, facing }: InteractionFrameInput): PlacedInteractable | null {
    const f = FACING_VECTOR[facing];
    let best: PlacedInteractable | null = null;
    let bestScore = Infinity;
    for (const item of this.interactables) {
      const dx = item.x - playerX;
      const dy = item.y - playerFeetY;
      const distance = Math.hypot(dx, dy);
      if (distance > item.range) continue;
      // Standing right on top of it counts as facing it.
      const dot = distance < 4 ? 1 : (dx * f.x + dy * f.y) / distance;
      if (dot < MIN_FACING_DOT) continue;
      const score = distance - dot * FACING_BONUS;
      if (score < bestScore) {
        best = item;
        bestScore = score;
      }
    }
    return best;
  }

  private setFocus(next: PlacedInteractable | null): void {
    if (next === this.focus) return;
    this.focus = next;
    if (!next) this.prompt.setVisible(false);
    const payload: InteractionFocus | null = next ? { id: next.id, kind: next.kind, label: next.label } : null;
    EventBus.emit('interaction-focus', payload);
  }

  /** Renders the villager's frame to a data URL once, then reuses it. */
  private portraitFor(item: PlacedInteractable): string | null {
    if (!item.portrait) return null;
    const cacheKey = `${item.portrait.texture}:${item.portrait.frame}`;
    let url = this.portraits.get(cacheKey);
    if (!url) {
      const result = this.scene.textures.getBase64(item.portrait.texture, item.portrait.frame);
      url = typeof result === 'string' ? result : undefined;
      if (url) this.portraits.set(cacheKey, url);
    }
    return url ?? null;
  }

  private destroy(): void {
    this.unsubscribe();
    // Make sure React doesn't keep showing a prompt for a scene that is gone.
    if (this.focus) EventBus.emit('interaction-focus', null);
    this.focus = null;
  }
}
