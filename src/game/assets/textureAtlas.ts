import type Phaser from 'phaser';
import { packShelves, type PackItem } from './atlasPacking';

/** Largest atlas page (px). 2048 is safe on every WebGL device. */
const PAGE_SIZE = 2048;
/** Transparent gap between packed textures, so sampling never bleeds into a neighbour. */
const PADDING = 2;
const ATLAS_PREFIX = 'atlas-page-';

type Source = Phaser.Textures.TextureSource;
type Texture = Phaser.Textures.Texture;

/** Textures already moved into an atlas page. */
const packed = new WeakSet<Texture>();

/**
 * Moves every small texture that exists now into one shared atlas page per
 * 2048 px (usually a single page), keeping each texture's key and frames.
 *
 * Why: the village y-sorts ~270 sprites drawn from ~130 painted textures, and
 * on phones Phaser uses its single-texture MobilePipeline, which flushes a draw
 * call on every texture change (measured: ~210 draw calls per frame). With one
 * shared WebGL texture the whole world batches into a handful of draws.
 *
 * How: each texture's pixels are copied into the atlas canvas, its frames are
 * pointed at the atlas source with their cut offset by the packed position, and
 * its own WebGL texture is freed. Code that reads pixels through frames
 * (`frame.source.image` + `frame.cutX`, `textures.getBase64`) keeps working.
 * Textures created later stay as they are. A packed texture must not be
 * redrawn (CanvasTexture.refresh) afterwards.
 *
 * `skip(key)` excludes textures (tilesets: tilemap layers compute their own UVs).
 */
export function packTexturesIntoAtlas(scene: Phaser.Scene, skip: (key: string) => boolean): void {
  const manager = scene.textures;
  const renderer = scene.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
  // Canvas renderer: nothing to batch.
  if (!('gl' in renderer) || !renderer.gl) return;

  const candidates = new Map<string, Texture>();
  for (const key of manager.getTextureKeys()) {
    if (key.startsWith(ATLAS_PREFIX) || skip(key)) continue;
    const texture = manager.get(key);
    if (packed.has(texture) || texture.source.length !== 1) continue;
    const source = texture.source[0];
    if (source.isRenderTexture || source.isGLTexture || !source.image) continue;
    candidates.set(key, texture);
  }
  if (candidates.size < 2) return;

  const items: PackItem[] = [...candidates].map(([key, t]) => ({ key, width: t.source[0].width, height: t.source[0].height }));
  const maxSize = Math.min(PAGE_SIZE, renderer.getMaxTextureSize?.() ?? PAGE_SIZE);
  const { placements, pages } = packShelves(items, maxSize, PADDING);

  const firstFree = manager.getTextureKeys().filter((k) => k.startsWith(ATLAS_PREFIX)).length;
  const pageSources: Source[] = [];
  const contexts: CanvasRenderingContext2D[] = [];
  const canvases: Phaser.Textures.CanvasTexture[] = [];
  pages.forEach((size, i) => {
    const canvas = manager.createCanvas(`${ATLAS_PREFIX}${firstFree + i}`, size.width, size.height);
    if (!canvas) throw new Error('Texture atlas: could not create a canvas page');
    const ctx = canvas.getContext();
    ctx.imageSmoothingEnabled = false;
    canvases.push(canvas);
    contexts.push(ctx);
    pageSources.push(canvas.source[0]);
  });

  for (const [key, texture] of candidates) {
    const place = placements.get(key);
    if (!place) continue;
    const old = texture.source[0];
    contexts[place.page].drawImage(old.image as CanvasImageSource, place.x, place.y);
  }
  for (const canvas of canvases) canvas.refresh();

  for (const [key, texture] of candidates) {
    const place = placements.get(key);
    if (!place) continue;
    const atlas = pageSources[place.page];
    const old = texture.source[0];
    for (const name of texture.getFrameNames(true)) moveFrame(texture.get(name), atlas, place.x, place.y);
    texture.source = [atlas];
    packed.add(texture);

    // Free the texture's own GPU copy now; its canvas goes when the texture is destroyed.
    if (old.glTexture) renderer.deleteTexture(old.glTexture);
    old.glTexture = null as unknown as Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper;
    // The atlas page is shared: destroying this texture must free only its old source.
    const destroy = texture.destroy;
    texture.destroy = function (this: Texture) {
      this.source = [old];
      destroy.call(this);
    };
  }
}

function moveFrame(frame: Phaser.Textures.Frame, atlas: Source, dx: number, dy: number): void {
  frame.source = atlas;
  frame.sourceIndex = 0;
  frame.cutX += dx;
  frame.cutY += dy;
  const { cut, drawImage } = (frame as unknown as { data: unknown }).data as { cut: { x: number; y: number; r: number; b: number }; drawImage: { x: number; y: number } };
  cut.x += dx;
  cut.y += dy;
  cut.r += dx;
  cut.b += dy;
  drawImage.x += dx;
  drawImage.y += dy;
  frame.updateUVs();
}
