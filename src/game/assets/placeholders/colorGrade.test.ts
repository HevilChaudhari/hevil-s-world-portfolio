import { describe, expect, it } from 'vitest';
import { gradeColor } from './colorGrade';

const rgb = (c: number) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const spread = (c: number) => Math.max(...rgb(c)) - Math.min(...rgb(c));

describe('gradeColor', () => {
  it('keeps black, white and mid grey', () => {
    expect(gradeColor(0x000000)).toBe(0x000000);
    expect(gradeColor(0xffffff)).toBe(0xffffff);
    expect(gradeColor(0x808080)).toBe(0x808080);
  });

  it('makes colours more saturated', () => {
    for (const c of [0x6aac4f, 0x4f9bd1, 0xa8482a, 0xe8c26a]) expect(spread(gradeColor(c))).toBeGreaterThan(spread(c));
  });

  it('pushes darks darker and lights lighter (more contrast)', () => {
    expect(rgb(gradeColor(0x404040))[0]).toBeLessThan(0x40);
    expect(rgb(gradeColor(0xc0c0c0))[0]).toBeGreaterThan(0xc0);
  });

  it('is the identity when the grade is neutral', () => {
    for (const c of [0x123456, 0x6aac4f, 0xfedcba]) expect(gradeColor(c, { saturation: 1, contrast: 1 })).toBe(c);
  });
});
