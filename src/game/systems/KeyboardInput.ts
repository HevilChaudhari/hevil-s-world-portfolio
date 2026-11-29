import Phaser from 'phaser';

/** Which ways the player wants to walk this frame, independent of the input device. */
export interface MovementIntent {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
}

/** Movement plus one-shot action presses. */
export interface InputState extends MovementIntent {
  /** E or Space went down this frame. */
  interactPressed: boolean;
}

/** No input at all; used while a UI panel has focus or during the intro. */
export const NEUTRAL_INTENT: Readonly<MovementIntent> = { left: false, right: false, up: false, down: false };

const KeyCodes = Phaser.Input.Keyboard.KeyCodes;
type KeyName = 'left' | 'a' | 'right' | 'd' | 'up' | 'w' | 'down' | 's' | 'e' | 'space';

/**
 * Maps WASD / arrow keys (walk) and E / Space (interact) to an InputState.
 * Only arrows and Space are captured (preventDefault), so letter keys keep
 * working in any text field React may render over the game.
 */
export class KeyboardInput {
  private readonly keys: Record<KeyName, Phaser.Input.Keyboard.Key>;
  private readonly keyboard: Phaser.Input.Keyboard.KeyboardPlugin;
  private readonly onBlur = () => this.keyboard.resetKeys();

  constructor(private readonly scene: Phaser.Scene) {
    const keyboard = scene.input.keyboard;
    if (!keyboard) throw new Error('Keyboard input is not available.');
    this.keyboard = keyboard;

    const add = (code: number) => keyboard.addKey(code, false);
    this.keys = {
      left: add(KeyCodes.LEFT),
      a: add(KeyCodes.A),
      right: add(KeyCodes.RIGHT),
      d: add(KeyCodes.D),
      up: add(KeyCodes.UP),
      w: add(KeyCodes.W),
      down: add(KeyCodes.DOWN),
      s: add(KeyCodes.S),
      e: add(KeyCodes.E),
      space: add(KeyCodes.SPACE),
    };
    keyboard.addCapture([KeyCodes.LEFT, KeyCodes.RIGHT, KeyCodes.UP, KeyCodes.DOWN, KeyCodes.SPACE]);

    // Avoid "stuck" movement when the tab or window loses focus mid-keypress.
    scene.game.events.on(Phaser.Core.Events.BLUR, this.onBlur);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
    scene.events.once(Phaser.Scenes.Events.DESTROY, () => this.destroy());
  }

  /** Forget held keys (e.g. after the village was hidden behind a page). */
  reset(): void {
    this.keyboard.resetKeys();
  }

  read(): InputState {
    const k = this.keys;
    const justDown = Phaser.Input.Keyboard.JustDown;
    // Each JustDown consumes the key's flag, so evaluate every key exactly once.
    const e = justDown(k.e);
    const space = justDown(k.space);
    return {
      left: k.left.isDown || k.a.isDown,
      right: k.right.isDown || k.d.isDown,
      up: k.up.isDown || k.w.isDown,
      down: k.down.isDown || k.s.isDown,
      interactPressed: e || space,
    };
  }

  destroy(): void {
    this.scene.game.events.off(Phaser.Core.Events.BLUR, this.onBlur);
  }
}
