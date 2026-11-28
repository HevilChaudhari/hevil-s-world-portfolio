import type Phaser from 'phaser';
import { GAME_WIDTH } from '../config/constants';
import type { TextureKey } from '../config/assetKeys';

export interface ParallaxLayerConfig {
  key: TextureKey;
  /** World y of the layer's top edge (layers move with the camera vertically). */
  y: number;
  /** 0 = fixed to the screen, 1 = moves with the world (horizontally). */
  scrollFactor: number;
  depth: number;
  /** Constant horizontal drift in px/s (e.g. clouds). Disabled under reduced motion. */
  driftSpeed?: number;
}

interface Layer {
  sprite: Phaser.GameObjects.TileSprite;
  config: ParallaxLayerConfig;
  drift: number;
}

/**
 * Horizontal span (in the coordinates of a scrollFactorX = 0 object) that covers
 * the whole view at the camera's zoom. Cameras zoom about their centre, so a
 * screen-fixed object at x appears at w/2 + zoom * (x - w/2). Whole numbers keep
 * texels on whole world pixels; one spare pixel on each side hides rounding.
 */
export function screenSpan(camera: Phaser.Cameras.Scene2D.Camera): { x: number; width: number } {
  const { width, zoom } = camera;
  return { x: Math.floor((width / 2) * (1 - 1 / zoom)) - 1, width: Math.ceil(width / zoom) + 3 };
}

/**
 * Screen-fixed (horizontally), horizontally repeating strips whose texture offset
 * follows the camera at a fraction of its speed, giving depth without huge images.
 * Vertically they are world objects, so they stay on the horizon when the camera pans.
 */
export class ParallaxBackground {
  private readonly layers: Layer[];

  constructor(scene: Phaser.Scene, configs: readonly ParallaxLayerConfig[]) {
    this.layers = configs.map((config) => {
      const frame = scene.textures.getFrame(config.key);
      const sprite = scene.add
        .tileSprite(0, config.y, GAME_WIDTH, frame.height, config.key)
        .setOrigin(0)
        .setScrollFactor(0, 1)
        .setDepth(config.depth);
      return { sprite, config, drift: 0 };
    });
  }

  update(camera: Phaser.Cameras.Scene2D.Camera, deltaMs: number, animate: boolean): void {
    const span = screenSpan(camera);
    for (const layer of this.layers) {
      const { sprite, config } = layer;
      if (animate && config.driftSpeed) {
        layer.drift = (layer.drift + (config.driftSpeed * deltaMs) / 1000) % GAME_WIDTH;
      }
      if (sprite.width !== span.width) sprite.setSize(span.width, sprite.height);
      sprite.x = span.x;
      // Whole pixels only, so strips never shimmer between pixels. Offsetting by
      // span.x keeps the texture still when the strip is resized or moved.
      sprite.tilePositionX = Math.round(camera.scrollX * config.scrollFactor - layer.drift) + span.x;
    }
  }
}
