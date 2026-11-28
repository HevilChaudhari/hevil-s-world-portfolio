import { describe, expect, it } from 'vitest';
import { VILLAGER_FEET_ROW, VILLAGER_FRAMES_PER_FACING, VILLAGER_SIT_FRAMES } from '../../config/villagerConfig';
import { FACINGS } from '../../entities/facing';
import { VILLAGER_LOOKS } from './npcs';
import { villagerFrames } from './villager';

const rows = (grid: ReturnType<typeof villagerFrames>[number], from: number, to: number) => grid.px.slice(from * grid.w, (to + 1) * grid.w);

describe.each(Object.entries(VILLAGER_LOOKS))('villager %s', (_, look) => {
  const frames = villagerFrames(look);
  // Last row that belongs to the head (chin), per build.
  const chin = look.build === 'kid' ? 21 : 17;

  it('has six frames for each of the eight facings, then the sitting frames', () => {
    expect(frames).toHaveLength(FACINGS.length * VILLAGER_FRAMES_PER_FACING + VILLAGER_SIT_FRAMES.length);
    expect(VILLAGER_SIT_FRAMES[0]).toBe(FACINGS.length * VILLAGER_FRAMES_PER_FACING);
  });

  it('sits with the standing face, lowered (shorter, same ground row)', () => {
    const fold = look.build === 'kid' ? 2 : 3;
    const sit = frames[VILLAGER_SIT_FRAMES[0]];
    const stand = frames[0];
    expect(rows(sit, fold, chin + fold)).toEqual(rows(stand, 0, chin));
  });

  it('stands every frame on the same ground row (no stretching)', () => {
    frames.forEach((g, f) => {
      let lowest = -1;
      for (let y = 0; y < g.h; y++) if (g.px.slice(y * g.w, (y + 1) * g.w).some((c) => c !== null)) lowest = y;
      expect(lowest, `frame ${f}`).toBe(VILLAGER_FEET_ROW - 1);
    });
  });

  it('keeps the face identical in every frame of a facing (it only moves by the 1 px bob)', () => {
    FACINGS.forEach((facing, fi) => {
      const first = frames[fi * VILLAGER_FRAMES_PER_FACING];
      const head = rows(first, 0, chin);
      for (let k = 1; k < VILLAGER_FRAMES_PER_FACING; k++) {
        const g = frames[fi * VILLAGER_FRAMES_PER_FACING + k];
        const same = rows(g, 0, chin);
        const bobbed = rows(g, 1, chin + 1);
        expect(same.every((c, i) => c === head[i]) || bobbed.every((c, i) => c === head[i]), `${facing} frame ${k}`).toBe(true);
      }
    });
  });
});
