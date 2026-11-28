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
