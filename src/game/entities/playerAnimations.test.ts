import { describe, expect, it } from 'vitest';
import sheetDataUrl from '../../../public/assets/characters/player.png?inline';
import { SPRITESHEET_ASSETS, TEXTURE_KEYS } from '../config/assetKeys';
import { PLAYER_FEET_ROW, PLAYER_FRAME } from '../config/playerConfig';
import { FACINGS } from './facing';
import { PLAYER_FRAMES_PER_FACING, playerAnim, playerAnimFrames } from './playerAnimations';

/** Minimal decoder for the 8-bit RGBA, non-interlaced PNG the sheet is saved as. */
async function readRgbaPng(dataUrl: string) {
  const b = new Uint8Array(await (await fetch(dataUrl)).arrayBuffer());
  const view = new DataView(b.buffer);
  const ascii = (at: number) => String.fromCharCode(...b.subarray(at, at + 4));
  let p = 8;
  let width = 0;
  let height = 0;
  const idat: Uint8Array[] = [];
  while (p < b.length) {
    const len = view.getUint32(p);
    const d = b.subarray(p + 8, p + 8 + len);
    if (ascii(p + 4) === 'IHDR') {
      width = view.getUint32(p + 8);
      height = view.getUint32(p + 12);
      expect([d[8], d[9], d[12]], 'PNG must be 8-bit RGBA, non-interlaced').toEqual([8, 6, 0]);
    }
    if (ascii(p + 4) === 'IDAT') idat.push(d);
    p += 12 + len;
  }
  const raw = new Uint8Array(await new Response(new Blob(idat as BlobPart[]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const stride = width * 4;
  const px = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const a = i >= 4 ? px[y * stride + i - 4] : 0;
      const up = y > 0 ? px[(y - 1) * stride + i] : 0;
      const c = i >= 4 && y > 0 ? px[(y - 1) * stride + i - 4] : 0;
      const pa = Math.abs(up - c);
      const pb = Math.abs(a - c);
      const pc = Math.abs(a + up - 2 * c);
      const pred = [0, a, up, (a + up) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : c][filter];
      px[y * stride + i] = (raw[y * (stride + 1) + 1 + i] + pred) & 255;
    }
  }
  return { width, height, alpha: (x: number, y: number) => px[y * stride + x * 4 + 3] };
}

describe('player animations', () => {
  it('every one of the eight facings has its own idle and walk animation', () => {
    expect(new Set(FACINGS.map((f) => playerAnim('walk', f))).size).toBe(8);
    expect(new Set(FACINGS.map((f) => playerAnim('idle', f))).size).toBe(8);
  });

  it('frames come from the facing block: idle, breathing, then four walk frames', () => {
    expect(playerAnimFrames('down')).toEqual({ idle: [0, 1], walk: [2, 3, 4, 5] });
    expect(playerAnimFrames('up-right')).toEqual({ idle: [42, 43], walk: [44, 45, 46, 47] });
  });
});

describe('player spritesheet file', () => {
  const asset = SPRITESHEET_ASSETS.find((a) => a.key === TEXTURE_KEYS.player);
  const load = readRgbaPng(sheetDataUrl);

  it('is loaded with the frame size the code uses', async () => {
    const sheet = await load;
    expect(asset?.path).toBe('assets/characters/player.png');
    expect(asset).toMatchObject({ frameWidth: PLAYER_FRAME.width, frameHeight: PLAYER_FRAME.height });
    expect(sheet.width).toBe(PLAYER_FRAME.width * FACINGS.length * PLAYER_FRAMES_PER_FACING);
    expect(sheet.height).toBe(PLAYER_FRAME.height);
  });

  it('stands every frame on the same feet row (no stretching between frames)', async () => {
    const sheet = await load;
    const frames = sheet.width / PLAYER_FRAME.width;
    for (let f = 0; f < frames; f++) {
      let lowestOpaque = -1;
      for (let y = 0; y < sheet.height; y++) {
        for (let x = 0; x < PLAYER_FRAME.width; x++) if (sheet.alpha(f * PLAYER_FRAME.width + x, y) === 255) lowestOpaque = y;
      }
      expect(lowestOpaque, `frame ${f}`).toBe(PLAYER_FEET_ROW - 1);
    }
  });
});
