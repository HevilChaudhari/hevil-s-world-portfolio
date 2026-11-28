import { FONT_HEIGHT, drawText, measureText } from '../pixelFont';
import { px, type Painter } from './types';

/**
 * In-world name tags and speech bubbles, generated from text with the pixel
 * font (generated per text, not replaceable placeholders).
 */
const TAG_BG = 0x1f1a24;
const TAG_TEXT = 0xf6f1e3;
const PLAYER_TEXT = 0xffd86b;
const BUBBLE_BG = 0xfffaf0;
const BUBBLE_EDGE = 0x2b1d24;
const BUBBLE_TEXT = 0x2b1d24;

/** Name tag: light text on a dark rounded pill. Anchor bottom-centre. */
export function nameTagPainter(name: string, player = false): Painter {
  return (g) => {
    const width = measureText(name) + 4;
    const height = FONT_HEIGHT + 3;
    g.fillStyle(TAG_BG, 0.62);
    g.fillRect(1, 0, width - 2, height);
    g.fillRect(0, 1, 1, height - 2);
    g.fillRect(width - 1, 1, 1, height - 2);
    drawText(g, name, 2, 2, player ? PLAYER_TEXT : TAG_TEXT);
    return { width, height };
  };
}

/** Splits a sentence into lines no wider than maxWidth px (in the pixel font). */
export function wrapText(text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && measureText(next) > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Small pointer (points right; the game rotates it around the badge towards the building). */
export function badgePointerPainter(): Painter {
  return (g) => {
    const fill = new Set<string>();
    for (const [x, y0, y1] of [
      [1, 1, 5],
      [2, 1, 5],
      [3, 2, 4],
      [4, 3, 3],
    ]) {
      for (let y = y0; y <= y1; y++) fill.add(`${x},${y}`);
    }
    const has = (x: number, y: number) => fill.has(`${x},${y}`);
    for (let y = 0; y < 7; y++) for (let x = 0; x < 6; x++) {
      if (has(x, y)) px(g, PLAYER_TEXT, x, y);
      else if (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1)) px(g, BUBBLE_EDGE, x, y);
    }
    return { width: 6, height: 7 };
  };
}

export const BUBBLE_MAX_TEXT_WIDTH = 84;

/** Speech bubble with a tail at the bottom centre. Anchor bottom-centre (tip of the tail). */
export function speechBubblePainter(text: string): Painter {
  return (g) => {
    const lines = wrapText(text.toUpperCase(), BUBBLE_MAX_TEXT_WIDTH);
    const textWidth = Math.max(...lines.map(measureText));
    const width = textWidth + 8;
    const boxHeight = lines.length * (FONT_HEIGHT + 2) + 5;
    const height = boxHeight + 3;
    // Outline, then fill (rounded corners).
    px(g, BUBBLE_EDGE, 1, 0, width - 2, boxHeight);
    px(g, BUBBLE_EDGE, 0, 1, width, boxHeight - 2);
    px(g, BUBBLE_BG, 1, 1, width - 2, boxHeight - 2);
    // Tail.
    const mid = Math.floor(width / 2);
    px(g, BUBBLE_EDGE, mid - 2, boxHeight - 1, 5, 1);
    px(g, BUBBLE_BG, mid - 1, boxHeight - 1, 3, 1);
    px(g, BUBBLE_EDGE, mid - 1, boxHeight, 3, 1);
    px(g, BUBBLE_BG, mid, boxHeight, 1, 1);
    px(g, BUBBLE_EDGE, mid, boxHeight + 1, 1, 1);
    lines.forEach((line, i) => drawText(g, line, Math.floor((width - measureText(line)) / 2), 3 + i * (FONT_HEIGHT + 2), BUBBLE_TEXT));
    return { width, height };
  };
}
