/**
 * Where an off-screen target's indicator goes: the point on the screen's edge
 * (inset by `margin`) along the line from the screen centre to (sx, sy), and the
 * direction angle. Null when the target is on screen. Pure (tested).
 */
export function edgePoint(width: number, height: number, sx: number, sy: number, margin: number): { x: number; y: number; angle: number } | null {
  if (sx >= 0 && sx <= width && sy >= 0 && sy <= height) return null;
  const cx = width / 2;
  const cy = height / 2;
  const dx = sx - cx;
  const dy = sy - cy;
  const k = Math.min(dx === 0 ? Infinity : (cx - margin) / Math.abs(dx), dy === 0 ? Infinity : (cy - margin) / Math.abs(dy));
  return { x: cx + dx * k, y: cy + dy * k, angle: Math.atan2(dy, dx) };
}

/** A box to keep apart from the others (screen px, top-left x/y). */
export interface EdgeBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Vertical offsets that keep edge badges from overlapping. Boxes whose x-ranges
 * overlap form a column; each column is laid out in order of the boxes' wanted
 * y, pushed down where they would overlap, then pushed back up if the column
 * runs past `maxY` (and never above `minY` unless the column cannot fit at all).
 * Returns the offset (px, + = down) per input box, in input order. Pure (tested).
 */
export function spreadColumns(boxes: readonly EdgeBox[], minY: number, maxY: number, gap = 2): number[] {
  const n = boxes.length;
  const offsets = new Array<number>(n).fill(0);
  // Columns: union of boxes overlapping side to side.
  const column = boxes.map((_, i) => i);
  const root = (i: number): number => (column[i] === i ? i : (column[i] = root(column[i])));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = boxes[i];
      const b = boxes[j];
      if (a.x < b.x + b.w && b.x < a.x + a.w) column[root(i)] = root(j);
    }
  }
  const groups = new Map<number, number[]>();
  for (let i = 0; i < n; i++) groups.set(root(i), [...(groups.get(root(i)) ?? []), i]);
  for (const members of groups.values()) {
    members.sort((a, b) => boxes[a].y - boxes[b].y || a - b);
    const ys = members.map((i) => Math.max(minY, boxes[i].y));
    for (let k = 1; k < ys.length; k++) ys[k] = Math.max(ys[k], ys[k - 1] + boxes[members[k - 1]].h + gap);
    const last = ys.length - 1;
    ys[last] = Math.min(ys[last], maxY - boxes[members[last]].h);
    for (let k = last - 1; k >= 0; k--) ys[k] = Math.min(ys[k], ys[k + 1] - boxes[members[k]].h - gap);
    members.forEach((i, k) => (offsets[i] = ys[k] - boxes[i].y));
  }
  return offsets;
}
