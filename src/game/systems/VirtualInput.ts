import { EventBus } from './EventBus';
import type { InputState } from './KeyboardInput';

/** Which on-screen (touch) directions are held. Sent by React's TouchControls. */
export interface VirtualButtons {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
}

export const RELEASED_BUTTONS: Readonly<VirtualButtons> = { left: false, right: false, up: false, down: false };

/**
 * Turns the on-screen direction pad from React into the same InputState the
 * keyboard produces. Deliberately Phaser-free: it only listens on the EventBus.
 * (The on-screen "Use" button sends `ui-interact-request` instead.)
 */
export class VirtualInput {
  private buttons: VirtualButtons = RELEASED_BUTTONS;
  private readonly unsubscribe: () => void;

  constructor() {
    this.unsubscribe = EventBus.on('ui-virtual-input', (next) => {
      this.buttons = next;
    });
  }

  /** Merges the on-screen pad into a keyboard InputState (either source can move the player). */
  mergeInto(keyboard: InputState): InputState {
    const b = this.buttons;
    return {
      ...keyboard,
      left: keyboard.left || b.left,
      right: keyboard.right || b.right,
      up: keyboard.up || b.up,
      down: keyboard.down || b.down,
    };
  }

  destroy(): void {
    this.unsubscribe();
    this.buttons = RELEASED_BUTTONS;
  }
}
