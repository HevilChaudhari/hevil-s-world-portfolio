/** Name tag boxes in world px (top-left x/y). Pure, tested in tagLayout.test.ts. */
export interface TagBox {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Placed after all plain tags (speech bubbles), so it rises above any tag it would cover. */
  last?: boolean;
}

const GAP = 1;

/**
 * How far to lift each tag so none overlap: the character furthest in front
 * (largest y) keeps its tag in place, tags behind it move up above any tag
 * they would cover. Boxes marked `last` are placed after the rest. Returns the
 * lift (px) per input box, in input order.
 */
export function stackTags(boxes: readonly TagBox[]): number[] {
  const order = boxes.map((_, i) => i).sort((a, b) => Number(!!boxes[a].last) - Number(!!boxes[b].last) || boxes[b].y - boxes[a].y);
  const placed: TagBox[] = [];
  const lift = new Array<number>(boxes.length).fill(0);
  for (const i of order) {
    const box = { ...boxes[i] };
    // Move up until it overlaps nothing placed so far (a handful of passes is plenty).
    for (let pass = 0; pass < 6; pass++) {
      const hit = placed.find((p) => box.x < p.x + p.w && box.x + box.w > p.x && box.y < p.y + p.h + GAP && box.y + box.h + GAP > p.y);
      if (!hit) break;
      box.y = hit.y - box.h - GAP;
    }
    lift[i] = boxes[i].y - box.y;
    placed.push(box);
  }
  return lift;
}
