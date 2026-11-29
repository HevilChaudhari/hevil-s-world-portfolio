import { describe, expect, it } from 'vitest';
import { DAY_PHASES, PHASE_LOOKS, blendLook, msUntilNextPhase, parseTimeOverride, phaseAt } from './timeOfDay';

const at = (h: number, m = 0) => new Date(2026, 5, 15, h, m, 0);
/** Effective multiplier of one channel (0 = black, 1 = unchanged). */
const effective = (look: { tint: number; strength: number }, shift: number) => 1 - look.strength + look.strength * (((look.tint >> shift) & 0xff) / 255);

describe('phaseAt', () => {
  it('follows the visitor clock', () => {
    expect(phaseAt(at(4, 59))).toBe('night');
    expect(phaseAt(at(5))).toBe('morning');
    expect(phaseAt(at(10, 59))).toBe('morning');
    expect(phaseAt(at(11))).toBe('afternoon');
    expect(phaseAt(at(16, 59))).toBe('afternoon');
    expect(phaseAt(at(17))).toBe('evening');
    expect(phaseAt(at(20))).toBe('night');
    expect(phaseAt(at(0))).toBe('night');
    expect(phaseAt(at(23, 59))).toBe('night');
  });
});

describe('msUntilNextPhase', () => {
  it('counts to the next phase start, across midnight too', () => {
    expect(msUntilNextPhase(at(10, 30))).toBe(30 * 60_000);
    expect(msUntilNextPhase(at(19))).toBe(60 * 60_000);
    expect(msUntilNextPhase(at(23))).toBe(6 * 3_600_000);
    expect(msUntilNextPhase(at(2))).toBe(3 * 3_600_000);
  });

  it('lands in the next phase', () => {
    for (let h = 0; h < 24; h += 0.5) {
      const now = at(Math.floor(h), (h % 1) * 60);
      const later = new Date(now.getTime() + msUntilNextPhase(now));
      expect(phaseAt(later)).not.toBe(phaseAt(now));
    }
  });
});

describe('PHASE_LOOKS', () => {
  it('keeps night readable: every channel stays at 45% or more', () => {
    for (const phase of DAY_PHASES) {
      for (const shift of [16, 8, 0]) expect(effective(PHASE_LOOKS[phase], shift)).toBeGreaterThanOrEqual(0.45);
    }
  });

  it('leaves the afternoon untouched', () => {
    expect(PHASE_LOOKS.afternoon.strength).toBe(0);
  });
});

describe('blendLook', () => {
  it('matches both ends and moves monotonically in between', () => {
    const from = PHASE_LOOKS.afternoon;
    const to = PHASE_LOOKS.night;
    for (const shift of [16, 8, 0]) {
      expect(effective(blendLook(from, to, 0), shift)).toBeCloseTo(effective(from, shift), 2);
      expect(effective(blendLook(from, to, 1), shift)).toBeCloseTo(effective(to, shift), 2);
      let previous = effective(blendLook(from, to, 0), shift);
      for (let t = 0.1; t <= 1; t += 0.1) {
        const value = effective(blendLook(from, to, t), shift);
        expect(value).toBeLessThanOrEqual(previous + 0.005);
        previous = value;
      }
    }
  });
});

describe('parseTimeOverride', () => {
  it('accepts only the four phases', () => {
    expect(parseTimeOverride('?time=night')).toBe('night');
    expect(parseTimeOverride('?debug&time=morning')).toBe('morning');
    expect(parseTimeOverride('?time=noon')).toBeNull();
    expect(parseTimeOverride('')).toBeNull();
  });
});
