import type { Point, Rect } from './villageMap';

/**
 * Walkability on a fine lattice (every `step` px) plus A* pathfinding, so a
 * villager can walk to the player around houses, trees and water and over the
 * bridges. Pure (built from parsed map data), tested in walkGrid.test.ts.
 */
export interface WalkGrid {
  step: number;
  cols: number;
  rows: number;
  /** 1 = a feet box fits at this lattice point. */
  free: Uint8Array;
}

/** Builds the lattice: a feet box of `box` (w x h, feet at the bottom centre) must not touch solid tiles or rects. */
export function buildWalkGrid(
  widthPx: number,
  heightPx: number,
  tileSize: number,
  solidTiles: readonly (readonly boolean[])[],
  rects: readonly Rect[],
  box: { w: number; h: number },
  step = 8,
): WalkGrid {
  const cols = Math.floor(widthPx / step);
  const rows = Math.floor(heightPx / step);
  const free = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * step + step / 2;
      const y = r * step + step / 2;
      const left = x - box.w / 2;
      const top = y - box.h;
      const right = left + box.w;
      if (left < 0 || top < 0 || right > widthPx || y > heightPx) continue;
      let ok = true;
      for (let ty = Math.floor(top / tileSize); ok && ty <= Math.floor((y - 0.01) / tileSize); ty++) {
        for (let tx = Math.floor(left / tileSize); tx <= Math.floor((right - 0.01) / tileSize); tx++) if (solidTiles[ty][tx]) ok = false;
      }
      if (ok && rects.some((q) => left < q.x + q.w && right > q.x && top < q.y + q.h && y > q.y)) ok = false;
      free[r * cols + c] = ok ? 1 : 0;
    }
  }
  return { step, cols, rows, free };
}

const cellOf = (g: WalkGrid, p: Point) => ({ c: Math.max(0, Math.min(g.cols - 1, Math.floor(p.x / g.step))), r: Math.max(0, Math.min(g.rows - 1, Math.floor(p.y / g.step))) });
const centre = (g: WalkGrid, c: number, r: number): Point => ({ x: c * g.step + g.step / 2, y: r * g.step + g.step / 2 });

export function isFree(g: WalkGrid, p: Point): boolean {
  const { c, r } = cellOf(g, p);
  return g.free[r * g.cols + c] === 1;
}

/** Nearest free lattice point to p within `radius` px, or null. */
export function nearestFree(g: WalkGrid, p: Point, radius = 24): Point | null {
  const { c, r } = cellOf(g, p);
  const reach = Math.ceil(radius / g.step);
  let best: Point | null = null;
  let bestD = Infinity;
  for (let dr = -reach; dr <= reach; dr++) {
    for (let dc = -reach; dc <= reach; dc++) {
      const cc = c + dc;
      const rr = r + dr;
      if (cc < 0 || rr < 0 || cc >= g.cols || rr >= g.rows || !g.free[rr * g.cols + cc]) continue;
      const q = centre(g, cc, rr);
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bestD && d <= radius) {
        bestD = d;
        best = q;
      }
    }
  }
  return best;
}

/**
 * A* over the lattice (8 directions, no corner cutting). Returns waypoints from
 * `from` to `to` with straight runs merged, or null when there is no way (or the
 * search gets longer than `maxNodes`).
 */
export function findPath(g: WalkGrid, from: Point, to: Point, maxNodes = 20000): Point[] | null {
  const start = nearestFree(g, from);
  const goal = nearestFree(g, to);
  if (!start || !goal) return null;
  const s = cellOf(g, start);
  const t = cellOf(g, goal);
  const idx = (c: number, r: number) => r * g.cols + c;
  const n = g.cols * g.rows;
  const gScore = new Float64Array(n).fill(Infinity);
  const came = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const h = (c: number, r: number) => {
    const dx = Math.abs(c - t.c);
    const dy = Math.abs(r - t.r);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  };
  // Small binary heap of [f, index].
  const heap: [number, number][] = [];
  const push = (f: number, i: number) => {
    heap.push([f, i]);
    let k = heap.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (heap[p][0] <= heap[k][0]) break;
      [heap[p], heap[k]] = [heap[k], heap[p]];
      k = p;
    }
  };
  const pop = (): [number, number] => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let k = 0;
      for (;;) {
        const l = 2 * k + 1;
        const r = l + 1;
        let m = k;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k], heap[m]];
        k = m;
      }
    }
    return top;
  };

  const startIdx = idx(s.c, s.r);
  const goalIdx = idx(t.c, t.r);
  gScore[startIdx] = 0;
  push(h(s.c, s.r), startIdx);
  let expanded = 0;
  while (heap.length) {
    const [, cur] = pop();
    if (closed[cur]) continue;
    if (cur === goalIdx) break;
    closed[cur] = 1;
    if (++expanded > maxNodes) return null;
    const cc = cur % g.cols;
    const cr = (cur - cc) / g.cols;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dc && !dr) continue;
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nr < 0 || nc >= g.cols || nr >= g.rows || !g.free[idx(nc, nr)]) continue;
        // No squeezing diagonally past a corner.
        if (dc && dr && (!g.free[idx(cc + dc, cr)] || !g.free[idx(cc, cr + dr)])) continue;
        const ni = idx(nc, nr);
        const cost = gScore[cur] + (dc && dr ? Math.SQRT2 : 1);
        if (cost < gScore[ni]) {
          gScore[ni] = cost;
          came[ni] = cur;
          push(cost + h(nc, nr), ni);
        }
      }
    }
  }
  if (!Number.isFinite(gScore[goalIdx])) return null;

  const cells: number[] = [];
  for (let k = goalIdx; k !== -1; k = came[k]) cells.push(k);
  cells.reverse();
  // Merge straight runs: keep a point only where the direction changes.
  const points: Point[] = [];
  let prevDir = '';
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i] % g.cols;
    const r = (cells[i] - c) / g.cols;
    const next = cells[i + 1];
    const dir = next === undefined ? 'end' : `${(next % g.cols) - c},${Math.floor(next / g.cols) - r}`;
    if (dir !== prevDir || i === 0) points.push(centre(g, c, r));
    prevDir = dir;
  }
  points.push(goal);
  return points;
}
