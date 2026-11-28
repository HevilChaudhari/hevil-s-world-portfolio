import type { Point } from '../entities/ambientMotion';

/**
 * Bench seats: two per bench (left and right half). Benches face down (south),
 * so whoever sits faces the viewer. Pure, tested in benchSeats.test.ts.
 */
export interface Seat {
  id: string;
  /** Where the sitter's feet go (just in front of the bench, so they draw over it). */
  x: number;
  feetY: number;
  /** Walkable spot in front of the seat: where you sit down from / stand up to. */
  front: Point;
}

/** Seat offsets from the bench's bottom centre. */
export const SEAT = { dx: 6, feetDy: 1, frontDy: 12 } as const;

export function benchSeats(benches: readonly Point[]): Seat[] {
  return benches.flatMap((b, i) =>
    [-SEAT.dx, SEAT.dx].map((dx, s) => ({
      id: `bench-${i}-${s}`,
      x: b.x + dx,
      feetY: b.y + SEAT.feetDy,
      front: { x: b.x + dx, y: b.y + SEAT.frontDy },
    })),
  );
}

/** Who sits where (villager ids and 'player'). One sitter per seat; one seat per sitter. */
export class SeatRegistry {
  private readonly taken = new Map<string, string>();

  constructor(readonly seats: readonly Seat[]) {}

  occupant(seatId: string): string | null {
    return this.taken.get(seatId) ?? null;
  }

  /** Takes the seat for `who` (releasing any other seat they hold); false when someone else is on it. */
  take(seatId: string, who: string): boolean {
    const current = this.taken.get(seatId);
    if (current && current !== who) return false;
    this.release(who);
    this.taken.set(seatId, who);
    return true;
  }

  release(who: string): void {
    for (const [seat, sitter] of this.taken) if (sitter === who) this.taken.delete(seat);
  }

  free(): Seat[] {
    return this.seats.filter((s) => !this.taken.has(s.id));
  }

  /** The free seat nearest to p (within maxDistance), or null. */
  nearestFree(p: Point, maxDistance = Number.POSITIVE_INFINITY): Seat | null {
    let best: Seat | null = null;
    let bestD = maxDistance;
    for (const s of this.free()) {
      const d = Math.hypot(s.front.x - p.x, s.front.y - p.y);
      if (d <= bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }
}
